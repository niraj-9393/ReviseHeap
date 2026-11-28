import express from "express";
import {
  getAllTags,
  createTag,
  editTag,
  deleteTag,
} from "./tag.controller.js";
import { authMiddleware } from "../../utils/middleware.js";

const router: express.Router = express.Router();

router.get("/", authMiddleware, getAllTags);
router.post("/", authMiddleware, createTag);
router.post("/:id", authMiddleware, editTag);
router.get("/:id", authMiddleware, deleteTag);

export default router;
