import express from "express";
import {
  getReviewOptionsController,
  updateRevisionFlags,
  updateReviewOptionsController,
} from "./review.controller.js";
import { authMiddleware } from "../../utils/middleware.js";

const router: express.Router = express.Router();

router.get("/review-options", authMiddleware, getReviewOptionsController);
router.put("/review-options", authMiddleware, updateReviewOptionsController);
router.patch("/revision-flags", authMiddleware, updateRevisionFlags);

export default router;
