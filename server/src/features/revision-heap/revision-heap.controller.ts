import type { Request, Response } from "express";
import { z } from "zod";
import {
  getCurrentRevisionSession,
  getRevisionQueueSummary,
  releaseRevisionSession,
  selectNextQuestion,
  submitRevisionSession,
  updateQuestionPriorityFlags,
} from "./revision-heap.service.js";
import { getRevisionExperienceIds } from "../../services/rpsCalculate.js";

const submitSchema = z
  .object({
    revisionSessionId: z.string().uuid(),
    revisionExperience: z.string().optional(),
    revisionRemark: z.string().max(80).nullish(),
    noMoreRevision: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.noMoreRevision === true ||
      getRevisionExperienceIds().includes(value.revisionExperience ?? ""),
    { message: "Choose a valid revision result" },
  );

const priorityFlagsSchema = z
  .object({
    topPriority: z.boolean().optional(),
    noMoreRevision: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.topPriority !== undefined || value.noMoreRevision !== undefined,
    { message: "Choose a priority status to update" },
  );

const userIdFor = (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(401).json({ success: false, message: "Please sign in" });
    return null;
  }
  return req.userId;
};

export const getRevisionQueueSummaryController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;

  try {
    res.status(200).json({
      success: true,
      data: await getRevisionQueueSummary(userId),
    });
  } catch (error) {
    console.error("Get revision queue summary error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load the revision queue",
    });
  }
};

export const getCurrentRevisionSessionController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;

  try {
    res.status(200).json({
      success: true,
      data: await getCurrentRevisionSession(userId),
    });
  } catch (error) {
    console.error("Get active revision session error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load the active revision session",
    });
  }
};

export const selectNextQuestionController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;

  try {
    const selection = await selectNextQuestion(userId);
    if (selection && "conflict" in selection) {
      return res.status(409).json({
        success: false,
        message:
          "You already have an active revision session. Refresh the heap to resume it.",
      });
    }
    if (!selection) {
      return res.status(404).json({
        success: false,
        message: "No questions available for revision.",
      });
    }

    return res.status(200).json({ success: true, data: selection });
  } catch (error) {
    console.error("Select next revision question error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to select the next question",
    });
  }
};

export const submitRevisionSessionController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;

  const input = submitSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid revision result",
      errors: input.error.issues,
    });
  }

  try {
    const result = await submitRevisionSession(
      userId,
      input.data.revisionSessionId,
      input.data.revisionExperience ?? "",
      input.data.noMoreRevision === true,
      input.data.revisionRemark,
    );
    if (!result) {
      return res.status(409).json({
        success: false,
        message: "This revision session has expired or was already completed.",
      });
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Submit revision result error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save the revision result",
    });
  }
};

export const releaseRevisionSessionController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;

  const sessionId = z.string().uuid().safeParse(req.body?.revisionSessionId);
  if (!sessionId.success) {
    return res.status(400).json({
      success: false,
      message: "A valid revision session ID is required",
    });
  }

  try {
    const released = await releaseRevisionSession(userId, sessionId.data);
    if (!released) {
      return res.status(404).json({
        success: false,
        message: "Revision session not found",
      });
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Release revision session error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to release the revision session",
    });
  }
};

export const updateQuestionPriorityController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;

  const questionId = z.string().uuid().safeParse(req.params.id);
  const flags = priorityFlagsSchema.safeParse(req.body);
  if (!questionId.success || !flags.success) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid question ID and priority status",
      errors: flags.success ? undefined : flags.error.issues,
    });
  }

  try {
    const result = await updateQuestionPriorityFlags(
      userId,
      questionId.data,
      {
        ...(flags.data.topPriority !== undefined
          ? { topPriority: flags.data.topPriority }
          : {}),
        ...(flags.data.noMoreRevision !== undefined
          ? { noMoreRevision: flags.data.noMoreRevision }
          : {}),
      },
    );
    if (result.status === "not_found") {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }
    if (result.status === "reactivation_required") {
      return res.status(409).json({
        success: false,
        message: "Reactivate this question from the browser extension.",
      });
    }
    if (result.status === "no_more_revision") {
      return res.status(409).json({
        success: false,
        message: "A question marked No More Revision cannot be promoted.",
      });
    }

    return res.status(200).json({ success: true, data: result.question });
  } catch (error) {
    console.error("Update question priority error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update question priority",
    });
  }
};
