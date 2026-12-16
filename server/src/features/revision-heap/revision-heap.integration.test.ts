import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("revision claims are exclusive, expired locks recover, and submit is one-shot", async (context) => {
  if (process.env.RUN_REVISION_HEAP_DB_TESTS !== "1") {
    context.skip("Set RUN_REVISION_HEAP_DB_TESTS=1 to run against PostgreSQL");
    return;
  }

  await import("dotenv/config");
  const [
    { prisma },
    {
      selectNextQuestion,
      submitRevisionSession,
      updateQuestionPriorityFlags,
    },
  ] = await Promise.all([
    import("../../utils/prisma.js"),
    import("./revision-heap.service.js"),
  ]);

  const testId = randomUUID();
  const userId = `revision-heap-test-${testId}`;
  await prisma.user.create({
    data: {
      id: userId,
      name: "Revision Heap integration test",
      email: `revision-heap-${testId}@example.invalid`,
    },
  });

  try {
    const questions = await Promise.all(
      [70, 20].map((priorityScore, index) =>
        prisma.question.create({
          data: {
            name: `Revision Heap test question ${index}`,
            url: `https://example.invalid/${testId}/${index}`,
            platform: "test",
            priorityScore,
            userId,
          },
        }),
      ),
    );
    const [highQuestion, lowQuestion] = questions;
    assert.ok(highQuestion && lowQuestion);
    const promoted = await updateQuestionPriorityFlags(
      userId,
      lowQuestion.id,
      { topPriority: true },
    );
    assert.equal(promoted.status, "updated");

    const firstSelections = await Promise.all([
      selectNextQuestion(userId),
      selectNextQuestion(userId),
    ]);
    const successfulSelection = firstSelections.find(
      (selection) => selection && !("conflict" in selection),
    );
    const conflictingSelection = firstSelections.find(
      (selection) => selection && "conflict" in selection,
    );

    assert.ok(successfulSelection && !("conflict" in successfulSelection));
    assert.ok(conflictingSelection && "conflict" in conflictingSelection);
    assert.equal(
      firstSelections.filter(
        (selection) => selection && !("conflict" in selection),
      ).length,
      1,
    );
    assert.equal(successfulSelection.question.id, lowQuestion.id);
    assert.equal(successfulSelection.category, "top");

    const claimedQuestion = successfulSelection.question;
    const oldSessionId = successfulSelection.revisionSessionId;
    await prisma.question.update({
      where: { id: claimedQuestion.id },
      data: { revisionLockExpiresAt: new Date(Date.now() - 1_000) },
    });

    const recoveredSelection = await selectNextQuestion(userId);
    assert.ok(recoveredSelection && !("conflict" in recoveredSelection));
    assert.notEqual(recoveredSelection.revisionSessionId, oldSessionId);

    const submitResults = await Promise.all([
      submitRevisionSession(
        userId,
        recoveredSelection.revisionSessionId,
        "needed_hint",
        false,
        "Needed a custom extension hint",
      ),
      submitRevisionSession(
        userId,
        recoveredSelection.revisionSessionId,
        "needed_hint",
        false,
        "Needed a custom extension hint",
      ),
    ]);
    assert.equal(submitResults.filter(Boolean).length, 1);
    assert.equal(
      await prisma.revision.count({
        where: { questionId: recoveredSelection.question.id },
      }),
      1,
    );
    assert.equal(
      (
        await prisma.revision.findFirstOrThrow({
          where: { questionId: recoveredSelection.question.id },
          select: { revisionRemark: true },
        })
      ).revisionRemark,
      "Needed a custom extension hint",
    );

    assert.equal(
      (
        await updateQuestionPriorityFlags(userId, lowQuestion.id, {
          topPriority: false,
        })
      ).status,
      "updated",
    );
    assert.equal(
      (
        await updateQuestionPriorityFlags(userId, lowQuestion.id, {
          noMoreRevision: true,
        })
      ).status,
      "updated",
    );
    assert.equal(
      (
        await updateQuestionPriorityFlags(userId, lowQuestion.id, {
          noMoreRevision: false,
        })
      ).status,
      "reactivation_required",
    );

    const nextAfterArchive = await selectNextQuestion(userId);
    assert.ok(nextAfterArchive && !("conflict" in nextAfterArchive));
    assert.equal(nextAfterArchive.question.id, highQuestion.id);
    assert.equal(
      (
        await prisma.question.findUniqueOrThrow({
          where: { id: lowQuestion.id },
          select: { priorityScore: true, noMoreRevision: true },
        })
      ).priorityScore,
      20,
    );
  } finally {
    await prisma.user.delete({ where: { id: userId } });
    await prisma.$disconnect();
  }
});
