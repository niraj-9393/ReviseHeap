export const HIGH_PRIORITY_WEIGHT = 3;
export const LOW_PRIORITY_WEIGHT = 1;

export type QueueCycle = {
  highPrioritySelectionsRemain: number;
  lowPrioritySelectionsRemain: number;
};

export type QueueChoice = QueueCycle & {
  queue: "high" | "low" | null;
};

export const choosePriorityQueue = (
  hasHighPriorityQuestion: boolean,
  hasLowPriorityQuestion: boolean,
  cycle: QueueCycle,
): QueueChoice => {
  if (!hasHighPriorityQuestion && !hasLowPriorityQuestion) {
    return { ...cycle, queue: null };
  }

  if (hasHighPriorityQuestion && hasLowPriorityQuestion) {
    if (cycle.highPrioritySelectionsRemain > 0) {
      const highPrioritySelectionsRemain =
        cycle.highPrioritySelectionsRemain - 1;
      return {
        queue: "high",
        highPrioritySelectionsRemain,
        lowPrioritySelectionsRemain:
          highPrioritySelectionsRemain === 0
            ? LOW_PRIORITY_WEIGHT
            : cycle.lowPrioritySelectionsRemain,
      };
    }

    const lowPrioritySelectionsRemain =
      cycle.lowPrioritySelectionsRemain > 0
        ? cycle.lowPrioritySelectionsRemain - 1
        : LOW_PRIORITY_WEIGHT - 1;

    return {
      queue: "low",
      highPrioritySelectionsRemain:
        lowPrioritySelectionsRemain === 0
          ? HIGH_PRIORITY_WEIGHT
          : cycle.highPrioritySelectionsRemain,
      lowPrioritySelectionsRemain,
    };
  }

  if (hasHighPriorityQuestion) {
    return {
      queue: "high",
      highPrioritySelectionsRemain: HIGH_PRIORITY_WEIGHT,
      lowPrioritySelectionsRemain: 0,
    };
  }

  return {
    queue: "low",
    highPrioritySelectionsRemain: HIGH_PRIORITY_WEIGHT,
    lowPrioritySelectionsRemain: 0,
  };
};

export type QueueItem = {
  priorityScore: number;
  lastQueuedAt: Date;
  queueSequence: number;
  createdAt: Date;
  id: string;
};

export const compareQueueItems = (
  direction: "high" | "low",
  first: QueueItem,
  second: QueueItem,
) =>
  (direction === "high"
    ? second.priorityScore - first.priorityScore
    : first.priorityScore - second.priorityScore) ||
  first.lastQueuedAt.getTime() - second.lastQueuedAt.getTime() ||
  first.queueSequence - second.queueSequence ||
  first.createdAt.getTime() - second.createdAt.getTime() ||
  first.id.localeCompare(second.id);
