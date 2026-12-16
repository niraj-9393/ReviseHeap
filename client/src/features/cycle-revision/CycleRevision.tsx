import axios from "axios";
import {
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  History,
  ListChecks,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/landing/Navbar";
import { backendUrl } from "../../lib/constants";
import "./CycleRevision.css";

type Pattern = {
  id: string;
  name: string;
  description: string | null;
  position: number;
  isActive: boolean;
  currentProgress: { isCompleted: boolean; completedAt: string | null } | null;
};

type CycleStats = {
  completed: number;
  total: number;
  remaining: number;
  percentage: number;
  isComplete: boolean;
};

type CycleHistory = {
  id: string;
  cycleNumber: number;
  startedAt: string;
  completedAt: string | null;
  stats: { completed: number; total: number; percentage: number };
  progress: {
    patternId: string;
    patternName: string;
    isCompleted: boolean;
    isExcluded: boolean;
    completedAt: string | null;
  }[];
};

type CycleOverview = {
  patterns: Pattern[];
  archivedPatterns: Pattern[];
  currentCycle: {
    id: string;
    cycleNumber: number;
    startedAt: string;
    completedAt: string | null;
    stats: CycleStats;
  } | null;
  history: CycleHistory[];
};

type CompletionDialog = {
  patternId: string | null;
  triggeredByArchive: boolean;
};

const API_URL = `${backendUrl}/api/cycle-revision`;

const errorMessage = (error: unknown, fallback: string) =>
  axios.isAxiosError(error)
    ? (error.response?.data?.message ?? fallback)
    : error instanceof Error
      ? error.message
      : fallback;

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date(value))
    : "—";

