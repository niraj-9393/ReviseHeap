import express, { type Request, type Response } from "express";
import { authMiddleware } from "../../utils/middleware.js";
import { prisma } from "../../utils/prisma.js";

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

export default router;
