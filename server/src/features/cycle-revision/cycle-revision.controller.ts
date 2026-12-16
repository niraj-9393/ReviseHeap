import type { Request, Response } from "express";
import { z } from "zod";
import {
  archiveCyclePattern,
  createCyclePattern,
  createCyclePatterns,
  CycleRevisionError,
  getCycleRevisionOverview,
  restoreCyclePattern,
  setCyclePatternCompleted,
  startCycle,
  updateCyclePattern,
} from "./cycle-revision.service.js";

const patternSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).nullable().optional(),
});
const patternsSchema = z.object({
  patterns: z.array(patternSchema).min(1).max(50),
});
const patternIdSchema = z.string().uuid();
const progressSchema = z.object({ isCompleted: z.boolean() });

const userIdFor = (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(401).json({ success: false, message: "Please sign in." });
    return null;
  }
  return req.userId;
};

const sendError = (
  res: Response,
  error: unknown,
  action: string,
) => {
  if (error instanceof CycleRevisionError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }
  console.error(`${action} error:`, error);
  return res.status(500).json({
    success: false,
    message: `Failed to ${action.toLowerCase()}.`,
  });
};

export const getCycleRevisionOverviewController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  try {
    return res.status(200).json({
      success: true,
      data: await getCycleRevisionOverview(userId),
    });
  } catch (error) {
    return sendError(res, error, "Load cycle revision");
  }
};

export const createCyclePatternController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  const input = patternSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      success: false,
      message: "Provide a pattern name up to 80 characters and a description up to 500 characters.",
      errors: input.error.issues,
    });
  }
  try {
    await createCyclePattern(userId, input.data);
    return res.status(201).json({
      success: true,
      data: await getCycleRevisionOverview(userId),
    });
  } catch (error) {
    return sendError(res, error, "Create cycle pattern");
  }
};

export const createCyclePatternsController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  const input = patternsSchema.safeParse(req.body);
  if (!input.success) {
    return res.status(400).json({
      success: false,
      message: "Add between 1 and 50 patterns. Each name can be up to 80 characters and each description up to 500 characters.",
      errors: input.error.issues,
    });
  }
  try {
    await createCyclePatterns(userId, input.data.patterns);
    return res.status(201).json({
      success: true,
      data: await getCycleRevisionOverview(userId),
    });
  } catch (error) {
    return sendError(res, error, "Create cycle patterns");
  }
};

export const updateCyclePatternController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  const patternId = patternIdSchema.safeParse(req.params.id);
  const input = patternSchema.safeParse(req.body);
  if (!patternId.success || !input.success) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid pattern ID, name, and description.",
    });
  }
  try {
    await updateCyclePattern(userId, patternId.data, input.data);
    return res.status(200).json({
      success: true,
      data: await getCycleRevisionOverview(userId),
    });
  } catch (error) {
    return sendError(res, error, "Update cycle pattern");
  }
};

export const archiveCyclePatternController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  const patternId = patternIdSchema.safeParse(req.params.id);
  if (!patternId.success) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid pattern ID.",
    });
  }
  try {
    const result = await archiveCyclePattern(userId, patternId.data);
    return res.status(200).json({
      success: true,
      data: {
        ...result,
        overview: await getCycleRevisionOverview(userId),
      },
    });
  } catch (error) {
    return sendError(res, error, "Archive cycle pattern");
  }
};

export const restoreCyclePatternController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  const patternId = patternIdSchema.safeParse(req.params.id);
  if (!patternId.success) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid pattern ID.",
    });
  }
  try {
    await restoreCyclePattern(userId, patternId.data);
    return res.status(200).json({
      success: true,
      data: await getCycleRevisionOverview(userId),
    });
  } catch (error) {
    return sendError(res, error, "Restore cycle pattern");
  }
};

export const setCyclePatternProgressController = async (
  req: Request,
  res: Response,
) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  const patternId = patternIdSchema.safeParse(req.params.id);
  const input = progressSchema.safeParse(req.body);
  if (!patternId.success || !input.success) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid pattern ID and completion status.",
    });
  }
  try {
    const result = await setCyclePatternCompleted(
      userId,
      patternId.data,
      input.data.isCompleted,
    );
    return res.status(200).json({
      success: true,
      data: {
        ...result,
        overview: await getCycleRevisionOverview(userId),
      },
    });
  } catch (error) {
    return sendError(res, error, "Update cycle progress");
  }
};

export const startCycleController = async (req: Request, res: Response) => {
  const userId = userIdFor(req, res);
  if (!userId) return;
  try {
    await startCycle(userId);
    return res.status(201).json({
      success: true,
      data: await getCycleRevisionOverview(userId),
    });
  } catch (error) {
    return sendError(res, error, "Start revision cycle");
  }
};
