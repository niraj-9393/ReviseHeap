import express from "express";
import { authMiddleware } from "../../utils/middleware.js";
import {
  getCurrentRevisionSessionController,
  getRevisionQueueSummaryController,
  releaseRevisionSessionController,
  selectNextQuestionController,
  submitRevisionSessionController,
  updateQuestionPriorityController,
} from "./revision-heap.controller.js";

const router: express.Router = express.Router();

router.get("/summary", authMiddleware, getRevisionQueueSummaryController);
router.get("/session", authMiddleware, getCurrentRevisionSessionController);
router.post("/next", authMiddleware, selectNextQuestionController);
router.post("/submit", authMiddleware, submitRevisionSessionController);
router.post("/release", authMiddleware, releaseRevisionSessionController);
router.patch("/questions/:id/priority", authMiddleware, updateQuestionPriorityController);

export default router;
