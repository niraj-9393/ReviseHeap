import express, { type Request, type Response } from "express";
import { authMiddleware } from "../utils/middleware.js";
import { prisma } from "../utils/prisma.js";

const router: express.Router = express.Router();

router.get("/", authMiddleware, async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ message: "Please sign in" });
    return;
  }

  try {
    const questions = await prisma.migrateQuestions.findMany({
      where: { userId },
      orderBy: { name: "asc" },
    });

    res.status(200).json({
      data: questions,
      count: questions.length,
    });
  } catch (error) {
    console.error("Could not load migration questions:", error);
    res.status(500).json({ message: "Could not load migration questions" });
  }
});

router.post("/:id/review", authMiddleware, async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    res.status(401).json({ message: "Please sign in" });
    return;
  }

  const id = req.params.id;
  if (typeof id !== "string") {
    res.status(400).json({ message: "Migration question ID is required" });
    return;
  }

  const review = typeof req.body.review === "string" ? req.body.review.trim() : "";
  if (!review) {
    res.status(400).json({ message: "Add a review before saving this question" });
    return;
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const migratedQuestion = await tx.migrateQuestions.findFirst({
        where: { id, userId },
      });

      if (!migratedQuestion) {
        return null;
      }

      const existingQuestion = await tx.question.findFirst({
        where: { userId, url: migratedQuestion.url },
        select: { id: true },
      });

      if (existingQuestion) {
        await tx.migrateQuestions.delete({
          where: { id: migratedQuestion.id },
        });
        return { alreadyExists: true };
      }

      let platform = migratedQuestion.platform?.trim();
      if (!platform) {
        const hostname = new URL(migratedQuestion.url).hostname
          .replace(/^www\./, "")
          .toLowerCase();
        platform = hostname.includes("leetcode")
          ? "LeetCode"
          : hostname.includes("geeksforgeeks")
            ? "GeeksforGeeks"
            : hostname;
      }

      const question = await tx.question.create({
        data: {
          name: migratedQuestion.name?.trim() || "Imported question",
          url: migratedQuestion.url,
          platform,
          difficulty: migratedQuestion.difficulty,
          remark: migratedQuestion.remark,
          solvedRemark: review,
          userId,
        },
      });

      await tx.migrateQuestions.delete({
        where: { id: migratedQuestion.id },
      });

      return { alreadyExists: false, question };
    });

    if (!result) {
      res.status(404).json({ message: "Migration question not found" });
      return;
    }

    res.status(200).json({
      message: result.alreadyExists
        ? "This question was already in your library"
        : "Question reviewed and saved",
      alreadyExists: result.alreadyExists,
      data: "question" in result ? result.question : null,
    });
  } catch (error) {
    console.error("Could not save reviewed migration question:", error);
    res.status(500).json({ message: "Could not save this question" });
  }
});

export default router;
