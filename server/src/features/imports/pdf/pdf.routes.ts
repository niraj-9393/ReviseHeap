import express, { type Request, type Response } from "express";
import { upload } from "./upload.middleware.js";
import { PDFParse } from "pdf-parse";
import textTOsheet from "../extraction/make-sheet.js";
import { authMiddleware } from "../../../utils/middleware.js";
import { addMigQuestion } from "../shared/add-to-migration-db.service.js";
const router: express.Router = express.Router();
router.post(
  "/upload",
  authMiddleware,
  upload.single("sheet"),
  async (req: Request, res: Response) => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ message: "sheet file is required" });
        return;
      }
      const parser = new PDFParse({ data: file.buffer });
      const pdfData = await parser.getText();
      await parser.destroy();

      const extractedText = pdfData.text;
      const aiData = await textTOsheet(extractedText);
      console.log(aiData);
      if (aiData.totalProblems == 0) {
        res.status(200).json({
          message: "upload file where dsa question available",
          savedCount: 0,
          totalProblems: 0,
        });
        return;
      }
      // add quesiton to db 
          const result = await addMigQuestion(req.userId!,aiData.problems);
      res.status(200).json({
        message: `Saved ${result} of ${aiData.totalProblems} extracted questions`,
        savedCount: result,
        totalProblems: aiData.totalProblems,
      });
    } catch (error) {
      console.error("Could not process uploaded PDF:", error);
      res.status(500).json({
        message: "Could not process the uploaded PDF",
      });
    }
  },
);

export default router;
