import { randomUUID } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../utils/prisma.js";
import {
  calculateRevisionPriority,
  getRevisionExperienceLabel,
  resolveRevisionExperience,
} from "../../services/rpsCalculate.js";
import {
  choosePriorityQueue,
  compareQueueItems,
  HIGH_PRIORITY_WEIGHT,
  LOW_PRIORITY_WEIGHT,
} from "./queue-policy.js";

export const REVISION_LOCK_MINUTES = 30;

const questionDetails = {
  tags: { include: { tag: true } },
  revisions: { orderBy: { revisionCount: "desc" as const } },
} satisfies Prisma.QuestionInclude;

type Transaction = Prisma.TransactionClient;

const lockUserQueue = async (tx: Transaction, userId: string) => {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "user" WHERE id = ${userId} FOR UPDATE
  `;
};

const getOrCreateQueueState = async (tx: Transaction, userId: string) => {
  const existingState = await tx.revisionQueueState.findUnique({
    where: { userId },
  });
  if (existingState) return existingState;

  const questions = await tx.question.aggregate({
    where: { userId },
    _max: { queueSequence: true },
  });
  return tx.revisionQueueState.create({
    data: {
      userId,
      highPrioritySelectionsRemain: HIGH_PRIORITY_WEIGHT,
      lowPrioritySelectionsRemain: 0,
      nextQueueSequence: (questions._max.queueSequence ?? 0) + 1,
    },
  });
};

export const allocateQueueSequence = async (tx: Transaction, userId: string) => {
  const state = await getOrCreateQueueState(tx, userId);
  await tx.revisionQueueState.update({
    where: { userId },
    data: { nextQueueSequence: { increment: 1 } },
  });
  return state.nextQueueSequence;
};

const availableLockFilter = () => ({
  OR: [
    { revisionSessionId: null },
    { revisionLockExpiresAt: { lte: new Date() } },
  ],
});

const sessionQuestion = async (tx: Transaction, userId: string) =>
  tx.question.findFirst({
    where: {
      userId,
      revisionSessionId: { not: null },
      revisionLockExpiresAt: { gt: new Date() },
    },
    include: questionDetails,
    orderBy: { revisionStartedAt: "asc" },
  });

export const getCurrentRevisionSession = async (userId: string) =>
  prisma.question.findFirst({
    where: {
      userId,
      revisionSessionId: { not: null },
      revisionLockExpiresAt: { gt: new Date() },
    },
    include: questionDetails,
    orderBy: { revisionStartedAt: "asc" },
  });

export const selectNextQuestion = async (userId: string) =>
  prisma.$transaction(async (tx) => {
    await lockUserQueue(tx, userId);

    const activeQuestion = await sessionQuestion(tx, userId);
    if (activeQuestion) {
      return { conflict: "active_session" as const };
    }

    const now = new Date();
    const state = await getOrCreateQueueState(tx, userId);

    const eligibleBase = {
      userId,
      noMoreRevision: false,
      ...availableLockFilter(),
    };

    const topQuestion = await tx.question.findFirst({
      where: { ...eligibleBase, topPriority: true },
      orderBy: [
        { topPriorityAt: "asc" },
        { topPrioritySequence: "asc" },
        { createdAt: "asc" },
        { id: "asc" },
      ],
    });

    let question = topQuestion;
    let category: "top" | "high" | "low" = "top";
    let nextCycle = {
      highPrioritySelectionsRemain: state.highPrioritySelectionsRemain,
      lowPrioritySelectionsRemain: state.lowPrioritySelectionsRemain,
    };

    if (!question) {
      const highQuestion = await tx.question.findFirst({
        where: { ...eligibleBase, topPriority: false },
        orderBy: [
          { priorityScore: "desc" },
          { lastQueuedAt: "asc" },
          { queueSequence: "asc" },
          { createdAt: "asc" },
          { id: "asc" },
        ],
      });
      const lowQuestion = await tx.question.findFirst({
        where: { ...eligibleBase, topPriority: false },
        orderBy: [
          { priorityScore: "asc" },
          { lastQueuedAt: "asc" },
          { queueSequence: "asc" },
          { createdAt: "asc" },
          { id: "asc" },
        ],
      });

      const decision = choosePriorityQueue(
        highQuestion !== null,
        lowQuestion !== null,
        nextCycle,
      );
      nextCycle = {
        highPrioritySelectionsRemain: decision.highPrioritySelectionsRemain,
        lowPrioritySelectionsRemain: decision.lowPrioritySelectionsRemain,
      };

      if (decision.queue === "high") {
        question = highQuestion;
        category = "high";
      } else if (decision.queue === "low") {
        question = lowQuestion;
        category = "low";
      }
    }

    if (!question) return null;

    const revisionSessionId = randomUUID();
    const expiresAt = new Date(now.getTime() + REVISION_LOCK_MINUTES * 60_000);
    const claimed = await tx.question.updateMany({
      where: {
        id: question.id,
        userId,
        noMoreRevision: false,
        ...availableLockFilter(),
      },
      data: {
        revisionSessionId,
        revisionStartedAt: now,
        revisionLockExpiresAt: expiresAt,
      },
    });

    if (claimed.count !== 1) return null;

    if (!topQuestion) {
      await tx.revisionQueueState.update({
        where: { userId },
        data: nextCycle,
      });
    }

    const claimedQuestion = await tx.question.findUniqueOrThrow({
      where: { id: question.id },
      include: questionDetails,
    });

    return {
      question: claimedQuestion,
      revisionSessionId,
      revisionStartedAt: now,
      revisionLockExpiresAt: expiresAt,
      category,
      resumed: false,
    };
  });

const createRevision = async (
  tx: Transaction,
  question: NonNullable<Awaited<ReturnType<typeof sessionQuestion>>>,
  revisionExperience: string,
  revisionRemarkOverride?: string | null,
) => {
  const updatedRevisionCount = question.revisionCount + 1;
  const calculation = calculateRevisionPriority(
    revisionExperience,
    updatedRevisionCount,
  );
  if (!calculation) return null;
  const defaultRevisionRemark = getRevisionExperienceLabel(
    calculation.revisionExperience,
  );
  if (!defaultRevisionRemark) return null;
  const revisionRemark =
    revisionRemarkOverride?.trim() || defaultRevisionRemark;
  const queueSequence = await allocateQueueSequence(tx, question.userId);

  const revision = await tx.revision.create({
    data: {
      questionId: question.id,
      revisionCount: calculation.revisionCount,
      revisionRemark,
      reviewType: calculation.revisionExperience,
      reviewScore: calculation.reviewScore,
      reviewManagementPoint: calculation.reviewManagementPoint,
      resultingPriorityScore: calculation.priorityScore,
    },
  });

  const updatedQuestion = await tx.question.update({
    where: { id: question.id },
    data: {
      priorityScore: calculation.priorityScore,
      revisionCount: calculation.revisionCount,
      lastRevisedAt: revision.revisitedAt,
      lastQueuedAt: revision.revisitedAt,
      queueSequence,
      revisionSessionId: null,
      revisionStartedAt: null,
      revisionLockExpiresAt: null,
    },
    include: questionDetails,
  });

  return { question: updatedQuestion, revision, calculation };
};

export const submitRevisionSession = async (
  userId: string,
  revisionSessionId: string,
  revisionExperience: string,
  noMoreRevision = false,
  revisionRemark?: string | null,
) =>
  prisma.$transaction(async (tx) => {
    await lockUserQueue(tx, userId);
    const question = await tx.question.findFirst({
      where: {
        userId,
        revisionSessionId,
        revisionLockExpiresAt: { gt: new Date() },
      },
      include: questionDetails,
    });

    if (!question) return null;

    if (noMoreRevision) {
      const updatedQuestion = await tx.question.update({
        where: { id: question.id },
        data: {
          noMoreRevision: true,
          topPriority: false,
          topPriorityAt: null,
          topPrioritySequence: null,
          revisionSessionId: null,
          revisionStartedAt: null,
          revisionLockExpiresAt: null,
        },
        include: questionDetails,
      });
      return { question: updatedQuestion, revision: null, calculation: null };
    }

    return createRevision(
      tx,
      question,
      revisionExperience,
      revisionRemark,
    );
  });

export const submitExtensionRevision = async (
  userId: string,
  questionId: string,
  revisionExperience: string,
  revisionRemark: string | null,
) =>
  prisma.$transaction(async (tx) => {
    await lockUserQueue(tx, userId);
    const question = await tx.question.findFirst({
      where: { id: questionId, userId },
      include: questionDetails,
    });
    if (!question) return { status: "not_found" as const };
    if (question.noMoreRevision) {
      return { status: "no_more_revision" as const };
    }

    if (
      question.revisionLockExpiresAt &&
      question.revisionLockExpiresAt > new Date()
    ) {
      return { status: "locked" as const };
    }

    const resolvedExperience = resolveRevisionExperience(revisionExperience);
    if (!resolvedExperience) return { status: "invalid_experience" as const };

    const result = await createRevision(
      tx,
      question,
      resolvedExperience,
      revisionRemark,
    );
    if (!result) return { status: "invalid_experience" as const };

    await tx.migrateQuestions.deleteMany({
      where: { userId, url: question.url },
    });
    return { status: "created" as const, ...result };
  });

export const releaseRevisionSession = async (
  userId: string,
  revisionSessionId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockUserQueue(tx, userId);
    const result = await tx.question.updateMany({
      where: { userId, revisionSessionId },
      data: {
        revisionSessionId: null,
        revisionStartedAt: null,
        revisionLockExpiresAt: null,
      },
    });
    return result.count > 0;
  });

export const updateQuestionPriorityFlags = async (
  userId: string,
  questionId: string,
  flags: { topPriority?: boolean; noMoreRevision?: boolean },
) =>
  prisma.$transaction(async (tx) => {
    await lockUserQueue(tx, userId);
    const question = await tx.question.findFirst({
      where: { userId, id: questionId },
    });
    if (!question) return { status: "not_found" as const };
    if (flags.noMoreRevision === false && question.noMoreRevision) {
      return { status: "reactivation_required" as const };
    }
    if (flags.topPriority === true && question.noMoreRevision) {
      return { status: "no_more_revision" as const };
    }

    const data: Prisma.QuestionUpdateInput = {};
    if (flags.noMoreRevision === true) {
      data.noMoreRevision = true;
      data.topPriority = false;
      data.topPriorityAt = null;
      data.topPrioritySequence = null;
      data.revisionSessionId = null;
      data.revisionStartedAt = null;
      data.revisionLockExpiresAt = null;
    } else if (
      flags.topPriority !== undefined &&
      flags.topPriority !== question.topPriority
    ) {
      data.topPriority = flags.topPriority;
      data.topPriorityAt = flags.topPriority ? new Date() : null;
      data.topPrioritySequence = flags.topPriority
        ? await allocateQueueSequence(tx, userId)
        : null;
    }

    const updatedQuestion = await tx.question.update({
      where: { id: question.id },
      data,
      include: questionDetails,
    });
    return { status: "updated" as const, question: updatedQuestion };
  });

export const getRevisionQueueSummary = async (userId: string) => {
  const now = new Date();
  const [ordinary, topPriority, noMoreRevision, activeSession] =
    await Promise.all([
      prisma.question.findMany({
        where: { userId, noMoreRevision: false, topPriority: false },
        include: questionDetails,
        orderBy: [
          { priorityScore: "desc" },
          { lastQueuedAt: "asc" },
          { queueSequence: "asc" },
          { createdAt: "asc" },
          { id: "asc" },
        ],
      }),
      prisma.question.findMany({
        where: { userId, noMoreRevision: false, topPriority: true },
        include: questionDetails,
        orderBy: [
          { topPriorityAt: "asc" },
          { topPrioritySequence: "asc" },
          { createdAt: "asc" },
          { id: "asc" },
        ],
      }),
      prisma.question.findMany({
        where: { userId, noMoreRevision: true },
        include: questionDetails,
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      }),
      prisma.question.findFirst({
        where: {
          userId,
          revisionSessionId: { not: null },
          revisionLockExpiresAt: { gt: now },
        },
        include: questionDetails,
        orderBy: { revisionStartedAt: "asc" },
      }),
    ]);

  const pendingOrdinary = activeSession
    ? ordinary.filter((question) => question.id !== activeSession.id)
    : ordinary;
  const pendingTopPriority = activeSession
    ? topPriority.filter((question) => question.id !== activeSession.id)
    : topPriority;
  const lowPriority = [...pendingOrdinary].sort(
    (first, second) => compareQueueItems("low", first, second),
  );

  const queueState = await prisma.revisionQueueState.findUnique({
    where: { userId },
  });

  return {
    highPriority: pendingOrdinary,
    lowPriority,
    topPriority: pendingTopPriority,
    noMoreRevision,
    activeSession,
    stats: {
      eligible: pendingOrdinary.length + pendingTopPriority.length,
      ordinary: pendingOrdinary.length,
      topPriority: pendingTopPriority.length,
      noMoreRevision: noMoreRevision.length,
    },
    selection: {
      highPriorityWeight: HIGH_PRIORITY_WEIGHT,
      lowPriorityWeight: LOW_PRIORITY_WEIGHT,
      highPrioritySelectionsRemain:
        queueState?.highPrioritySelectionsRemain ?? HIGH_PRIORITY_WEIGHT,
    },
  };
};
