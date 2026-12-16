ALTER TABLE "Question"
ADD COLUMN "solvedExperience" TEXT,
ADD COLUMN "priorityScore" INTEGER NOT NULL DEFAULT 25,
ADD COLUMN "revisionCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "topPriority" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "topPriorityAt" TIMESTAMP(3),
ADD COLUMN "topPrioritySequence" INTEGER,
ADD COLUMN "noMoreRevision" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "lastQueuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "queueSequence" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastRevisedAt" TIMESTAMP(3),
ADD COLUMN "revisionSessionId" TEXT,
ADD COLUMN "revisionStartedAt" TIMESTAMP(3),
ADD COLUMN "revisionLockExpiresAt" TIMESTAMP(3);

UPDATE "Question"
SET
  "revisionCount" = COALESCE((
    SELECT MAX("Revision"."revisionCount")
    FROM "Revision"
    WHERE "Revision"."questionId" = "Question"."id"
  ), 0),
  "solvedExperience" = CASE LOWER(TRIM(COALESCE("solvedRemark", '')))
    WHEN 'instantly_solved' THEN 'instantly_solved'
    WHEN 'instantly solved' THEN 'instantly_solved'
    WHEN 'solved_comfortably' THEN 'solved_comfortably'
    WHEN 'solved comfortably' THEN 'solved_comfortably'
    WHEN 'solved_but_struggled' THEN 'solved_but_struggled'
    WHEN 'solved but struggled' THEN 'solved_but_struggled'
    WHEN 'brute_force_optimization_help' THEN 'brute_force_optimization_help'
    WHEN 'brute force solved, optimization needed help' THEN 'brute_force_optimization_help'
    WHEN 'brute_force_couldnt_optimize' THEN 'brute_force_couldnt_optimize'
    WHEN 'brute force solved, couldn''t optimize' THEN 'brute_force_couldnt_optimize'
    WHEN 'solved_with_hint' THEN 'solved_with_hint'
    WHEN 'solved with a hint' THEN 'solved_with_hint'
    WHEN 'solved_with_ai' THEN 'solved_with_ai'
    WHEN 'solved with ai assistance' THEN 'solved_with_ai'
    WHEN 'solved_with_tutorial' THEN 'solved_with_tutorial'
    WHEN 'solved with tutorial/explanation' THEN 'solved_with_tutorial'
    WHEN 'couldnt_solve' THEN 'couldnt_solve'
    WHEN 'couldn''t solve' THEN 'couldnt_solve'
    ELSE NULL
  END;

UPDATE "Question"
SET "priorityScore" =
  CASE "solvedExperience"
    WHEN 'instantly_solved' THEN 5
    WHEN 'solved_comfortably' THEN 10
    WHEN 'solved_but_struggled' THEN 15
    WHEN 'brute_force_optimization_help' THEN 20
    WHEN 'brute_force_couldnt_optimize' THEN 25
    WHEN 'solved_with_hint' THEN 30
    WHEN 'solved_with_ai' THEN 35
    WHEN 'solved_with_tutorial' THEN 40
    WHEN 'couldnt_solve' THEN 45
    ELSE 10
  END
  + CASE LOWER(TRIM(COALESCE("userDifficulty", "difficulty", 'medium')))
    WHEN 'easy' THEN 5
    WHEN 'hard' THEN 25
    ELSE 15
  END;

WITH queue_order AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "lastQueuedAt", "createdAt", "id"
    ) AS "sequence"
  FROM "Question"
)
UPDATE "Question"
SET "queueSequence" = queue_order."sequence"
FROM queue_order
WHERE "Question"."id" = queue_order."id";

WITH promotion_order AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "topPriorityAt" NULLS LAST, "createdAt", "id"
    ) AS "sequence"
  FROM "Question"
  WHERE "topPriority" = true
)
UPDATE "Question"
SET "topPrioritySequence" = promotion_order."sequence"
FROM promotion_order
WHERE "Question"."id" = promotion_order."id";

ALTER TABLE "Revision"
ADD COLUMN "reviewType" TEXT,
ADD COLUMN "reviewScore" INTEGER,
ADD COLUMN "reviewManagementPoint" INTEGER,
ADD COLUMN "resultingPriorityScore" INTEGER;

