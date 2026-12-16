import { prisma } from "../../utils/prisma.js";

type TransactionClient = Parameters<
  Parameters<typeof prisma.$transaction>[0]
>[0];

export class CycleRevisionError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "CycleRevisionError";
  }
}

const normalizeName = (name: string) => name.trim().normalize("NFKC");
const nameKeyFor = (name: string) => normalizeName(name).toLowerCase();

const lockUser = async (tx: TransactionClient, userId: string) => {
  await tx.$queryRaw`SELECT "id" FROM "user" WHERE "id" = ${userId} FOR UPDATE`;
};

const currentCycleFor = (tx: TransactionClient, userId: string) =>
  tx.revisionCycle.findFirst({
    where: { userId, currentUserId: userId },
  });

const completionStats = async (
  tx: TransactionClient,
  userId: string,
  cycleId: string,
) => {
  const [total, completed] = await Promise.all([
    tx.cyclePattern.count({
      where: { userId, isActive: true },
    }),
    tx.cyclePatternProgress.count({
      where: {
        userId,
        cycleId,
        isCompleted: true,
        pattern: { isActive: true },
      },
    }),
  ]);
  return {
    total,
    completed,
    remaining: Math.max(total - completed, 0),
    percentage: total === 0 ? 0 : Math.round((completed / total) * 100),
    isComplete: total > 0 && completed === total,
  };
};

const createCycleProgress = async (
  tx: TransactionClient,
  userId: string,
  cycleId: string,
  patterns: { id: string; name: string }[],
) => {
  if (patterns.length === 0) return;

  await tx.cyclePatternProgress.createMany({
    data: patterns.map((pattern) => ({
      userId,
      cycleId,
      patternId: pattern.id,
      patternName: pattern.name,
    })),
  });
};

