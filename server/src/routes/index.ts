import express from "express";
import cycleRevisionRouter from "../features/cycle-revision/cycle-revision.routes.js";
import googleSheetsRouter from "../features/imports/google-sheets/google-sheets.routes.js";
import migrationQuestionsRouter from "../features/imports/migration-questions.routes.js";
import pdfRouter from "../features/imports/pdf/pdf.routes.js";
import questionRouter from "../features/questions/question.routes.js";
import revisionHeapRouter from "../features/revision-heap/revision-heap.routes.js";
import reviewOptionsRouter from "../features/reviews/review-options.routes.js";
import tagRouter from "../features/tags/tag.routes.js";

const apiRouter: express.Router = express.Router();

apiRouter.use("/question", reviewOptionsRouter);
apiRouter.use("/question", questionRouter);
apiRouter.use("/revision-heap", revisionHeapRouter);
apiRouter.use("/cycle-revision", cycleRevisionRouter);
apiRouter.use("/tags", tagRouter);
apiRouter.use("/migrate/googleSheet", googleSheetsRouter);
apiRouter.use("/migrate/pdf", pdfRouter);
apiRouter.use("/migrate/questions", migrationQuestionsRouter);

export default apiRouter;
