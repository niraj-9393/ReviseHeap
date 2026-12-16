import type { Request, Response } from "express";
import { createQuestionSchema } from "./question.types.js";
import { prisma } from "../../utils/prisma.js";
import {
  calculateInitialPriority,
  resolveRevisionExperience,
} from "../../services/rpsCalculate.js";
import {
  allocateQueueSequence,
  submitExtensionRevision,
} from "../revision-heap/revision-heap.service.js";

export const createQuestion = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please sign in",
        error: "Unauthorized user",
      });
    }

    const result = createQuestionSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid question data",
        errors: result.error.issues,
      });
    }

    const {
      name,
      url,
      platform,
      difficulty,
      userDifficulty,
      remark,
      solvedRemark,
      solvedExperience,
    } = result.data;
    const initialPriority = calculateInitialPriority(
      solvedExperience ?? solvedRemark,
      userDifficulty ?? difficulty,
    );

    if (!initialPriority) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid solving experience and Easy, Medium, or Hard difficulty.",
      });
    }

    const currQuestionTags: string[] = Array.isArray(req.body.tags)
      ? req.body.tags
      : [];

    const uniqueTagNames = [
      ...new Set(
        currQuestionTags
          .filter((tag) => typeof tag === "string")
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ];

    const question = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE
      `;
      const existingQuestion = await tx.question.findFirst({
        where: {
          userId,
          name,
          url,
        },
      });

      if (existingQuestion && !existingQuestion.noMoreRevision) {
        throw new Error("QUESTION_ALREADY_EXISTS");
      }

      const queueSequence = await allocateQueueSequence(tx, userId);
      const questionData = {
          name,
          url,
          platform,
          difficulty: difficulty ?? null,
          userDifficulty: userDifficulty ?? null,
          remark: remark ?? null,
          solvedRemark: solvedRemark ?? null,
          solvedExperience: initialPriority.solveExperience,
          priorityScore: initialPriority.priorityScore,
          noMoreRevision: false,
          topPriority: false,
          topPriorityAt: null,
          topPrioritySequence: null,
          lastQueuedAt: new Date(),
          queueSequence,
          lastRevisedAt: null,
          revisionSessionId: null,
          revisionStartedAt: null,
          revisionLockExpiresAt: null,
          revisionsCompleted: false,
      };
      const newQuestion = existingQuestion
        ? await tx.question.update({
            where: { id: existingQuestion.id },
            data: questionData,
          })
        : await tx.question.create({
            data: { ...questionData, userId },
          });

      if (existingQuestion) {
        await tx.questionTag.deleteMany({
          where: { questionId: existingQuestion.id },
        });
      }

      await tx.migrateQuestions.deleteMany({
        where: { userId, url },
      });

      const tags = await Promise.all(
        uniqueTagNames.map((tagName) =>
          tx.tag.upsert({
            where: {
              userId_name: {
                userId,
                name: tagName,
              },
            },
            update: {},
            create: {
              name: tagName,
              userId,
            },
          }),
        ),
      );

      if (tags.length > 0) {
        await tx.questionTag.createMany({
          data: tags.map((tag) => ({
            questionId: newQuestion.id,
            tagId: tag.id,
          })),
        });
      }

      return newQuestion;
    });

    const createdQuestion = await prisma.question.findUnique({
      where: {
        id: question.id,
      },
      include: {
        revisions: true,
        tags: {
          include: {
            tag: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Question created successfully",
      data: createdQuestion,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "QUESTION_ALREADY_EXISTS") {
      return res.status(409).json({
        success: false,
        message: "Question already added",
      });
    }

    console.error("Create question error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create question",
    });
  }
};

export const updateRevision = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please sign in",
        error: "Unauthorized user",
      });
    }

    const { questionId, name, url, revisionRemark, revisionExperience } =
      req.body;

    const existingQuestion = await prisma.question.findFirst({
      where: {
        userId,
        ...(questionId ? { id: questionId } : { name, url }),
      },
    });

    if (!existingQuestion) {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    const experience = resolveRevisionExperience(
      typeof revisionExperience === "string"
        ? revisionExperience
        : typeof revisionRemark === "string"
          ? revisionRemark
          : null,
    );
    if (!experience) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid revision experience.",
      });
    }

    const result = await submitExtensionRevision(
      userId,
      existingQuestion.id,
      experience,
      typeof revisionRemark === "string" ? revisionRemark : null,
    );
    if (result.status === "locked") {
      return res.status(409).json({
        success: false,
        message: "Complete or release the active revision session first.",
      });
    }
    if (result.status === "no_more_revision") {
      return res.status(409).json({
        success: false,
        message: "Reactivate this question by solving it again in the browser extension.",
      });
    }
    if (result.status === "not_found") {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }
    if (result.status !== "created") {
      return res.status(400).json({
        success: false,
        message: "Choose a valid revision experience.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Revision added successfully",
      data: result.revision,
      priority: result.calculation,
    });
  } catch (error) {
    console.error("Update revision error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add revision",
    });
  }
};

export const deleteQuestion = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: " please sign in",
        error: "Unauthorized user",
      });
    }
    if (!id) {
      return res.status(400).json({
        success: false,
        message: " question id required",
      });
    }
    const question = await prisma.question.findFirst({
      where: {
        userId,
        id,
      },
    });
    if (!question) {
      return res.status(404).json({
        success: false,
        message: "question notFound",
      });
    }
    await prisma.question.delete({
      where: {
        id: question.id,
      },
    });
    return res.status(200).json({
      success: true,
      message: "Question deleted successfully",
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Failed to delete question",
    });
  }
};

export const getAllQuestion = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please sign in",
        error: "Unauthorized user",
      });
    }

    const questions = await prisma.question.findMany({
      where: {
        userId,
      },
      include: {
        revisions: {
          orderBy: {
            revisionCount: "desc",
          },
        },
        tags: {
          include: {
            tag: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Questions ....fetched .... successfully...",
      data: questions,
    });
  } catch (error) {
    console.error("Get all questions error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get questions",
    });
  }
};

export const getQuestion = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please sign in",
        error: "Unauthorized user",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: " question id required",
      });
    }

    const question = await prisma.question.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        revisions: true,
        tags: {
          include: {
            tag: true,
          },
        },
      },
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found..",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Question fetched successfully",
      data: question,
    });
  } catch (error) {
    console.error("Get question error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to get question",
    });
  }
};
export const updateQuestion = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const id = req.params.id as string;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please sign in",
        error: "Unauthorized user",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Question id required",
      });
    }

    const question = await prisma.question.findFirst({
      where: {
        id,
        userId,
      },
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found..",
      });
    }

    const revisionRemark =
      typeof req.body.revisionRemark === "string"
        ? req.body.revisionRemark
        : null;
    const experience = resolveRevisionExperience(
      typeof req.body.revisionExperience === "string"
        ? req.body.revisionExperience
        : revisionRemark,
    );
    if (!experience) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid revision experience.",
      });
    }

    const result = await submitExtensionRevision(
      userId,
      question.id,
      experience,
      revisionRemark,
    );
    if (result.status === "locked") {
      return res.status(409).json({
        success: false,
        message: "Complete or release the active revision session first.",
      });
    }
    if (result.status === "no_more_revision") {
      return res.status(409).json({
        success: false,
        message: "Reactivate this question by solving it again in the browser extension.",
      });
    }
    if (result.status === "not_found") {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }
    if (result.status !== "created") {
      return res.status(400).json({
        success: false,
        message: "Choose a valid revision experience.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Question updated successfully",
      data: result.revision,
      priority: result.calculation,
    });
  } catch (error) {
    console.error("Update question error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update question",
    });
  }
};

export const alluser = async (req: Request, res: Response) => {
  const user = await prisma.session.findMany();
  res.status(200).json({ userid: user[0]?.userId });
};

export const qestionSolved = async (req: Request, res: Response) => {
  console.log("SOLVED ROUTE HIT");
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "User is not authenticated",
      });
    }
    const quetionTitle = req.body.title;
    const quetionUrl = req.body.url;
    const solved = await prisma.question.findFirst({
      where: {
        userId: userId,
        name: quetionTitle,
        url: quetionUrl,
      },
    });
    if (!solved) {
      return res.status(201).json({
        success: true,
        solved: false,
        message: "quesion is not solved yet",
      });
    }
    return res.status(200).json({
      success: true,
      solved: true,
      questionId: solved.id,
      isImportant: solved.isImportant,
      revisionsCompleted: solved.revisionsCompleted,
      noMoreRevision: solved.noMoreRevision,
      revisionSessionId:
        !solved.noMoreRevision &&
        solved.revisionLockExpiresAt &&
        solved.revisionLockExpiresAt > new Date()
          ? solved.revisionSessionId
          : null,
      message: "question already sovled ",
    });
  } catch (error) {
    console.error(" question issolved  error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to see question solved or not ",
    });
  }
};