export const getCycleRevisionOverview = async (userId: string) => {
  const [patterns, currentCycle, history] = await Promise.all([
    prisma.cyclePattern.findMany({
      where: { userId },
      orderBy: [{ isActive: "desc" }, { position: "asc" }, { createdAt: "asc" }],
    }),
    prisma.revisionCycle.findFirst({
      where: { userId, currentUserId: userId },
      include: {
        progress: {
          include: {
            pattern: {
              select: { name: true, isActive: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.revisionCycle.findMany({
      where: { userId, currentUserId: null },
      include: {
        progress: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { cycleNumber: "desc" },
    }),
  ]);

  const currentProgress = new Map(
    (currentCycle?.progress ?? []).map((progress) => [
      progress.patternId,
      progress,
    ]),
  );
  const toPattern = (pattern: (typeof patterns)[number]) => {
    const progress = currentProgress.get(pattern.id);
    return {
      id: pattern.id,
      name: pattern.name,
      description: pattern.description,
      position: pattern.position,
      isActive: pattern.isActive,
      currentProgress: progress
        ? {
            isCompleted: progress.isCompleted,
            completedAt: progress.completedAt,
          }
        : null,
    };
  };
  const activePatterns = patterns.filter((pattern) => pattern.isActive);
  const stats = currentCycle
    ? await completionStats(prisma, userId, currentCycle.id)
    : null;

  return {
    patterns: activePatterns.map(toPattern),
    archivedPatterns: patterns
      .filter((pattern) => !pattern.isActive)
      .map(toPattern),
    currentCycle: currentCycle
      ? {
          id: currentCycle.id,
          cycleNumber: currentCycle.cycleNumber,
          startedAt: currentCycle.startedAt,
          completedAt: currentCycle.completedAt,
          stats,
        }
      : null,
    history: history.map((cycle) => {
      const includedProgress = cycle.progress.filter(
        (progress) => !progress.isExcluded,
      );
      const completed = includedProgress.filter(
        (progress) => progress.isCompleted,
      ).length;
      return {
        id: cycle.id,
        cycleNumber: cycle.cycleNumber,
        startedAt: cycle.startedAt,
        completedAt: cycle.completedAt,
        stats: {
          completed,
          total: includedProgress.length,
          percentage:
            includedProgress.length === 0
              ? 0
              : Math.round((completed / includedProgress.length) * 100),
        },
        progress: cycle.progress.map((progress) => ({
          patternId: progress.patternId,
          patternName: progress.patternName,
          isCompleted: progress.isCompleted,
          isExcluded: progress.isExcluded,
          completedAt: progress.completedAt,
        })),
      };
    }),
  };
};

export const createCyclePatterns = async (
  userId: string,
  inputs: { name: string; description?: string | null | undefined }[],
) => {
  if (inputs.length === 0 || inputs.length > 50) {
    throw new CycleRevisionError("Add between 1 and 50 patterns at a time.", 400);
  }
  const patterns = inputs.map((input) => {
    const name = normalizeName(input.name);
    return {
      name,
      nameKey: nameKeyFor(name),
      description: input.description?.trim() || null,
    };
  });
  const nameKeys = patterns.map((pattern) => pattern.nameKey);
  if (new Set(nameKeys).size !== nameKeys.length) {
    throw new CycleRevisionError(
      "The list contains duplicate pattern names. Remove duplicates and try again.",
      409,
    );
  }

  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const existing = await tx.cyclePattern.findMany({
      where: { userId, nameKey: { in: nameKeys } },
      select: { id: true, isActive: true },
    });
    if (existing.length > 0) {
      throw new CycleRevisionError(
        existing.some((pattern) => pattern.isActive)
          ? "A pattern with this name already exists."
          : "This pattern is archived. Restore it instead of creating a duplicate.",
        409,
      );
    }

    const lastPosition = await tx.cyclePattern.aggregate({
      where: { userId },
      _max: { position: true },
    });
    const createdPatterns = [];
    for (const [index, pattern] of patterns.entries()) {
      createdPatterns.push(
        await tx.cyclePattern.create({
          data: {
            userId,
            ...pattern,
            position: (lastPosition._max.position ?? -1) + index + 1,
          },
        }),
      );
    }

    const currentCycle = await currentCycleFor(tx, userId);
    if (currentCycle) {
      await tx.cyclePatternProgress.createMany({
        data: createdPatterns.map((pattern) => ({
          userId,
          cycleId: currentCycle.id,
          patternId: pattern.id,
          patternName: pattern.name,
        })),
      });
    }
    return createdPatterns;
  });
};

export const createCyclePattern = async (
  userId: string,
  input: { name: string; description?: string | null | undefined },
) => {
  const [pattern] = await createCyclePatterns(userId, [input]);
  if (!pattern) throw new Error("Pattern creation returned no result.");
  return pattern;
};

export const updateCyclePattern = async (
  userId: string,
  patternId: string,
  input: { name: string; description?: string | null | undefined },
) => {
  const name = normalizeName(input.name);
  const nameKey = nameKeyFor(name);
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const pattern = await tx.cyclePattern.findFirst({
      where: { id: patternId, userId, isActive: true },
    });
    if (!pattern) throw new CycleRevisionError("Pattern not found.", 404);

    const duplicate = await tx.cyclePattern.findFirst({
      where: { userId, nameKey, id: { not: patternId } },
      select: { id: true },
    });
    if (duplicate) {
      throw new CycleRevisionError("A pattern with this name already exists.", 409);
    }

    return tx.cyclePattern.update({
      where: { id: patternId },
      data: {
        name,
        nameKey,
        description: input.description?.trim() || null,
      },
    });
  });
};

export const archiveCyclePattern = async (
  userId: string,
  patternId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const pattern = await tx.cyclePattern.findFirst({
      where: { id: patternId, userId, isActive: true },
    });
    if (!pattern) throw new CycleRevisionError("Pattern not found.", 404);

    const currentCycle = await currentCycleFor(tx, userId);
    const previousStats = currentCycle
      ? await completionStats(tx, userId, currentCycle.id)
      : null;
    await tx.cyclePattern.update({
      where: { id: patternId },
      data: { isActive: false },
    });
    if (currentCycle) {
      await tx.cyclePatternProgress.updateMany({
        where: { userId, cycleId: currentCycle.id, patternId },
        data: { isExcluded: true },
      });
    }
    const stats = currentCycle
      ? await completionStats(tx, userId, currentCycle.id)
      : null;
    return {
      cycleCompleted:
        stats?.isComplete === true && previousStats?.isComplete !== true,
    };
  });

export const restoreCyclePattern = async (
  userId: string,
  patternId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const pattern = await tx.cyclePattern.findFirst({
      where: { id: patternId, userId, isActive: false },
    });
    if (!pattern) throw new CycleRevisionError("Archived pattern not found.", 404);

    await tx.cyclePattern.update({
      where: { id: patternId },
      data: { isActive: true },
    });
    const currentCycle = await currentCycleFor(tx, userId);
    if (currentCycle) {
      await tx.cyclePatternProgress.upsert({
        where: {
          cycleId_patternId: { cycleId: currentCycle.id, patternId },
        },
        create: {
          userId,
          cycleId: currentCycle.id,
          patternId,
          patternName: pattern.name,
        },
        update: {
          isCompleted: false,
          isExcluded: false,
          completedAt: null,
        },
      });
    }
  });

export const setCyclePatternCompleted = async (
  userId: string,
  patternId: string,
  isCompleted: boolean,
) =>
  prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const currentCycle = await currentCycleFor(tx, userId);
    if (!currentCycle) {
      throw new CycleRevisionError("Start a cycle before tracking progress.", 409);
    }

    const pattern = await tx.cyclePattern.findFirst({
      where: { id: patternId, userId, isActive: true },
    });
    if (!pattern) throw new CycleRevisionError("Pattern not found.", 404);

    const existingProgress = await tx.cyclePatternProgress.findUnique({
      where: {
        cycleId_patternId: { cycleId: currentCycle.id, patternId },
      },
    });
    const changed = existingProgress?.isCompleted !== isCompleted;
    if (existingProgress) {
      await tx.cyclePatternProgress.update({
        where: { id: existingProgress.id },
        data: {
          isCompleted,
          completedAt: isCompleted ? new Date() : null,
        },
      });
    } else {
      await tx.cyclePatternProgress.create({
        data: {
          userId,
          cycleId: currentCycle.id,
          patternId,
          patternName: pattern.name,
          isCompleted,
          completedAt: isCompleted ? new Date() : null,
        },
      });
    }

    const stats = await completionStats(tx, userId, currentCycle.id);
    return {
      cycleCompleted:
        changed && isCompleted && stats.isComplete,
    };
  });

export const startCycle = async (userId: string) =>
  prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const patterns = await tx.cyclePattern.findMany({
      where: { userId, isActive: true },
      select: { id: true, name: true },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    if (patterns.length === 0) {
      throw new CycleRevisionError(
        "Add at least one active pattern before starting a cycle.",
        409,
      );
    }

    const currentCycle = await currentCycleFor(tx, userId);
    if (currentCycle) {
      const stats = await completionStats(tx, userId, currentCycle.id);
      if (!stats.isComplete) {
        throw new CycleRevisionError(
          "Finish the current cycle before starting another.",
          409,
        );
      }

      await tx.revisionCycle.update({
        where: { id: currentCycle.id },
        data: {
          currentUserId: null,
          completedAt: new Date(),
        },
      });
    }

    const latestCycle = await tx.revisionCycle.aggregate({
      where: { userId },
      _max: { cycleNumber: true },
    });
    const cycle = await tx.revisionCycle.create({
      data: {
        userId,
        currentUserId: userId,
        cycleNumber: (latestCycle._max.cycleNumber ?? 0) + 1,
      },
    });
    await createCycleProgress(tx, userId, cycle.id, patterns);
    return { cycleNumber: cycle.cycleNumber };
  });
