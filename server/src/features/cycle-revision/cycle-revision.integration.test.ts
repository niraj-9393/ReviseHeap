import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("cycle patterns preserve ownership, progress, and explicit cycle history", async (context) => {
  if (process.env.RUN_CYCLE_REVISION_DB_TESTS !== "1") {
    context.skip("Set RUN_CYCLE_REVISION_DB_TESTS=1 to run against PostgreSQL");
    return;
  }

  await import("dotenv/config");
  const [{ prisma }, service] = await Promise.all([
    import("../../utils/prisma.js"),
    import("./cycle-revision.service.js"),
  ]);
  const testId = randomUUID();
  const userId = `cycle-pattern-test-${testId}`;
  const otherUserId = `cycle-pattern-owner-test-${testId}`;
  await prisma.user.createMany({
    data: [
      {
        id: userId,
        name: "Cycle pattern integration test",
        email: `cycle-pattern-${testId}@example.invalid`,
      },
      {
        id: otherUserId,
        name: "Cycle pattern owner test",
        email: `cycle-pattern-owner-${testId}@example.invalid`,
      },
    ],
  });

  try {
    const firstPattern = await service.createCyclePattern(userId, {
      name: "Sliding Window",
      description: "Track a moving range",
    });
    const secondPattern = await service.createCyclePattern(userId, {
      name: "Two Pointers",
    });

    await assert.rejects(
      service.createCyclePattern(userId, { name: "  SLIDING WINDOW " }),
      (error: unknown) =>
        error instanceof service.CycleRevisionError &&
        error.statusCode === 409,
    );

    await service.startCycle(userId);
    const otherPattern = await service.createCyclePattern(otherUserId, {
      name: "Sliding Window",
    });
    await service.startCycle(otherUserId);
    await assert.rejects(
      service.setCyclePatternCompleted(otherUserId, firstPattern.id, true),
      (error: unknown) =>
        error instanceof service.CycleRevisionError &&
        error.statusCode === 404,
    );
    assert.equal(
      (await service.getCycleRevisionOverview(otherUserId)).patterns[0]?.id,
      otherPattern.id,
    );

    assert.equal(
      (await service.setCyclePatternCompleted(userId, firstPattern.id, true))
        .cycleCompleted,
      false,
    );
    assert.equal(
      (await service.setCyclePatternCompleted(userId, secondPattern.id, true))
        .cycleCompleted,
      true,
    );
    assert.equal(
      (await service.setCyclePatternCompleted(userId, secondPattern.id, true))
        .cycleCompleted,
      false,
    );

    const addedAfterCompletion = await service.createCyclePattern(userId, {
      name: "Hashing",
    });
    assert.equal(
      (await service.getCycleRevisionOverview(userId)).currentCycle?.stats
        ?.isComplete,
      false,
    );
    await assert.rejects(
      service.startCycle(userId),
      (error: unknown) =>
        error instanceof service.CycleRevisionError &&
        error.statusCode === 409,
    );

    assert.equal(
      (await service.archiveCyclePattern(userId, addedAfterCompletion.id))
        .cycleCompleted,
      true,
    );
    await service.updateCyclePattern(userId, firstPattern.id, {
      name: "Sliding Window Technique",
      description: "Keep the same historical record",
    });
    await service.startCycle(userId);

    const secondCycle = await service.getCycleRevisionOverview(userId);
    assert.ok(secondCycle.currentCycle?.stats);
    assert.equal(secondCycle.currentCycle?.cycleNumber, 2);
    assert.equal(secondCycle.currentCycle?.stats.total, 2);
    assert.equal(secondCycle.currentCycle?.stats.completed, 0);
    assert.equal(secondCycle.history[0]?.cycleNumber, 1);
    assert.equal(secondCycle.history[0]?.stats.total, 2);
    assert.equal(secondCycle.history[0]?.stats.completed, 2);
    assert.equal(
      secondCycle.history[0]?.progress.find(
        (progress) => progress.patternId === firstPattern.id,
      )?.patternName,
      "Sliding Window",
    );
    assert.equal(
      secondCycle.history[0]?.progress.find(
        (progress) => progress.patternId === addedAfterCompletion.id,
      )?.isExcluded,
      true,
    );

    await service.setCyclePatternCompleted(userId, firstPattern.id, true);
    assert.equal(
      (await service.archiveCyclePattern(userId, firstPattern.id)).cycleCompleted,
      false,
    );
    assert.equal(
      (await service.setCyclePatternCompleted(userId, secondPattern.id, true))
        .cycleCompleted,
      true,
    );

    const starts = await Promise.allSettled([
      service.startCycle(userId),
      service.startCycle(userId),
    ]);
    assert.equal(
      starts.filter((result) => result.status === "fulfilled").length,
      1,
    );
    assert.equal(
      starts.filter(
        (result) =>
          result.status === "rejected" &&
          result.reason instanceof service.CycleRevisionError &&
          result.reason.statusCode === 409,
      ).length,
      1,
    );

    const thirdCycle = await service.getCycleRevisionOverview(userId);
    assert.ok(thirdCycle.currentCycle?.stats);
    assert.equal(thirdCycle.currentCycle?.cycleNumber, 3);
    assert.equal(thirdCycle.currentCycle?.stats.total, 1);
    assert.equal(thirdCycle.history[0]?.cycleNumber, 2);
    assert.equal(thirdCycle.history[0]?.stats.total, 1);
    assert.equal(
      thirdCycle.history[0]?.progress.find(
        (progress) => progress.patternId === firstPattern.id,
      )?.isExcluded,
      true,
    );

    await service.restoreCyclePattern(userId, firstPattern.id);
    const restoredOverview = await service.getCycleRevisionOverview(userId);
    assert.ok(restoredOverview.currentCycle?.stats);
    assert.equal(restoredOverview.currentCycle?.stats.total, 2);
    assert.equal(restoredOverview.currentCycle?.stats.remaining, 2);
    assert.equal(
      restoredOverview.patterns.find((pattern) => pattern.id === firstPattern.id)
        ?.currentProgress?.isCompleted,
      false,
    );

    const batch = await service.createCyclePatterns(userId, [
      { name: "Batch Alpha", description: "Added together" },
      { name: "Batch Beta", description: "Added together" },
    ]);
    assert.equal(batch.length, 2);
    const afterBatch = await service.getCycleRevisionOverview(userId);
    assert.equal(afterBatch.currentCycle?.stats?.total, 4);
    assert.equal(afterBatch.currentCycle?.stats?.remaining, 4);

    const patternCount = await prisma.cyclePattern.count({ where: { userId } });
    await assert.rejects(
      service.createCyclePatterns(userId, [
        { name: "Batch Gamma" },
        { name: " batch alpha " },
      ]),
      (error: unknown) =>
        error instanceof service.CycleRevisionError &&
        error.statusCode === 409,
    );
    await assert.rejects(
      service.createCyclePatterns(userId, [
        { name: "Same Name" },
        { name: "same name" },
      ]),
      (error: unknown) =>
        error instanceof service.CycleRevisionError &&
        error.statusCode === 409,
    );
    assert.equal(
      await prisma.cyclePattern.count({ where: { userId } }),
      patternCount,
    );
  } finally {
    await prisma.user.deleteMany({
      where: { id: { in: [userId, otherUserId] } },
    });
    await prisma.$disconnect();
  }
});
