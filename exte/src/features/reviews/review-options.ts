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
