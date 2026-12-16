import axios from "axios";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Check,
  Clock3,
  ExternalLink,
  Flame,
  Layers3,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/landing/Navbar";
import { backendUrl } from "../../lib/constants";
import "./RevisionHeap.css";

type Revision = {
  id: string;
  revisionCount: number;
  revisionRemark: string | null;
  reviewScore: number | null;
  reviewManagementPoint: number | null;
  resultingPriorityScore: number | null;
  revisitedAt: string;
};

type Question = {
  id: string;
  name: string;
  url: string;
  platform: string;
  difficulty: string | null;
  userDifficulty: string | null;
  priorityScore: number;
  revisionCount: number;
  topPriority: boolean;
  noMoreRevision: boolean;
  lastQueuedAt: string;
  lastRevisedAt: string | null;
  createdAt: string;
  revisionSessionId: string | null;
  revisionStartedAt: string | null;
  revisionLockExpiresAt: string | null;
  revisions: Revision[];
  tags: { tag: { name: string } }[];
};

type Selection = {
  question: Question;
  revisionSessionId: string;
  revisionLockExpiresAt: string;
  category: "top" | "high" | "low" | "active";
  resumed: boolean;
};

type QueueSummary = {
  highPriority: Question[];
  lowPriority: Question[];
  topPriority: Question[];
  noMoreRevision: Question[];
  activeSession: Question | null;
  stats: {
    eligible: number;
    ordinary: number;
    topPriority: number;
    noMoreRevision: number;
  };
  selection: {
    highPriorityWeight: number;
    lowPriorityWeight: number;
    highPrioritySelectionsRemain: number;
  };
};

type Submission = {
  question: Question;
  revision: Revision | null;
  calculation: {
    reviewScore: number;
    revisionCount: number;
    reviewManagementPoint: number;
    priorityScore: number;
  } | null;
};

const API_URL = `${backendUrl}/api/revision-heap`;

const REVISION_OUTCOMES = [
  { id: "solved_instantly", label: "Solved instantly", detail: "No hesitation" },
  { id: "solved_comfortably", label: "Solved comfortably", detail: "Remembered the approach" },
  { id: "solved_with_struggle", label: "Solved with some struggle", detail: "A few bumps along the way" },
  { id: "needed_hint", label: "Needed a hint", detail: "Small nudge to get unstuck" },
  { id: "needed_review", label: "Needed to review the approach", detail: "Had to revisit the idea" },
  { id: "needed_tutorial", label: "Needed a tutorial", detail: "Followed an explanation" },
  { id: "needed_ai", label: "Needed AI assistance", detail: "Used AI to work through it" },
  { id: "couldnt_solve", label: "Couldn't solve", detail: "Could not reach a solution" },
  { id: "forgot_approach", label: "Forgot the approach completely", detail: "Starting fresh next time" },
];

const formatDate = (value: string | null) => {
  if (!value) return "Not revised yet";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
};

const errorMessage = (error: unknown, fallback: string) =>
  axios.isAxiosError(error)
    ? (error.response?.data?.message ?? fallback)
    : fallback;

