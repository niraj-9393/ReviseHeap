ALTER TABLE "user"
ADD COLUMN "solveReviewOptions" JSONB,
ADD COLUMN "revisionReviewOptions" JSONB;

ALTER TABLE "Question"
ADD COLUMN "isImportant" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "revisionsCompleted" BOOLEAN NOT NULL DEFAULT false;
