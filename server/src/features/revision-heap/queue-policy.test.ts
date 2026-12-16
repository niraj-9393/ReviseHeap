import assert from "node:assert/strict";
import test from "node:test";
import {
  choosePriorityQueue,
  compareQueueItems,
  HIGH_PRIORITY_WEIGHT,
  LOW_PRIORITY_WEIGHT,
  type QueueCycle,
  type QueueItem,
} from "./queue-policy.js";

const item = (
  id: string,
  priorityScore: number,
  lastQueuedAt: string,
  queueSequence: number,
): QueueItem => ({
  id,
  priorityScore,
  lastQueuedAt: new Date(lastQueuedAt),
  queueSequence,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
});

test("queue ordering uses score, waiting time, then FIFO sequence", () => {
  const questions = [
    item("new-equal", 40, "2026-01-02T00:00:00.000Z", 5),
    item("older-equal", 40, "2026-01-01T00:00:00.000Z", 4),
    item("same-time-later", 40, "2026-01-01T00:00:00.000Z", 8),
    item("low", 10, "2026-01-01T00:00:00.000Z", 1),
    item("high", 70, "2026-01-01T00:00:00.000Z", 2),
  ];

  assert.deepEqual(
    [...questions].sort((a, b) => compareQueueItems("high", a, b)).map(({ id }) => id),
    ["high", "older-equal", "same-time-later", "new-equal", "low"],
  );
  assert.deepEqual(
    [...questions].sort((a, b) => compareQueueItems("low", a, b)).map(({ id }) => id),
    ["low", "older-equal", "same-time-later", "new-equal", "high"],
  );
});

test("weighted selection follows the configured high-to-low cycle", () => {
  let state: QueueCycle = {
    highPrioritySelectionsRemain: HIGH_PRIORITY_WEIGHT,
    lowPrioritySelectionsRemain: 0,
  };
  const selected: string[] = [];

  for (let index = 0; index < 8; index += 1) {
    const choice = choosePriorityQueue(true, true, state);
    selected.push(choice.queue ?? "none");
    state = choice;
  }

  assert.deepEqual(selected, ["high", "high", "high", "low", "high", "high", "high", "low"]);
});

test("an empty ordering falls back to the available ordering", () => {
  const cycle = { highPrioritySelectionsRemain: 0, lowPrioritySelectionsRemain: 1 };
  assert.deepEqual(choosePriorityQueue(true, false, cycle), {
    queue: "high",
    highPrioritySelectionsRemain: HIGH_PRIORITY_WEIGHT,
    lowPrioritySelectionsRemain: 0,
  });
  assert.deepEqual(choosePriorityQueue(false, true, cycle), {
    queue: "low",
    highPrioritySelectionsRemain: HIGH_PRIORITY_WEIGHT,
    lowPrioritySelectionsRemain: 0,
  });
  assert.equal(choosePriorityQueue(false, false, cycle).queue, null);
});
