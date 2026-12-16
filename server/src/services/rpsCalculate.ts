export const MAX_PRIORITY_SCORE = 70;

const solveReviewScores = {
  instantly_solved: 5,
  solved_comfortably: 10,
  solved_but_struggled: 15,
  brute_force_optimization_help: 20,
  brute_force_couldnt_optimize: 25,
  solved_with_hint: 30,
  solved_with_ai: 35,
  solved_with_tutorial: 40,
  couldnt_solve: 45,
} as const;

const userDifficultyScores = {
  easy: 5,
  medium: 15,
  hard: 25,
} as const;

const revisionReviewScores = {
  solved_instantly: 5,
  solved_comfortably: 10,
  solved_with_struggle: 15,
  needed_hint: 20,
  needed_review: 25,
  needed_tutorial: 30,
  needed_ai: 35,
  couldnt_solve: 40,
  forgot_approach: 45,
} as const;

const revisionManagementPoints: Record<number, number> = {
  5: 0,
  10: 0,
  15: 0,
  20: 0,
  25: 3,
  30: 4,
  35: 4,
  40: 5,
  45: 5,
};

const solveReviewLabels: Record<string, keyof typeof solveReviewScores> = {
  "instantly solved": "instantly_solved",
  "solved comfortably": "solved_comfortably",
  "solved but struggled": "solved_but_struggled",
  "brute force solved, optimization needed help": "brute_force_optimization_help",
  "brute force solved, couldn't optimize": "brute_force_couldnt_optimize",
  "solved with a hint": "solved_with_hint",
  "solved with ai assistance": "solved_with_ai",
  "solved with tutorial/explanation": "solved_with_tutorial",
  "couldn't solve": "couldnt_solve",
};

const revisionReviewLabels: Record<
  string,
  keyof typeof revisionReviewScores
> = {
  "solved instantly": "solved_instantly",
  "solved comfortably": "solved_comfortably",
  "solved with some struggle": "solved_with_struggle",
  "needed a hint": "needed_hint",
  "needed to review the approach": "needed_review",
  "needed a tutorial/explanation": "needed_tutorial",
  "needed ai assistance": "needed_ai",
  "couldn't solve": "couldnt_solve",
  "forgot the approach completely": "forgot_approach",
};

const revisionExperienceLabels: Record<
  keyof typeof revisionReviewScores,
  string
> = {
  solved_instantly: "Solved instantly",
  solved_comfortably: "Solved comfortably",
  solved_with_struggle: "Solved with some struggle",
  needed_hint: "Needed a hint",
  needed_review: "Needed to review the approach",
  needed_tutorial: "Needed a tutorial/explanation",
  needed_ai: "Needed AI assistance",
  couldnt_solve: "Couldn't solve",
  forgot_approach: "Forgot the approach completely",
};

const normalize = (value: string) => value.trim().toLowerCase();

export const resolveSolveExperience = (
  value: string | null | undefined,
): keyof typeof solveReviewScores | null => {
  if (!value) return null;
  const normalized = normalize(value);
  if (normalized in solveReviewScores) {
    return normalized as keyof typeof solveReviewScores;
  }
  return solveReviewLabels[normalized] ?? null;
};

export const resolveRevisionExperience = (
  value: string | null | undefined,
): keyof typeof revisionReviewScores | null => {
  if (!value) return null;
  const normalized = normalize(value);
  if (normalized in revisionReviewScores) {
    return normalized as keyof typeof revisionReviewScores;
  }
  return revisionReviewLabels[normalized] ?? null;
};

export type InitialPriority = {
  solveExperience: keyof typeof solveReviewScores;
  reviewScore: number;
  userDifficultyScore: number;
  priorityScore: number;
};

export const calculateInitialPriority = (
  solveExperience: string | null | undefined,
  difficulty: string | null | undefined,
): InitialPriority | null => {
  const resolvedExperience = resolveSolveExperience(solveExperience);
  const difficultyKey = difficulty ? normalize(difficulty) : "";

  if (
    !resolvedExperience ||
    !Object.hasOwn(userDifficultyScores, difficultyKey)
  ) {
    return null;
  }

  const difficultyScore =
    userDifficultyScores[
      difficultyKey as keyof typeof userDifficultyScores
    ];
  const reviewScore = solveReviewScores[resolvedExperience];
  return {
    solveExperience: resolvedExperience,
    reviewScore,
    userDifficultyScore: difficultyScore,
    priorityScore: Math.min(reviewScore + difficultyScore, MAX_PRIORITY_SCORE),
  };
};

export type RevisionPriority = {
  revisionExperience: keyof typeof revisionReviewScores;
  reviewScore: number;
  revisionCount: number;
  reviewManagementPoint: number;
  priorityScore: number;
};

export const calculateRevisionPriority = (
  revisionExperience: string | null | undefined,
  updatedRevisionCount: number,
): RevisionPriority | null => {
  const resolvedExperience = resolveRevisionExperience(revisionExperience);
  if (
    !resolvedExperience ||
    !Number.isInteger(updatedRevisionCount) ||
    updatedRevisionCount < 1
  ) {
    return null;
  }

  const reviewScore = revisionReviewScores[resolvedExperience];
  const reviewManagementPoint = revisionManagementPoints[reviewScore];
  if (reviewManagementPoint === undefined) return null;
  const priorityScore = Math.min(
    reviewScore +
      (reviewScore >= 25 ? updatedRevisionCount * reviewManagementPoint : 0),
    MAX_PRIORITY_SCORE,
  );

  return {
    revisionExperience: resolvedExperience,
    reviewScore,
    revisionCount: updatedRevisionCount,
    reviewManagementPoint,
    priorityScore,
  };
};

export const getSolveExperienceIds = () => Object.keys(solveReviewScores);
export const getRevisionExperienceIds = () => Object.keys(revisionReviewScores);
export const getRevisionExperienceLabel = (value: string) => {
  const resolvedExperience = resolveRevisionExperience(value);
  return resolvedExperience ? revisionExperienceLabels[resolvedExperience] : null;
};

export const calcuateRpsScore = (problem: {
  solvedExperience?: string | null;
  solvedRemark?: string | null;
  userDifficulty?: string | null;
}) =>
  calculateInitialPriority(
    problem.solvedExperience ?? problem.solvedRemark,
    problem.userDifficulty,
  )?.priorityScore ?? null;
