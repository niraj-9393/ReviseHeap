-- CreateTable
CREATE TABLE "CyclePattern" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CyclePattern_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevisionCycle" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currentUserId" TEXT,
    "cycleNumber" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevisionCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CyclePatternProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "patternId" TEXT NOT NULL,
    "patternName" TEXT NOT NULL,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CyclePatternProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CyclePattern_userId_isActive_position_idx" ON "CyclePattern"("userId", "isActive", "position");

-- CreateIndex
CREATE UNIQUE INDEX "CyclePattern_userId_nameKey_key" ON "CyclePattern"("userId", "nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "CyclePattern_id_userId_key" ON "CyclePattern"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "RevisionCycle_currentUserId_key" ON "RevisionCycle"("currentUserId");

-- CreateIndex
CREATE INDEX "RevisionCycle_userId_cycleNumber_idx" ON "RevisionCycle"("userId", "cycleNumber");

-- CreateIndex
CREATE UNIQUE INDEX "RevisionCycle_userId_cycleNumber_key" ON "RevisionCycle"("userId", "cycleNumber");

-- CreateIndex
CREATE UNIQUE INDEX "RevisionCycle_id_userId_key" ON "RevisionCycle"("id", "userId");

-- CreateIndex
CREATE INDEX "CyclePatternProgress_userId_cycleId_idx" ON "CyclePatternProgress"("userId", "cycleId");

-- CreateIndex
CREATE INDEX "CyclePatternProgress_userId_patternId_idx" ON "CyclePatternProgress"("userId", "patternId");

-- CreateIndex
CREATE UNIQUE INDEX "CyclePatternProgress_cycleId_patternId_key" ON "CyclePatternProgress"("cycleId", "patternId");

-- AddForeignKey
ALTER TABLE "CyclePattern" ADD CONSTRAINT "CyclePattern_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionCycle" ADD CONSTRAINT "RevisionCycle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevisionCycle" ADD CONSTRAINT "RevisionCycle_currentUserId_fkey" FOREIGN KEY ("currentUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CyclePatternProgress" ADD CONSTRAINT "CyclePatternProgress_cycleId_userId_fkey" FOREIGN KEY ("cycleId", "userId") REFERENCES "RevisionCycle"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CyclePatternProgress" ADD CONSTRAINT "CyclePatternProgress_patternId_userId_fkey" FOREIGN KEY ("patternId", "userId") REFERENCES "CyclePattern"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "Question_userId_noMoreRevision_priorityScore_lastQueuedAt_idx" RENAME TO "Question_userId_noMoreRevision_priorityScore_lastQueuedAt_q_idx";

-- RenameIndex
ALTER INDEX "Question_userId_topPriority_topPriorityAt_idx" RENAME TO "Question_userId_topPriority_topPriorityAt_topPrioritySequen_idx";