const CycleRevision = () => {
  const [overview, setOverview] = useState<CycleOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [successNotice, setSuccessNotice] = useState("");
  const [patternName, setPatternName] = useState("");
  const [patternDescription, setPatternDescription] = useState("");
  const [editingPatternId, setEditingPatternId] = useState("");
  const [completionDialog, setCompletionDialog] =
    useState<CompletionDialog | null>(null);

  const loadOverview = useCallback(async () => {
    setError("");
    try {
      const response = await axios.get(`${API_URL}/summary`, {
        withCredentials: true,
      });
      setOverview(response.data.data as CycleOverview);
    } catch (loadError) {
      setError(errorMessage(loadError, "Could not load cycle patterns."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadOverview);
  }, [loadOverview]);

  const savePattern = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyAction || !patternName.trim()) return;

    const names = editingPatternId
      ? [patternName.trim()]
      : patternName
          .split(/\r?\n/)
          .map((name) => name.trim())
          .filter(Boolean);
    if (editingPatternId && /[\r\n]/.test(patternName)) {
      setError("A pattern name must fit on one line.");
      return;
    }
    if (names.length === 0 || names.length > 50) {
      setError("Add between 1 and 50 patterns, one name per line.");
      return;
    }

    setBusyAction(editingPatternId || "new");
    setError("");
    setSuccessNotice("");
    try {
      const isEditing = Boolean(editingPatternId);
      const response = await axios.request({
        method: isEditing ? "PATCH" : "POST",
        url: isEditing
          ? `${API_URL}/patterns/${editingPatternId}`
          : `${API_URL}/patterns/bulk`,
        data: isEditing
          ? { name: patternName.trim(), description: patternDescription }
          : {
              patterns: names.map((name) => ({
                name,
                description: patternDescription,
              })),
            },
        withCredentials: true,
      });
      setOverview(response.data.data as CycleOverview);
      setPatternName("");
      setPatternDescription("");
      setEditingPatternId("");
      setSuccessNotice(
        isEditing
          ? "Pattern updated."
          : `Added ${names.length} ${names.length === 1 ? "pattern" : "patterns"}.`,
      );
    } catch (saveError) {
      setError(errorMessage(saveError, "Could not save this pattern."));
    } finally {
      setBusyAction("");
    }
  };

  const updateProgress = async (
    patternId: string,
    isCompleted: boolean,
    showCompletion = true,
  ) => {
    if (busyAction) return;
    setBusyAction(patternId);
    setError("");
    try {
      const response = await axios.patch(
        `${API_URL}/patterns/${patternId}/progress`,
        { isCompleted },
        { withCredentials: true },
      );
      const data = response.data.data as {
        cycleCompleted: boolean;
        overview: CycleOverview;
      };
      setOverview(data.overview);
      if (showCompletion && data.cycleCompleted) {
        setCompletionDialog({
          patternId: isCompleted ? patternId : null,
          triggeredByArchive: false,
        });
      }
    } catch (progressError) {
      setError(errorMessage(progressError, "Could not update cycle progress."));
    } finally {
      setBusyAction("");
    }
  };

  const archivePattern = async (patternId: string) => {
    if (busyAction) return;
    setBusyAction(patternId);
    setError("");
    try {
      const response = await axios.post(
        `${API_URL}/patterns/${patternId}/archive`,
        {},
        { withCredentials: true },
      );
      const data = response.data.data as {
        cycleCompleted: boolean;
        overview: CycleOverview;
      };
      setOverview(data.overview);
      if (data.cycleCompleted) {
        setCompletionDialog({ patternId: null, triggeredByArchive: true });
      }
      if (editingPatternId === patternId) cancelEditing();
    } catch (archiveError) {
      setError(errorMessage(archiveError, "Could not archive this pattern."));
    } finally {
      setBusyAction("");
    }
  };

  const restorePattern = async (patternId: string) => {
    if (busyAction) return;
    setBusyAction(patternId);
    setError("");
    try {
      const response = await axios.post(
        `${API_URL}/patterns/${patternId}/restore`,
        {},
        { withCredentials: true },
      );
      setOverview(response.data.data as CycleOverview);
    } catch (restoreError) {
      setError(errorMessage(restoreError, "Could not restore this pattern."));
    } finally {
      setBusyAction("");
    }
  };

  const startNextCycle = async () => {
    if (busyAction) return;
    setBusyAction("start-cycle");
    setError("");
    try {
      const response = await axios.post(
        `${API_URL}/cycles/start`,
        {},
        { withCredentials: true },
      );
      setOverview(response.data.data as CycleOverview);
      setCompletionDialog(null);
    } catch (startError) {
      setError(errorMessage(startError, "Could not start the next cycle."));
    } finally {
      setBusyAction("");
    }
  };

  const beginEditing = (pattern: Pattern) => {
    setEditingPatternId(pattern.id);
    setPatternName(pattern.name);
    setPatternDescription(pattern.description ?? "");
    setError("");
    setSuccessNotice("");
  };

  const cancelEditing = () => {
    setEditingPatternId("");
    setPatternName("");
    setPatternDescription("");
  };

  const activePatterns = overview?.patterns ?? [];
  const archivedPatterns = overview?.archivedPatterns ?? [];
  const currentCycle = overview?.currentCycle ?? null;
  const nextCycleNumber = (overview?.history[0]?.cycleNumber ?? 0) + 1;
  const stats = currentCycle?.stats ?? null;
  const isSavingPattern = busyAction === (editingPatternId || "new");
  const draftPatternNames = editingPatternId
    ? [patternName.trim()].filter(Boolean)
    : patternName
        .split(/\r?\n/)
        .map((name) => name.trim())
        .filter(Boolean);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <Navbar />
      <main className="cycle-page mx-auto max-w-7xl px-5 pb-20 sm:px-8">
        <Link className="cycle-back-link" to="/dashboard">
          <ArrowLeft size={15} /> Dashboard
        </Link>

        <section className="cycle-hero">
          <div className="cycle-hero-glow" aria-hidden="true" />
          <div className="cycle-hero-copy">
            <div className="cycle-kicker">
              <span className="cycle-pulse" />
              A ROUTINE THAT RESETS WHEN YOU DO
            </div>
            <h1>Build a rhythm. <span>Keep it yours.</span></h1>
            <p>
              Make a personal checklist of the patterns you want to revisit.
              Complete each cycle at your pace, then choose when to begin again.
            </p>
            <div className="cycle-hero-note">
              <Sparkles size={15} />
              Independent of your problem library and revision scores
            </div>
          </div>
          <div className="cycle-hero-art" aria-hidden="true">
            <div className="cycle-art-ring ring-one" />
            <div className="cycle-art-ring ring-two" />
            <div className="cycle-art-center"><ListChecks size={29} /></div>
            <span className="cycle-art-node node-one"><Check size={12} /></span>
            <span className="cycle-art-node node-two"><Circle size={10} /></span>
            <span className="cycle-art-node node-three"><Check size={12} /></span>
          </div>
        </section>

        {error && (
          <div className="cycle-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadOverview()}>
              Retry
            </button>
          </div>
        )}
        {successNotice && (
          <div className="cycle-success" role="status">
            <CheckCircle2 size={14} />
            {successNotice}
          </div>
        )}

        {isLoading ? (
          <div className="cycle-loading">
            <LoaderCircle size={24} className="cycle-spinner" />
            <span>Loading your revision cycles...</span>
          </div>
        ) : overview ? (
          <>
            <section className="cycle-workspace">
              <div className="cycle-section-heading">
                <div>
                  <div className="cycle-section-kicker">
                    <ListChecks size={14} /> YOUR PATTERN COLLECTION
                  </div>
                  <h2>Cycle patterns</h2>
                  <p>Add the ideas you want to revisit. Nothing here changes your saved problems.</p>
                </div>
                {currentCycle ? (
                  <div className="cycle-number-pill">
                    <span>ACTIVE CYCLE</span>
                    <strong>#{currentCycle.cycleNumber}</strong>
                  </div>
                ) : (
                  <div className="cycle-number-pill is-waiting">
                    <span>NO ACTIVE CYCLE</span>
                    <strong>Ready when you are</strong>
                  </div>
                )}
              </div>

              {currentCycle && stats && (
                <div className={`cycle-progress-panel${stats.isComplete ? " is-complete" : ""}`}>
                  <div className="cycle-progress-copy">
                    <div className="cycle-progress-title">
                      <span>
                        {stats.isComplete ? <CheckCircle2 size={17} /> : <Clock3 size={16} />}
                        {stats.isComplete ? "This cycle is complete" : "Steady progress"}
                      </span>
                      <strong>{stats.completed}<small> / {stats.total}</small></strong>
                    </div>
                    <div className="cycle-progress-track" aria-label={`${stats.percentage}% complete`}>
                      <span style={{ width: `${stats.percentage}%` }} />
                    </div>
                    <p>
                      {stats.isComplete
                        ? "Your progress is saved. Start another cycle whenever you want."
                        : `${stats.remaining} ${stats.remaining === 1 ? "pattern" : "patterns"} left in this cycle`}
                    </p>
                  </div>
                  {stats.isComplete && (
                    <button
                      type="button"
                      className="cycle-primary-button"
                      disabled={Boolean(busyAction)}
                      onClick={() => void startNextCycle()}
                    >
                      {busyAction === "start-cycle" ? (
                        <LoaderCircle size={15} className="cycle-spinner" />
                      ) : (
                        <RotateCcw size={15} />
                      )}
                      Start cycle {currentCycle.cycleNumber + 1}
                    </button>
                  )}
                </div>
              )}

              {activePatterns.length === 0 && (
                <div className="cycle-empty-state">
                  <div className="cycle-empty-icon"><ListChecks size={22} /></div>
                  <h3>{archivedPatterns.length ? "No active patterns" : "Start with one pattern"}</h3>
                  <p>
                    {archivedPatterns.length
                      ? "Restore an archived pattern or add a new one to your collection."
                      : "Add a concept, technique, or topic you want to revisit across recurring cycles."}
                  </p>
                </div>
              )}

              {activePatterns.length > 0 && (
                <div className="cycle-pattern-list">
                  {activePatterns.map((pattern, index) => {
                    const isCompleted =
                      pattern.currentProgress?.isCompleted ?? false;
                    return (
                      <article
                        className={`cycle-pattern-card${isCompleted ? " is-done" : ""}`}
                        key={pattern.id}
                        style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                      >
                        <label className="cycle-check-control">
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            disabled={!currentCycle || Boolean(busyAction)}
                            onChange={(event) =>
                              void updateProgress(pattern.id, event.target.checked)
                            }
                            aria-label={`${isCompleted ? "Mark incomplete" : "Mark complete"}: ${pattern.name}`}
                          />
                          <span className="cycle-custom-check">
                            {isCompleted && <Check size={14} />}
                          </span>
                        </label>
                        <div className="cycle-pattern-copy">
                          <h3>{pattern.name}</h3>
                          {pattern.description ? (
                            <p>{pattern.description}</p>
                          ) : (
                            <p className="cycle-no-description">No description</p>
                          )}
                          {isCompleted && (
                            <span className="cycle-completed-note">
                              <CheckCircle2 size={12} />
                              Completed {formatDate(pattern.currentProgress?.completedAt ?? null)}
                            </span>
                          )}
                        </div>
                        <div className="cycle-pattern-actions">
                          <button
                            type="button"
                            aria-label={`Edit ${pattern.name}`}
                            title="Edit pattern"
                            disabled={Boolean(busyAction)}
                            onClick={() => beginEditing(pattern)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="cycle-archive-button"
                            aria-label={`Archive ${pattern.name}`}
                            title="Archive pattern"
                            disabled={Boolean(busyAction)}
                            onClick={() => void archivePattern(pattern.id)}
                          >
                            <Archive size={14} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <form className={`cycle-pattern-form${editingPatternId ? " is-editing" : ""}`} onSubmit={(event) => void savePattern(event)}>
                <div className="cycle-form-heading">
                  <div className="cycle-form-icon">
                    {editingPatternId ? <Pencil size={16} /> : <Plus size={17} />}
                  </div>
                  <div>
                    <h3>{editingPatternId ? "Edit pattern" : "Add a pattern"}</h3>
                    <p>{editingPatternId ? "Your cycle history stays intact." : "New patterns join the current cycle as pending."}</p>
                  </div>
                </div>
                <div className="cycle-form-fields">
                  <label>
                    <span>
                      {editingPatternId ? "Pattern name" : "Pattern names"}
                      {!editingPatternId && (
                        <small>One per line · up to 50 at once</small>
                      )}
                    </span>
                    <textarea
                      maxLength={editingPatternId ? 80 : 4050}
                      required
                      placeholder={
                        editingPatternId
                          ? "e.g. Sliding window"
                          : "Sliding window\nTwo pointers\nBinary search"
                      }
                      rows={editingPatternId ? 1 : 4}
                      value={patternName}
                      onChange={(event) => {
                        setPatternName(event.target.value);
                        setError("");
                        setSuccessNotice("");
                      }}
                    />
                  </label>
                  <label>
                    <span>
                      Description{" "}
                      <small>
                        {editingPatternId
                          ? "Optional"
                          : "Optional, shared by all added patterns"}
                      </small>
                    </span>
                    <textarea
                      maxLength={500}
                      placeholder="What do you want to remember?"
                      rows={2}
                      value={patternDescription}
                      onChange={(event) => {
                        setPatternDescription(event.target.value);
                        setError("");
                        setSuccessNotice("");
                      }}
                    />
                  </label>
                  <div className="cycle-form-actions">
                    {editingPatternId && (
                      <button
                        className="cycle-secondary-button"
                        type="button"
                        onClick={cancelEditing}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      className="cycle-primary-button"
                      type="submit"
                      disabled={
                        Boolean(busyAction) ||
                        !patternName.trim() ||
                        (!editingPatternId && draftPatternNames.length > 50)
                      }
                    >
                      {isSavingPattern ? (
                        <LoaderCircle size={15} className="cycle-spinner" />
                      ) : editingPatternId ? (
                        <Check size={15} />
                      ) : (
                        <Plus size={15} />
                      )}
                      {isSavingPattern
                        ? "Saving..."
                        : editingPatternId
                          ? "Save changes"
                          : draftPatternNames.length > 1
                            ? `Add ${draftPatternNames.length} patterns`
                            : "Add pattern"}
                    </button>
                  </div>
                </div>
              </form>

              {!currentCycle && activePatterns.length > 0 && (
                <div className="cycle-start-panel">
                  <div>
                    <h3>Your collection is ready</h3>
                    <p>Starting a cycle creates a fresh checklist. You decide when to begin.</p>
                  </div>
                  <button
                    className="cycle-primary-button"
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void startNextCycle()}
                  >
                    {busyAction === "start-cycle" ? (
                      <LoaderCircle size={15} className="cycle-spinner" />
                    ) : (
                      <RotateCcw size={15} />
                    )}
                    Start cycle {nextCycleNumber}
                  </button>
                </div>
              )}

              {archivedPatterns.length > 0 && (
                <details className="cycle-archived-section">
                  <summary>
                    <Archive size={15} />
                    Archived patterns
                    <span>{archivedPatterns.length}</span>
                  </summary>
                  <div className="cycle-archived-list">
                    {archivedPatterns.map((pattern) => (
                      <div className="cycle-archived-row" key={pattern.id}>
                        <div>
                          <strong>{pattern.name}</strong>
                          {pattern.description && <p>{pattern.description}</p>}
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => void restorePattern(pattern.id)}
                        >
                          <RotateCcw size={13} /> Restore
                        </button>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </section>

            <section className="cycle-history-section">
              <div className="cycle-history-heading">
                <div className="cycle-history-icon"><History size={17} /></div>
                <div>
                  <h2>Past cycles</h2>
                  <p>Each cycle keeps its own completion record.</p>
                </div>
                <span>{overview.history.length}</span>
              </div>
              {overview.history.length === 0 ? (
                <div className="cycle-history-empty">Your completed cycles will be saved here.</div>
              ) : (
                <div className="cycle-history-list">
                  {overview.history.map((cycle) => (
                    <details className="cycle-history-item" key={cycle.id}>
                      <summary>
                        <div className="cycle-history-summary-icon"><CheckCircle2 size={16} /></div>
                        <div className="cycle-history-summary-copy">
                          <strong>Cycle {cycle.cycleNumber}</strong>
                          <span>Completed {formatDate(cycle.completedAt)}</span>
                        </div>
                        <div className="cycle-history-score">
                          {cycle.stats.completed}<span> / {cycle.stats.total}</span>
                        </div>
                      </summary>
                      <div className="cycle-history-content">
                        <p>Started {formatDate(cycle.startedAt)}</p>
                        {cycle.progress.map((progress) => (
                          <div className="cycle-history-pattern" key={progress.patternId}>
                            {progress.isCompleted ? (
                              <CheckCircle2 size={14} />
                            ) : (
                              <Circle size={14} />
                            )}
                            <span>{progress.patternName}</span>
                            <small>
                              {progress.isExcluded
                                ? "Archived"
                                : progress.isCompleted
                                  ? "Completed"
                                  : "Not completed"}
                            </small>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>

      {completionDialog && (
        <div className="cycle-modal-backdrop" role="presentation">
          <section
            className="cycle-completion-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cycle-completion-title"
          >
            <button
              type="button"
              className="cycle-modal-close"
              aria-label="Close completion dialog"
              onClick={() => setCompletionDialog(null)}
            >
              <X size={17} />
            </button>
            <div className="cycle-modal-icon"><CheckCircle2 size={28} /></div>
            <div className="cycle-modal-kicker">CYCLE COMPLETE</div>
            <h2 id="cycle-completion-title">You showed up for every pattern.</h2>
            <p>
              This cycle is saved. Start another now, or keep this one as your
              latest milestone and decide later.
            </p>
            <button
              type="button"
              className="cycle-primary-button cycle-modal-primary"
              disabled={Boolean(busyAction)}
              onClick={() => void startNextCycle()}
            >
              {busyAction === "start-cycle" ? (
                <LoaderCircle size={15} className="cycle-spinner" />
              ) : (
                <RotateCcw size={15} />
              )}
              Start next cycle
            </button>
            {completionDialog.patternId && !completionDialog.triggeredByArchive && (
              <button
                type="button"
                className="cycle-modal-undo"
                disabled={Boolean(busyAction)}
                onClick={() => {
                  const patternId = completionDialog.patternId;
                  if (!patternId) return;
                  setCompletionDialog(null);
                  void updateProgress(patternId, false, false);
                }}
              >
                <RotateCcw size={13} /> Undo last completion
              </button>
            )}
            {!completionDialog.patternId && (
              <button
                type="button"
                className="cycle-modal-undo"
                onClick={() => setCompletionDialog(null)}
              >
                Keep this cycle open
              </button>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default CycleRevision;
