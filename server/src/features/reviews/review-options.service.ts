import { prisma } from "../../utils/prisma.js";

export type ReviewOption = {
  id: string;
  label: string;
};

export type ReviewOptions = {
  solve: ReviewOption[];
  revision: ReviewOption[];
};

export const DEFAULT_REVIEW_OPTIONS: ReviewOptions = {
  solve: [
    { id: "instantly_solved", label: "Instantly solved" },
    { id: "solved_comfortably", label: "Solved comfortably" },
    { id: "solved_but_struggled", label: "Solved but struggled" },
    {
      id: "brute_force_optimization_help",
      label: "Brute force solved, optimization needed help",
    },
    {
      id: "brute_force_couldnt_optimize",
      label: "Brute force solved, couldn't optimize",
    },
    { id: "solved_with_hint", label: "Solved with a hint" },
    { id: "solved_with_ai", label: "Solved with AI assistance" },
    { id: "solved_with_tutorial", label: "Solved with tutorial/explanation" },
    { id: "couldnt_solve", label: "Couldn't solve" },
  ],
  revision: [
    { id: "solved_instantly", label: "Solved instantly" },
    { id: "solved_comfortably", label: "Solved comfortably" },
    { id: "solved_with_struggle", label: "Solved with some struggle" },
    { id: "needed_hint", label: "Needed a hint" },
    { id: "needed_review", label: "Needed to review the approach" },
    { id: "needed_tutorial", label: "Needed a tutorial/explanation" },
    { id: "needed_ai", label: "Needed AI assistance" },
    { id: "couldnt_solve", label: "Couldn't solve" },
    { id: "forgot_approach", label: "Forgot the approach completely" },
  ],
};

const isReviewOptionList = (
  value: unknown,
  defaults: ReviewOption[],
): value is ReviewOption[] =>
  Array.isArray(value) &&
  value.length === defaults.length &&
  value.every(
    (option, index) =>
      typeof option === "object" &&
      option !== null &&
      "id" in option &&
      "label" in option &&
      option.id === defaults[index]?.id &&
      typeof option.label === "string" &&
      option.label.trim().length > 0 &&
      option.label.trim().length <= 80,
  );

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const getReviewOptions = async (userId: string): Promise<ReviewOptions> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { solveReviewOptions: true, revisionReviewOptions: true },
  });

  return {
    solve: isReviewOptionList(
      user?.solveReviewOptions,
      DEFAULT_REVIEW_OPTIONS.solve,
    )
      ? user.solveReviewOptions
      : DEFAULT_REVIEW_OPTIONS.solve,
    revision: isReviewOptionList(
      user?.revisionReviewOptions,
      DEFAULT_REVIEW_OPTIONS.revision,
    )
      ? user.revisionReviewOptions
      : DEFAULT_REVIEW_OPTIONS.revision,
  };
};

export const saveReviewOptions = async (
  userId: string,
  options: ReviewOptions,
): Promise<ReviewOptions> => {
  await prisma.user.update({
    where: { id: userId },
    data: {
      solveReviewOptions: options.solve,
      revisionReviewOptions: options.revision,
    },
  });

  return options;
};

export const parseReviewOptions = (value: unknown): ReviewOptions | null => {
  if (
    !isRecord(value) ||
    !("solve" in value) ||
    !("revision" in value)
  ) {
    return null;
  }

  if (
    !isReviewOptionList(value.solve, DEFAULT_REVIEW_OPTIONS.solve) ||
    !isReviewOptionList(value.revision, DEFAULT_REVIEW_OPTIONS.revision)
  ) {
    return null;
  }

  return {
    solve: value.solve.map(({ id, label }) => ({ id, label: label.trim() })),
    revision: value.revision.map(({ id, label }) => ({
      id,
      label: label.trim(),
    })),
  };
};
