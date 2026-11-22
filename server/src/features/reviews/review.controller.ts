import type { Request, Response } from "express";
import {
  getReviewOptions,
  parseReviewOptions,
  saveReviewOptions,
} from "./review-options.service.js";
import { prisma } from "../../utils/prisma.js";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const getReviewOptionsController = async (
  req: Request,
  res: Response,
) => {
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Please sign in" });
  }

  try {
    return res.status(200).json({
      success: true,
      data: await getReviewOptions(userId),
    });
  } catch (error) {
    console.error("Get review options error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to get review options",
    });
  }
};

export const updateReviewOptionsController = async (
  req: Request,
  res: Response,
) => {
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Please sign in" });
  }

  const options = parseReviewOptions(req.body);
  if (!options) {
    return res.status(400).json({
      success: false,
      message:
        "Provide all existing review labels without changing their order or count",
    });
  }

  try {
    return res.status(200).json({
      success: true,
      data: await saveReviewOptions(userId, options),
    });
  } catch (error) {
    console.error("Update review options error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update review options",
    });
  }
};

export const updateRevisionFlags = async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Please sign in" });
  }

  const body = isRecord(req.body) ? req.body : {};
  const { questionId, isImportant, revisionsCompleted } = body;
  const hasValidFlag =
    typeof isImportant === "boolean" ||
    typeof revisionsCompleted === "boolean";

  if (
    typeof questionId !== "string" ||
    !questionId ||
    !hasValidFlag ||
    (isImportant !== undefined && typeof isImportant !== "boolean") ||
    (revisionsCompleted !== undefined &&
      typeof revisionsCompleted !== "boolean")
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide a question ID and at least one valid revision flag",
    });
  }

  try {
    const result = await prisma.question.updateMany({
      where: { id: questionId, userId },
      data: {
        ...(typeof isImportant === "boolean" ? { isImportant } : {}),
        ...(typeof revisionsCompleted === "boolean"
          ? { revisionsCompleted }
          : {}),
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: { questionId, isImportant, revisionsCompleted },
    });
  } catch (error) {
    console.error("Update revision flags error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update revision flags",
    });
  }
};
