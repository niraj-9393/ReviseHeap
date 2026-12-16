import axios from "axios";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Bookmark,
  ExternalLink,
  FileUp,
  Layers3,
  ListChecks,
  LoaderCircle,
  Search,
  Settings,
  Save,
  Star,
  Tag,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/landing/Navbar";
import { backendUrl } from "../../lib/constants";
import "./Dashboard.css";

type Revision = {
  id: string;
  revisionCount: number;
  revisionRemark: string | null;
  revisitedAt: string;
};

type Question = {
  id: string;
  name: string;
  url: string;
  platform: string;
  difficulty: string | null;
  userDifficulty: string | null;
  remark: string | null;
  solvedRemark: string | null;
  isImportant: boolean;
  revisionsCompleted: boolean;
  priorityScore?: number;
  revisionCount?: number;
  topPriority?: boolean;
  noMoreRevision?: boolean;
  createdAt: string;
  revisions: Revision[];
  tags: { tag: { name: string } }[];
};

type SortOrder = "newest" | "oldest" | "most-revised" | "least-revised";
type ReviewOption = { id: string; label: string };
type ReviewOptions = { solve: ReviewOption[]; revision: ReviewOption[] };

const API_URL = "http://localhost:5000/api/question";

const Dashboard = () => {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [questionActionError, setQuestionActionError] = useState("");
  const [updatingImportantIds, setUpdatingImportantIds] = useState<Set<string>>(
    new Set(),
  );
  const [migrationCount, setMigrationCount] = useState<number | null>(null);
  const [migrationLoadError, setMigrationLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [reviewOptions, setReviewOptions] = useState<ReviewOptions | null>(null);
  const [draftReviewOptions, setDraftReviewOptions] =
    useState<ReviewOptions | null>(null);
  const [showReviewSettings, setShowReviewSettings] = useState(false);
  const [isSavingReviewSettings, setIsSavingReviewSettings] = useState(false);
  const [reviewSettingsError, setReviewSettingsError] = useState("");

  const loadQuestions = useCallback(async () => {
    setLoadError("");
    try {
      const response = await axios.get(`${API_URL}/`, {
        withCredentials: true,
      });
      const loadedQuestions: unknown = response.data.data;
      if (!Array.isArray(loadedQuestions)) {
        throw new Error("Unexpected response while loading saved problems.");
      }
      setQuestions(
        loadedQuestions.map((question: Question) => ({
          ...question,
          revisions: Array.isArray(question.revisions)
            ? question.revisions
            : [],
          tags: Array.isArray(question.tags) ? question.tags : [],
        })),
      );
    } catch (error) {
      console.error("Could not load saved problems:", error);
      setLoadError(
        axios.isAxiosError(error)
          ? (error.response?.data?.message ?? "Could not load your problems.")
          : error instanceof Error
            ? error.message
            : "Could not load your problems.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadMigrationCount = async () => {
      try {
        const response = await axios.get(`${backendUrl}/api/migrate/questions`, {
          withCredentials: true,
        });
        if (!Array.isArray(response.data.data)) {
          throw new Error("Unexpected response while loading imported questions.");
        }
        setMigrationCount(response.data.data.length);
      } catch (error) {
        setMigrationLoadError(
          axios.isAxiosError(error)
            ? (error.response?.data?.message ?? "Could not load imported questions.")
            : error instanceof Error
              ? error.message
              : "Could not load imported questions.",
        );
      }
    };

    const loadReviewOptions = async () => {
      try {
        const response = await axios.get(`${API_URL}/review-options`, {
          withCredentials: true,
        });
        setReviewOptions(response.data.data);
      } catch (error) {
        setReviewSettingsError(
          axios.isAxiosError(error)
            ? (error.response?.data?.message ?? "Could not load extension settings.")
            : "Could not load extension settings.",
        );
      }
    };

    void Promise.resolve().then(loadQuestions);
    void loadMigrationCount();
    void loadReviewOptions();
  }, [loadQuestions]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadQuestions();
    };
    const intervalId = window.setInterval(refreshWhenVisible, 15_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadQuestions]);

  const toggleImportant = async (question: Question) => {
    if (updatingImportantIds.has(question.id)) return;

    const isImportant = !question.isImportant;
    setQuestionActionError("");
    setUpdatingImportantIds((current) => new Set(current).add(question.id));
    try {
      const response = await axios.patch(
        `${API_URL}/revision-flags`,
        { questionId: question.id, isImportant },
        { withCredentials: true },
      );
      if (response.data.data?.isImportant !== isImportant) {
        throw new Error("The importance status was not updated.");
      }
      setQuestions((current) =>
        current.map((item) =>
          item.id === question.id ? { ...item, isImportant } : item,
        ),
      );
    } catch (error) {
      setQuestionActionError(
        axios.isAxiosError(error)
          ? (error.response?.data?.message ?? "Could not update importance.")
          : error instanceof Error
            ? error.message
            : "Could not update importance.",
      );
    } finally {
      setUpdatingImportantIds((current) => {
        const updated = new Set(current);
        updated.delete(question.id);
        return updated;
      });
    }
  };

  const updateReviewLabel = (
    type: keyof ReviewOptions,
    optionId: string,
    label: string,
  ) => {
    setDraftReviewOptions((current) =>
      current
        ? {
            ...current,
            [type]: current[type].map((option) =>
              option.id === optionId ? { ...option, label } : option,
            ),
          }
        : current,
    );
  };

  const saveReviewSettings = async () => {
    if (!draftReviewOptions) return;

    setIsSavingReviewSettings(true);
    setReviewSettingsError("");
    try {
      const response = await axios.put(
        `${API_URL}/review-options`,
        draftReviewOptions,
        { withCredentials: true },
      );
      setReviewOptions(response.data.data);
      setDraftReviewOptions(null);
      setShowReviewSettings(false);
    } catch (error) {
      setReviewSettingsError(
        axios.isAxiosError(error)
          ? (error.response?.data?.message ?? "Could not save extension settings.")
          : "Could not save extension settings.",
      );
    } finally {
      setIsSavingReviewSettings(false);
    }
  };

  const availableTags = useMemo(
    () =>
      [
        ...new Set(
          questions.flatMap((question) =>
            question.tags.map(({ tag }) => tag.name),
          ),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [questions],
  );

  const visibleQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = questions.filter((question) => {
      const matchesTag =
        selectedTag === "all" ||
        question.tags.some(({ tag }) => tag.name === selectedTag);
      const searchableText = [
        question.name,
        question.platform,
        question.difficulty,
        question.userDifficulty,
        question.remark,
        question.solvedRemark,
        ...question.tags.map(({ tag }) => tag.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesTag && (!query || searchableText.includes(query));
    });

    return filtered.sort((a, b) => {
      if (sortOrder === "oldest") {
        return (
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      }
      if (sortOrder === "most-revised") {
        return b.revisions.length - a.revisions.length;
      }
      if (sortOrder === "least-revised") {
        return a.revisions.length - b.revisions.length;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [questions, search, selectedTag, sortOrder]);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <Navbar />
      <main className="revise-dashboard mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <section className="dashboard-hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="status-dot" />
              YOUR REVISION WORKSPACE
            </div>
            <h1>Keep the wins. Revisit the hard ones.</h1>
            <p>
              Every solved problem is progress. Keep your approach, lessons, and
              next review in one place.
            </p>
            <div className="dashboard-feature-links">
              <button
                type="button"
                className="revision-heap-link"
                onClick={() => navigate("/dashboard/revision-heap")}
              >
                <Layers3 size={16} />
                Open Revision Heap
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="cycle-pattern-link"
                onClick={() => navigate("/dashboard/cycle-revision")}
              >
                <ListChecks size={16} />
                Cycle Pattern Revision
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
          <div className="hero-mark" aria-hidden="true">
            <Bookmark size={26} />
            <span />
          </div>
        </section>

        <section className="problem-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">
                <Bookmark size={14} /> YOUR PROBLEM LIBRARY
              </div>
              <h2>Saved problems</h2>
              <p>
                Find a problem, remember your approach, and log what you learn.
              </p>
            </div>
            <div className="dashboard-action-group">
              {migrationCount !== null && migrationCount > 0 && (
                <button
                  type="button"
                  className="migration-queue-button"
                  onClick={() => navigate("/dashboard/migrations")}
                >
                  <FileUp size={16} />
                  Solve imported
                  <span>{migrationCount}</span>
                </button>
              )}
              <button
                type="button"
                className="settings-button"
                disabled={!reviewOptions}
                onClick={() => {
                  if (reviewOptions) {
                    setDraftReviewOptions({
                      solve: reviewOptions.solve.map((option) => ({ ...option })),
                      revision: reviewOptions.revision.map((option) => ({
                        ...option,
                      })),
                    });
                    setReviewSettingsError("");
                    setShowReviewSettings((visible) => !visible);
                  }
                }}
              >
                <Settings size={16} />
                Extension settings
              </button>
              <button
                type="button"
                className="migration-button"
                onClick={() => navigate("/dashboard/import")}
              >
                <FileUp size={16} />
                Import questions
              </button>
            </div>
          </div>

          {showReviewSettings && draftReviewOptions && (
            <section className="review-settings-panel" aria-label="Extension review settings">
              <div className="review-settings-heading">
                <div>
                  <h3>Extension review labels</h3>
                  <p>Edit the text shown in the extension. The 9 choices in each list stay fixed.</p>
                </div>
                <button
                  type="button"
                  className="settings-button"
                  disabled={isSavingReviewSettings}
                  onClick={() => {
                    setShowReviewSettings(false);
                    setDraftReviewOptions(null);
                    setReviewSettingsError("");
                  }}
                >
                  Close
                </button>
              </div>
              <div className="review-settings-grid">
                {([
                  ["solve", "How did you solve it?"],
                  ["revision", "Revision status"],
                ] as const).map(([type, title]) => (
                  <div className="review-settings-list" key={type}>
                    <h4>{title}</h4>
                    {draftReviewOptions[type].map((option, index) => (
                      <label className="review-setting-field" key={option.id}>
                        <span>Option {index + 1}</span>
                        <input
                          type="text"
                          maxLength={80}
                          required
                          value={option.label}
                          onChange={(event) =>
                            updateReviewLabel(type, option.id, event.target.value)
                          }
                        />
                      </label>
                    ))}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="settings-save-button"
                disabled={
                  isSavingReviewSettings ||
                  draftReviewOptions.solve.some((option) => !option.label.trim()) ||
                  draftReviewOptions.revision.some((option) => !option.label.trim())
                }
                onClick={() => void saveReviewSettings()}
              >
                <Save size={15} />
                {isSavingReviewSettings ? "Saving..." : "Save labels"}
              </button>
            </section>
          )}
          {reviewSettingsError && (
            <div className="dashboard-message error-message" role="alert">
              {reviewSettingsError}
            </div>
          )}

          {migrationLoadError && (
            <div className="dashboard-message error-message" role="alert">
              {migrationLoadError}
            </div>
          )}

          <div className="library-toolbar">
            <label className="search-field">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search problems, notes, or tags..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="clear-search"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X size={15} />
                </button>
              )}
            </label>
            <label className="filter-field">
              <Tag size={15} />
              <select
                aria-label="Filter by topic tag"
                value={selectedTag}
                onChange={(event) => setSelectedTag(event.target.value)}
              >
                <option value="all">All topics</option>
                {availableTags.map((tag) => (
                  <option value={tag} key={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field sort-field">
              <ArrowDownWideNarrow size={16} />
              <select
                aria-label="Sort problems"
                value={sortOrder}
                onChange={(event) =>
                  setSortOrder(event.target.value as SortOrder)
                }
              >
                <option value="newest">Recently added</option>
                <option value="oldest">Oldest first</option>
                <option value="most-revised">Most revised</option>
                <option value="least-revised">Least revised</option>
              </select>
            </label>
          </div>

          {loadError && (
            <div className="dashboard-message error-message" role="alert">
              {loadError}
            </div>
          )}
          {questionActionError && (
            <div className="dashboard-message error-message" role="alert">
              {questionActionError}
            </div>
          )}
          {isLoading ? (
            <div className="empty-library">
              <LoaderCircle className="loading-icon" size={25} />
              <p>Loading your saved problems...</p>
            </div>
          ) : !loadError && visibleQuestions.length === 0 ? (
            <div className="empty-library">
              <div className="empty-icon">
                <Bookmark size={22} />
              </div>
              <h3>
                {questions.length
                  ? "No problems match those filters"
                  : "Your next win starts here"}
              </h3>
              <p>
                {questions.length
                  ? "Try another search or choose a different topic."
                  : "Save a solved problem with the Revise DSA extension and it will appear here."}
              </p>
              {(search || selectedTag !== "all") && (
                <button
                  className="text-button"
                  onClick={() => {
                    setSearch("");
                    setSelectedTag("all");
                  }}
                  type="button"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="question-table-scroll">
              <table className="question-table">
                <thead>
                  <tr>
                    <th scope="col">Question</th>
                    <th scope="col">Difficulty</th>
                    <th scope="col">Platform</th>
                    <th scope="col">Revision count</th>
                    <th scope="col">What did you learn?</th>
                    <th scope="col">Status</th>
                    <th scope="col">Tags</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleQuestions.map((question) => {
                    return (
                      <tr key={question.id}>
                        <td>
                          <a
                            className="problem-title"
                            href={question.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {question.name}
                            <ExternalLink size={14} />
                          </a>
                        </td>
                        <td>
                          {question.difficulty || question.userDifficulty ? (
                            <span
                              className={`difficulty-label ${(question.difficulty || question.userDifficulty || "").toLowerCase()}`}
                            >
                              {question.difficulty || question.userDifficulty}
                            </span>
                          ) : (
                            <span className="table-muted">—</span>
                          )}
                        </td>
                        <td>
                          <span className="platform-label">
                            {question.platform}
                          </span>
                        </td>
                        <td>
                          <span className="table-revision-count">
                            {question.revisionCount ?? question.revisions.length}
                          </span>
                        </td>
                        <td className="review-cell">
                          <div>{question.remark || <span className="table-muted">—</span>}</div>
                        </td>
                        <td>
                          <div className="question-status-cell">
                            <button
                              className={`importance-toggle${question.isImportant ? " is-important" : ""}`}
                              type="button"
                              aria-label={
                                question.isImportant
                                  ? `Remove ${question.name} from important`
                                  : `Mark ${question.name} as important`
                              }
                              aria-pressed={question.isImportant}
                              disabled={updatingImportantIds.has(question.id)}
                              onClick={() => void toggleImportant(question)}
                            >
                              <Star
                                size={13}
                                fill={question.isImportant ? "currentColor" : "none"}
                              />
                              {updatingImportantIds.has(question.id)
                                ? "Saving..."
                                : question.isImportant
                                  ? "Important"
                                  : "Mark important"}
                            </button>
                            {(question.revisionsCompleted ||
                              question.topPriority ||
                              question.noMoreRevision ||
                              question.priorityScore !== undefined) && (
                              <div className="review-status-badges">
                                {question.revisionsCompleted && (
                                  <span>Revisions complete</span>
                                )}
                                {question.topPriority && (
                                  <span className="top-priority-badge">
                                    Top priority
                                  </span>
                                )}
                                {question.noMoreRevision && (
                                  <span className="no-revision-badge">
                                    No more revision
                                  </span>
                                )}
                                {question.priorityScore !== undefined && (
                                  <span>RPS {question.priorityScore}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          {question.tags.length > 0 ? (
                            <div className="problem-tags">
                              {question.tags.map(({ tag }) => (
                                <button
                                  className="topic-tag"
                                  key={tag.name}
                                  onClick={() => setSelectedTag(tag.name)}
                                  type="button"
                                >
                                  <Tag size={11} /> {tag.name}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="table-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
