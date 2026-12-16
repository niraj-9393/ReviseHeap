import express from "express";
import { authMiddleware } from "../../utils/middleware.js";
import {
  archiveCyclePatternController,
  createCyclePatternController,
  createCyclePatternsController,
  getCycleRevisionOverviewController,
  restoreCyclePatternController,
  setCyclePatternProgressController,
  startCycleController,
  updateCyclePatternController,
} from "./cycle-revision.controller.js";

const router: express.Router = express.Router();

router.use(authMiddleware);
router.get("/summary", getCycleRevisionOverviewController);
router.post("/patterns/bulk", createCyclePatternsController);
router.post("/patterns", createCyclePatternController);
router.patch("/patterns/:id", updateCyclePatternController);
router.post("/patterns/:id/archive", archiveCyclePatternController);
router.post("/patterns/:id/restore", restoreCyclePatternController);
router.patch("/patterns/:id/progress", setCyclePatternProgressController);
router.post("/cycles/start", startCycleController);

export default router;
