import express from "express";

import {
  createQuestion,
  deleteQuestion,
  updateQuestion,
  getAllQuestion,
  getQuestion,
  qestionSolved,
  updateRevision,
  
} from "../controller/question.controller.js";
import {
  getReviewOptionsController,
  updateRevisionFlags,
  updateReviewOptionsController,
} from "../controller/review.controller.js";
import { authMiddleware } from "../utils/middleware.js";

const router: express.Router = express.Router();

router.post("/", authMiddleware, createQuestion);
router.get("/", authMiddleware, getAllQuestion);
router.post("/revision", authMiddleware, updateRevision);
router.post("/solved", authMiddleware, qestionSolved);
router.get("/review-options", authMiddleware, getReviewOptionsController);
router.put("/review-options", authMiddleware, updateReviewOptionsController);
router.patch("/revision-flags", authMiddleware, updateRevisionFlags);

router.get("/:id", authMiddleware, getQuestion);
router.post("/:id", authMiddleware, updateQuestion);
router.get("/:id", authMiddleware, deleteQuestion);

export default router;
