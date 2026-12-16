import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateInitialPriority,
  calculateRevisionPriority,
} from "./rpsCalculate.js";

test("initial priority maps every solving experience to its configured score", () => {
  const cases = [
    ["instantly_solved", 5],
    ["solved_comfortably", 10],
    ["solved_but_struggled", 15],
    ["brute_force_optimization_help", 20],
    ["brute_force_couldnt_optimize", 25],
    ["solved_with_hint", 30],
    ["solved_with_ai", 35],
    ["solved_with_tutorial", 40],
    ["couldnt_solve", 45],
  ] as const;

  for (const [experience, expectedScore] of cases) {
    assert.equal(
      calculateInitialPriority(experience, "medium")?.priorityScore,
      expectedScore + 15,
    );
  }
});

test("initial priority maps all difficulty values and caps at 70", () => {
  assert.equal(calculateInitialPriority("solved_comfortably", "easy")?.priorityScore, 15);
  assert.equal(calculateInitialPriority("solved_comfortably", "medium")?.priorityScore, 25);
  assert.equal(calculateInitialPriority("solved_comfortably", "hard")?.priorityScore, 35);
  assert.equal(calculateInitialPriority("couldnt_solve", "hard")?.priorityScore, 70);
  assert.equal(calculateInitialPriority("unknown", "hard"), null);
});

test("revision priority maps every review experience and management point", () => {
  const cases = [
    ["solved_instantly", 5, 0],
    ["solved_comfortably", 10, 0],
    ["solved_with_struggle", 15, 0],
    ["needed_hint", 20, 0],
    ["needed_review", 25, 3],
    ["needed_tutorial", 30, 4],
    ["needed_ai", 35, 4],
    ["couldnt_solve", 40, 5],
    ["forgot_approach", 45, 5],
  ] as const;

  for (const [experience, score, managementPoint] of cases) {
    const result = calculateRevisionPriority(experience, 1);
    assert.equal(result?.reviewScore, score);
    assert.equal(result?.reviewManagementPoint, managementPoint);
    assert.equal(result?.revisionCount, 1);
  }
});

test("revision score boundaries use updated revision count and cap at 70", () => {
  assert.equal(calculateRevisionPriority("needed_hint", 3)?.priorityScore, 20);
  assert.equal(calculateRevisionPriority("needed_review", 2)?.priorityScore, 31);
  assert.equal(calculateRevisionPriority("couldnt_solve", 6)?.priorityScore, 70);
  assert.equal(calculateRevisionPriority("forgot_approach", 5)?.priorityScore, 70);
  assert.equal(calculateRevisionPriority("forgot_approach", 0), null);
});