UPDATE "Revision"
SET "reviewType" = CASE LOWER(TRIM(COALESCE("revisionRemark", '')))
  WHEN 'solved_instantly' THEN 'solved_instantly'
  WHEN 'solved instantly' THEN 'solved_instantly'
  WHEN 'solved_comfortably' THEN 'solved_comfortably'
  WHEN 'solved comfortably' THEN 'solved_comfortably'
  WHEN 'solved_with_struggle' THEN 'solved_with_struggle'
  WHEN 'solved with some struggle' THEN 'solved_with_struggle'
  WHEN 'needed_hint' THEN 'needed_hint'
  WHEN 'needed a hint' THEN 'needed_hint'
  WHEN 'needed_review' THEN 'needed_review'
  WHEN 'needed to review the approach' THEN 'needed_review'
  WHEN 'needed_tutorial' THEN 'needed_tutorial'
  WHEN 'needed a tutorial/explanation' THEN 'needed_tutorial'
  WHEN 'needed_ai' THEN 'needed_ai'
  WHEN 'needed ai assistance' THEN 'needed_ai'
  WHEN 'couldnt_solve' THEN 'couldnt_solve'
  WHEN 'couldn''t solve' THEN 'couldnt_solve'
  WHEN 'forgot_approach' THEN 'forgot_approach'
  WHEN 'forgot the approach completely' THEN 'forgot_approach'
  ELSE NULL
END;

UPDATE "Revision"
SET
  "reviewScore" = CASE "reviewType"
    WHEN 'solved_instantly' THEN 5
    WHEN 'solved_comfortably' THEN 10
    WHEN 'solved_with_struggle' THEN 15
    WHEN 'needed_hint' THEN 20
    WHEN 'needed_review' THEN 25
    WHEN 'needed_tutorial' THEN 30
    WHEN 'needed_ai' THEN 35
    WHEN 'couldnt_solve' THEN 40
    WHEN 'forgot_approach' THEN 45
    ELSE NULL
  END,
  "reviewManagementPoint" = CASE "reviewType"
    WHEN 'solved_instantly' THEN 0
    WHEN 'solved_comfortably' THEN 0
    WHEN 'solved_with_struggle' THEN 0
    WHEN 'needed_hint' THEN 0
    WHEN 'needed_review' THEN 3
    WHEN 'needed_tutorial' THEN 4
    WHEN 'needed_ai' THEN 4
    WHEN 'couldnt_solve' THEN 5
    WHEN 'forgot_approach' THEN 5
    ELSE NULL
  END;

UPDATE "Revision"
SET "resultingPriorityScore" = LEAST(
  "reviewScore" + CASE
    WHEN "reviewScore" >= 25 THEN "revisionCount" * "reviewManagementPoint"
    ELSE 0
  END,
  70
)
WHERE "reviewScore" IS NOT NULL;

UPDATE "Question"
SET
  "priorityScore" = latest."resultingPriorityScore",
  "lastRevisedAt" = latest."revisitedAt",
  "lastQueuedAt" = latest."revisitedAt"
FROM (
  SELECT DISTINCT ON ("questionId")
    "questionId",
    "resultingPriorityScore",
    "revisitedAt"
  FROM "Revision"
  WHERE "resultingPriorityScore" IS NOT NULL
  ORDER BY "questionId", "revisionCount" DESC
) AS latest
WHERE "Question"."id" = latest."questionId";

CREATE TABLE "RevisionQueueState" (
  "userId" TEXT NOT NULL,
  "highPrioritySelectionsRemain" INTEGER NOT NULL DEFAULT 3,
  "lowPrioritySelectionsRemain" INTEGER NOT NULL DEFAULT 0,
  "nextQueueSequence" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "RevisionQueueState_pkey" PRIMARY KEY ("userId")
);

INSERT INTO "RevisionQueueState" (
  "userId",
  "highPrioritySelectionsRemain",
  "lowPrioritySelectionsRemain",
  "nextQueueSequence",
  "updatedAt"
)
SELECT
  "user"."id",
  3,
  0,
  COALESCE(MAX("Question"."queueSequence"), 0) + 1,
  CURRENT_TIMESTAMP
FROM "user"
LEFT JOIN "Question" ON "Question"."userId" = "user"."id"
GROUP BY "user"."id";

CREATE UNIQUE INDEX "Question_revisionSessionId_key"
ON "Question"("revisionSessionId");

CREATE INDEX "Question_userId_noMoreRevision_priorityScore_lastQueuedAt_idx"
ON "Question"("userId", "noMoreRevision", "priorityScore", "lastQueuedAt", "queueSequence");

CREATE INDEX "Question_userId_topPriority_topPriorityAt_idx"
ON "Question"("userId", "topPriority", "topPriorityAt", "topPrioritySequence");

CREATE INDEX "Question_userId_revisionLockExpiresAt_idx"
ON "Question"("userId", "revisionLockExpiresAt");

ALTER TABLE "RevisionQueueState"
ADD CONSTRAINT "RevisionQueueState_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "user"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