const RevisionHeap = () => {
  const [queue, setQueue] = useState<QueueSummary | null>(null);
  const [activeSelection, setActiveSelection] = useState<Selection | null>(null);
  const [selectedOutcome, setSelectedOutcome] = useState("");
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyQuestionId, setBusyQuestionId] = useState("");
  const [error, setError] = useState("");
  const [queueNotice, setQueueNotice] = useState("");
  const activeSessionRef = useRef<string | null>(null);

  const loadQueue = useCallback(async () => {
    setError("");
    try {
      const response = await axios.get(`${API_URL}/summary`, {
        withCredentials: true,
      });
      const data: QueueSummary = response.data.data;
      setQueue(data);
      const activeQuestion = data.activeSession;
      if (activeQuestion?.revisionSessionId) {
        const activeSessionId = activeQuestion.revisionSessionId;
        activeSessionRef.current = activeSessionId;
        setActiveSelection((current) =>
          current?.revisionSessionId === activeSessionId
            ? { ...current, question: activeQuestion }
            : {
                question: activeQuestion,
                revisionSessionId: activeSessionId,
                revisionLockExpiresAt:
                  activeQuestion.revisionLockExpiresAt ?? "",
                category: activeQuestion.topPriority ? "top" : "active",
                resumed: true,
              },
        );
      } else {
        if (activeSessionRef.current) {
          setQueueNotice(
            "Your review was completed elsewhere. The revision heap is up to date.",
          );
          activeSessionRef.current = null;
        }
        setActiveSelection(null);
      }
    } catch (loadError) {
      setError(errorMessage(loadError, "Could not load your revision queue."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadQueue);
  }, [loadQueue]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadQueue();
    };
    const intervalId = window.setInterval(refreshWhenVisible, 12_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadQueue]);

  const selectNext = async () => {
    if (isSelecting) return;
    setIsSelecting(true);
    setSubmission(null);
    setError("");
    try {
      const response = await axios.post(
        `${API_URL}/next`,
        {},
        { withCredentials: true },
      );
      const selection = response.data.data as Selection;
      activeSessionRef.current = selection.revisionSessionId;
      setQueueNotice("");
      setActiveSelection(selection);
      setSelectedOutcome("");
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      await loadQueue();
    } catch (selectError) {
      setError(errorMessage(selectError, "Could not select the next question."));
    } finally {
      setIsSelecting(false);
    }
  };

  const submitOutcome = async (noMoreRevision = false) => {
    if (
      !activeSelection ||
      isSubmitting ||
      (!noMoreRevision && !selectedOutcome)
    ) {
      return;
    }
    if (
      noMoreRevision &&
      !window.confirm(
        "Remove this question from future revision sessions? Its revision history will be kept.",
      )
    ) {
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      const response = await axios.post(
        `${API_URL}/submit`,
        {
          revisionSessionId: activeSelection.revisionSessionId,
          ...(noMoreRevision
            ? { noMoreRevision: true }
            : { revisionExperience: selectedOutcome }),
        },
        { withCredentials: true },
      );
      setSubmission(response.data.data as Submission);
      activeSessionRef.current = null;
      setActiveSelection(null);
      setSelectedOutcome("");
      setQueueNotice("");
      await loadQueue();
    } catch (submitError) {
      const message = errorMessage(
        submitError,
        "Could not save your revision. The session may have expired.",
      );
      if (axios.isAxiosError(submitError) && submitError.response?.status === 409) {
        await loadQueue();
      }
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const updatePriority = async (
    question: Question,
    change: { topPriority?: boolean; noMoreRevision?: boolean },
  ) => {
    if (busyQuestionId) return;
    if (
      change.noMoreRevision &&
      !window.confirm(
        `Move “${question.name}” out of the revision cycle? Its history will remain in your library.`,
      )
    ) {
      return;
    }

    setBusyQuestionId(question.id);
    setError("");
    try {
      await axios.patch(
        `${API_URL}/questions/${question.id}/priority`,
        change,
        { withCredentials: true },
      );
      await loadQueue();
    } catch (updateError) {
      setError(errorMessage(updateError, "Could not update this question."));
    } finally {
      setBusyQuestionId("");
    }
  };

  const releaseSession = async () => {
    if (!activeSelection || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await axios.post(
        `${API_URL}/release`,
        { revisionSessionId: activeSelection.revisionSessionId },
        { withCredentials: true },
      );
      activeSessionRef.current = null;
      setActiveSelection(null);
      await loadQueue();
    } catch (releaseError) {
      setError(errorMessage(releaseError, "Could not release this session."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderQuestion = (
    question: Question,
    index: number,
    mode: "high" | "low" | "top" | "archived",
  ) => (
    <article
      className={`heap-question-card ${mode === "top" ? "is-top" : ""} ${mode === "archived" ? "is-archived" : ""}`}
      key={question.id}
      style={{ animationDelay: `${Math.min(index, 6) * 55}ms` }}
    >
      <div className="heap-card-score" aria-label={`Priority score ${question.priorityScore}`}>
        <span>{question.priorityScore}</span>
        <small>RPS</small>
      </div>
      <div className="heap-card-main">
        <div className="heap-card-title-row">
          <a href={question.url} target="_blank" rel="noreferrer">
            {question.name}
            <ExternalLink size={13} />
          </a>
          {mode === "top" && <span className="heap-mini-badge top-badge"><Star size={11} /> Top</span>}
          {mode === "archived" && <span className="heap-mini-badge archived-badge"><ShieldCheck size={11} /> Paused</span>}
        </div>
        <div className="heap-card-meta">
          <span>{question.platform}</span>
          <span>{question.userDifficulty || question.difficulty || "Difficulty not set"}</span>
          <span>{question.revisionCount} {question.revisionCount === 1 ? "revision" : "revisions"}</span>
        </div>
        <div className="heap-card-wait">
          <Clock3 size={12} />
          {question.lastRevisedAt
            ? `Last revised ${formatDate(question.lastRevisedAt)}`
            : `Waiting since ${formatDate(question.lastQueuedAt)}`}
        </div>
      </div>
      <div className="heap-card-actions">
        {mode !== "archived" && (
          <>
            <button
              type="button"
              className={`heap-icon-action ${question.topPriority ? "active" : ""}`}
              aria-label={question.topPriority ? "Remove top priority" : "Mark top priority"}
              title={question.topPriority ? "Remove top priority" : "Move to top priority"}
              disabled={Boolean(busyQuestionId)}
              onClick={() =>
                void updatePriority(question, { topPriority: !question.topPriority })
              }
            >
              <Star size={15} />
            </button>
            <button
              type="button"
              className="heap-icon-action archive-action"
              aria-label="Mark no more revision"
              title="No more revision"
              disabled={Boolean(busyQuestionId)}
              onClick={() => void updatePriority(question, { noMoreRevision: true })}
            >
              <X size={15} />
            </button>
          </>
        )}
        {mode === "archived" && (
          <span className="heap-locked-note">Reactivate with the extension</span>
        )}
      </div>
    </article>
  );

  const renderQueue = (
    title: string,
    subtitle: string,
    icon: ReactNode,
    questions: Question[],
    mode: "high" | "low",
  ) => (
    <section className={`heap-queue-panel ${mode}-queue`} key={mode}>
      <div className="heap-panel-heading">
        <div className={`heap-panel-icon ${mode}`}>{icon}</div>
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <span className="heap-panel-count">{questions.length}</span>
      </div>
      {questions.length ? (
        <div className="heap-question-list">
          {questions.slice(0, 7).map((question, index) =>
            renderQuestion(question, index, mode),
          )}
          {questions.length > 7 && (
            <p className="heap-more-note">+ {questions.length - 7} more in this ordering</p>
          )}
        </div>
      ) : (
        <div className="heap-queue-empty">
          <Layers3 size={19} />
          <span>No questions in this ordering yet.</span>
        </div>
      )}
    </section>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <Navbar />
      <main className="revision-heap-page mx-auto max-w-7xl px-5 pb-20 sm:px-8">
        <Link className="heap-back-link" to="/dashboard">
          <ArrowLeft size={15} /> Dashboard
        </Link>

        <section className="heap-hero">
          <div className="heap-hero-glow" aria-hidden="true" />
          <div className="heap-hero-content">
            <div className="heap-kicker"><span className="heap-pulse" /> YOUR PERSONAL REVISION ENGINE</div>
            <h1>Make every review <span>count.</span></h1>
            <p>
              A calmer way to remember what matters. The heap brings tough
              problems forward, without letting easier wins fall behind.
            </p>
            <button
              className="heap-primary-button"
              type="button"
              disabled={isLoading || isSelecting || Boolean(activeSelection) || !queue?.stats.eligible}
              onClick={() => void selectNext()}
            >
              {isSelecting ? (
                <><LoaderCircle className="heap-spin" size={17} /> Finding your next review...</>
              ) : (
                <><Sparkles size={17} /> Find my next question <ArrowUpRight size={16} /></>
              )}
            </button>
            {activeSelection && (
              <span className="heap-session-hint">
                Finish or release your active review before picking another.
              </span>
            )}
          </div>
          <div className="heap-orbit-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit orbit-three" />
            <div className="orbit-core"><Layers3 size={29} /></div>
            <span className="orbit-node node-a"><Flame size={15} /></span>
            <span className="orbit-node node-b"><Bookmark size={14} /></span>
            <span className="orbit-node node-c"><Target size={14} /></span>
          </div>
          <div className="heap-hero-footer">
            <span><Check size={13} /> Persistent fairness</span>
            <span><Check size={13} /> Your progress stays yours</span>
          </div>
        </section>

        {error && <div className="heap-alert" role="alert">{error}</div>}
        {queueNotice && (
          <div className="heap-sync-notice" role="status">
            <Check size={14} /> {queueNotice}
          </div>
        )}

        {queue && (
          <section className="heap-stats-grid" aria-label="Revision queue overview">
            <div className="heap-stat-card">
              <span className="heap-stat-icon eligible"><Target size={16} /></span>
              <div><strong>{queue.stats.eligible}</strong><span>Ready to revisit</span></div>
            </div>
            <div className="heap-stat-card">
              <span className="heap-stat-icon top"><Star size={16} /></span>
              <div><strong>{queue.stats.topPriority}</strong><span>Top priority</span></div>
            </div>
            <div className="heap-stat-card">
              <span className="heap-stat-icon archived"><ShieldCheck size={16} /></span>
              <div><strong>{queue.stats.noMoreRevision}</strong><span>Out of rotation</span></div>
            </div>
            <div className="heap-stat-card fairness-stat">
              <span className="heap-stat-icon fairness"><RotateCcw size={16} /></span>
              <div>
                <strong>{queue.selection.highPriorityWeight}:{queue.selection.lowPriorityWeight}</strong>
                <span>High-to-low rhythm</span>
              </div>
            </div>
          </section>
        )}

        {isLoading ? (
          <div className="heap-loading"><LoaderCircle className="heap-spin" size={22} /> Building your heap...</div>
        ) : !queue ? (
          <div className="heap-empty-state">
            <Layers3 size={26} />
            <h2>Your revision heap is taking a breather</h2>
            <p>{error || "We couldn't load your queue right now. Try again in a moment."}</p>
            <button className="heap-secondary-button" type="button" onClick={() => void loadQueue()}>
              Try again
            </button>
          </div>
        ) : queue.stats.eligible === 0 &&
          queue.stats.noMoreRevision === 0 &&
          !activeSelection &&
          !submission ? (
          <div className="heap-empty-state">
            <div className="heap-empty-mark"><Layers3 size={25} /></div>
            <span className="heap-kicker">A FRESH START</span>
            <h2>Your heap is ready for its first question.</h2>
            <p>Save a solved problem with the Revise DSA browser extension and it will find a place here.</p>
            <Link to="/dashboard" className="heap-secondary-button">Back to your dashboard <ArrowUpRight size={15} /></Link>
          </div>
        ) : (
          <>
            {activeSelection && (
              <section className="active-review-card" aria-label="Current revision session">
                <div className="active-review-topline">
                  <span><span className="active-indicator" /> CURRENT FOCUS</span>
                  <button type="button" className="heap-close-session" onClick={() => void releaseSession()} disabled={isSubmitting}>
                    <X size={15} /> Release question
                  </button>
                </div>
                <div className="active-review-content">
                  <div className="active-review-info">
                    <span className="active-review-category">
                      {activeSelection.category === "top" ? <><Star size={12} /> Top priority</> : activeSelection.category === "low" ? <><ArrowDown size={12} /> Fairness pick</> : activeSelection.category === "high" ? <><ArrowUp size={12} /> High priority</> : <><RotateCcw size={12} /> Resumed session</>}
                    </span>
                    <a className="active-review-title" href={activeSelection.question.url} target="_blank" rel="noreferrer">
                      {activeSelection.question.name} <ExternalLink size={15} />
                    </a>
                    <p>{activeSelection.question.platform} <span>·</span> {activeSelection.question.userDifficulty || activeSelection.question.difficulty || "Difficulty not set"} <span>·</span> Current RPS {activeSelection.question.priorityScore}</p>
                    <div className="active-review-note">
                      {activeSelection.question.revisions[0]?.revisionRemark
                        ? <>Last time: “{activeSelection.question.revisions[0].revisionRemark}”</>
                        : "First revision in your heap. Take your time and note how it feels."}
                    </div>
                  </div>
                  <div className="active-score-orb"><span>{activeSelection.question.priorityScore}</span><small>RPS</small></div>
                </div>
                <div className="outcome-heading">
                  <div><h3>How did it go?</h3><p>Your answer tunes what comes up next.</p></div>
                  {selectedOutcome && <span className="outcome-selected"><Check size={13} /> Selected</span>}
                </div>
                <div className="outcome-options">
                  {REVISION_OUTCOMES.map((outcome) => (
                    <button
                      type="button"
                      key={outcome.id}
                      className={`outcome-option ${selectedOutcome === outcome.id ? "selected" : ""}`}
                      onClick={() => setSelectedOutcome(outcome.id)}
                    >
                      <span className="outcome-radio">{selectedOutcome === outcome.id && <span />}</span>
                      <span><strong>{outcome.label}</strong><small>{outcome.detail}</small></span>
                    </button>
                  ))}
                </div>
                <div className="active-review-actions">
                  <button type="button" className="heap-quiet-button" onClick={() => void submitOutcome(true)} disabled={isSubmitting}>
                    <ShieldCheck size={15} /> No more revision
                  </button>
                  <button type="button" className="heap-primary-button submit-review-button" onClick={() => void submitOutcome()} disabled={isSubmitting || !selectedOutcome}>
                    {isSubmitting ? <><LoaderCircle className="heap-spin" size={16} /> Saving review...</> : <>Save review <ArrowUpRight size={15} /></>}
                  </button>
                </div>
              </section>
            )}

            {submission?.calculation && (
              <section className="review-result-card" aria-live="polite">
                <div className="result-check"><Check size={17} /></div>
                <div className="result-copy">
                  <span className="heap-kicker">REVIEW LOGGED</span>
                  <h2>Nice work showing up.</h2>
                  <p>{submission.question.name} is back in both priority orderings.</p>
                </div>
                <div className="result-metrics">
                  <div><span>Latest RRS</span><strong>{submission.calculation.reviewScore}</strong></div>
                  <div><span>Revision #{submission.calculation.revisionCount}</span><strong>+{submission.calculation.reviewManagementPoint} pts / rev</strong></div>
                  <div className="result-score"><span>Updated RPS</span><strong>{submission.calculation.priorityScore}<small> / 70</small></strong></div>
                </div>
              </section>
            )}

            {submission && !submission.calculation && (
              <section className="review-result-card archived-result" aria-live="polite">
                <div className="result-check"><ShieldCheck size={17} /></div>
                <div className="result-copy">
                  <span className="heap-kicker">REMOVED FROM ROTATION</span>
                  <h2>Revision history kept safe.</h2>
                  <p>{submission.question.name} will stay out of the heap until you solve it again with the browser extension.</p>
                </div>
              </section>
            )}

            {!activeSelection && queue.stats.eligible > 0 && (
              <div className="next-review-nudge">
                <div className="nudge-icon"><Sparkles size={17} /></div>
                <p><strong>Your next review is ready when you are.</strong><span>The server chooses the next question using your live priority queue.</span></p>
                <button type="button" onClick={() => void selectNext()} disabled={isSelecting}>
                  Find next <ArrowUpRight size={15} />
                </button>
              </div>
            )}

            <div className="heap-section-title">
              <div>
                <span className="heap-kicker">YOUR QUEUE, AT A GLANCE</span>
                <h2>Two views. One fair rotation.</h2>
              </div>
              <p>Same questions, two orderings. Each pick is claimed once; the 3:1 rhythm keeps both ends moving.</p>
            </div>
            <div className="heap-queues-grid">
              {renderQueue("High priority", "Toughest first · descending RPS", <ArrowUp size={17} />, queue.highPriority, "high")}
              {renderQueue("Low priority", "Longest neglected first · ascending RPS", <ArrowDown size={17} />, queue.lowPriority, "low")}
            </div>

            {queue.topPriority.length > 0 && (
              <section className="heap-special-section top-special">
                <div className="heap-special-heading">
                  <span className="heap-special-icon"><Star size={16} /></span>
                  <div><h2>Top priority</h2><p>Manually promoted · oldest promotion is picked first.</p></div>
                  <span className="heap-panel-count">{queue.topPriority.length}</span>
                </div>
                <div className="heap-question-list">
                  {queue.topPriority.map((question, index) => renderQuestion(question, index, "top"))}
                </div>
              </section>
            )}

            {queue.noMoreRevision.length > 0 && (
              <section className="heap-special-section archived-special">
                <div className="heap-special-heading">
                  <span className="heap-special-icon"><ShieldCheck size={16} /></span>
                  <div><h2>No more revision</h2><p>Kept safely outside rotation, with history preserved.</p></div>
                  <span className="heap-panel-count">{queue.noMoreRevision.length}</span>
                </div>
                <div className="heap-question-list">
                  {queue.noMoreRevision.slice(0, 5).map((question, index) => renderQuestion(question, index, "archived"))}
                </div>
              </section>
            )}
          </>
        )}

        {queue?.stats.eligible === 0 && queue.stats.noMoreRevision > 0 && !isLoading && (
          <div className="heap-paused-note">
            <ShieldCheck size={15} />
            All saved questions are currently outside the revision cycle. Solve one again with the browser extension to reactivate it.
          </div>
        )}
      </main>
    </div>
  );
};

export default RevisionHeap;
