import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileUp,
  LoaderCircle,
  RotateCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "../components/landing/Navbar";
import { backendUrl } from "../lib/constants";
import "./ImportFlow.css";

type MigrationQuestion = {
  id: string;
  name: string | null;
  url: string;
  platform: string | null;
  difficulty: string | null;
  remark: string | null;
};

type QueueResponse = {
  data: MigrationQuestion[];
  count: number;
};

const migrationApi = `${backendUrl}/api/migrate/questions`;

const fetchMigrationQuestions = async () => {
  const response = await axios.get<QueueResponse>(migrationApi, {
    withCredentials: true,
  });
  if (!Array.isArray(response.data.data)) {
    throw new Error("Unexpected response while loading your review queue.");
  }
  return response.data.data;
};

const errorMessage = (error: unknown) =>
  axios.isAxiosError(error)
    ? (error.response?.data?.message ?? "Could not load your questions.")
    : error instanceof Error
      ? error.message
      : "Could not load your questions.";

const platformName = (question: MigrationQuestion) => {
  if (question.platform?.trim()) {
    return question.platform.trim();
  }

  try {
    const hostname = new URL(question.url).hostname
      .replace(/^www\./, "")
      .toLowerCase();
    if (hostname.includes("leetcode")) return "LeetCode";
    if (hostname.includes("geeksforgeeks")) return "GeeksforGeeks";
    return hostname;
  } catch {
    return "Question website";
  }
};

const MigrateQuestions = () => {
  const [questions, setQuestions] = useState<MigrationQuestion[]>([]);
  const [reviews, setReviews] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [savingId, setSavingId] = useState("");
  const location = useLocation();
  const importResult = location.state as
    | { importedCount?: number; totalProblems?: number; sourceLabel?: string }
    | null;

  useEffect(() => {
    let active = true;
    fetchMigrationQuestions()
      .then((loadedQuestions) => {
        if (active) setQuestions(loadedQuestions);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const retryLoadQueue = async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setQuestions(await fetchMigrationQuestions());
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const saveReviewedQuestion = async (question: MigrationQuestion) => {
    const review = reviews[question.id]?.trim();
    if (!review) {
      setSaveError("Add a short review before saving this question.");
      return;
    }

    setSavingId(question.id);
    setSaveError("");
    setSavedMessage("");
    try {
      const response = await axios.post(
        `${migrationApi}/${encodeURIComponent(question.id)}/review`,
        { review },
        { withCredentials: true },
      );
      setQuestions((current) =>
        current.filter((item) => item.id !== question.id),
      );
      setReviews((current) => {
        const next = { ...current };
        delete next[question.id];
        return next;
      });
      setSavedMessage(
        response.data.alreadyExists
          ? "This question was already in your library, so it was removed from the queue."
          : "Review saved and question added to your library.",
      );
    } catch (error) {
      setSaveError(
        axios.isAxiosError(error)
          ? (error.response?.data?.message ?? "Could not save this question.")
          : error instanceof Error
            ? error.message
            : "Could not save this question.",
      );
    } finally {
      setSavingId("");
    }
  };

  const remainingCount = questions.length;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <Navbar />
      <main className="import-page migration-queue-page">
        <Link className="import-back-link" to="/dashboard">
          <ArrowLeft size={15} />
          Back to dashboard
        </Link>

        <section className="import-card migration-queue-card">
          <div className="migration-queue-header">
            <div className="import-icon">
              <FileUp size={23} />
            </div>
            <div className="import-eyebrow">YOUR REVIEW QUEUE</div>
            <h1>Imported questions</h1>
            <p>
              Open each problem, add what you learned, and save it to your
              question library.
            </p>
            {!isLoading && !loadError && (
              <div className="migration-remaining-count" role="status">
                <span>{remainingCount}</span>
                {remainingCount === 1 ? "question remaining" : "questions remaining"}
              </div>
            )}
          </div>

          {importResult?.importedCount !== undefined && (
            <div className="migration-import-summary" role="status">
              <CheckCircle2 size={17} />
              <span>
                Added {importResult.importedCount} new{" "}
                {importResult.importedCount === 1 ? "question" : "questions"}
                {importResult.totalProblems !== undefined
                  ? ` from ${importResult.totalProblems} extracted`
                  : ""}
                {importResult.sourceLabel ? ` from ${importResult.sourceLabel}` : ""}.
              </span>
            </div>
          )}

          {savedMessage && (
            <div className="migration-success-message" role="status">
              <CheckCircle2 size={16} />
              {savedMessage}
            </div>
          )}
          {(loadError || saveError) && (
            <div className="upload-error" role="alert">
              {loadError || saveError}
            </div>
          )}

          {isLoading ? (
            <div className="migration-empty-state">
              <LoaderCircle className="upload-loading-icon" size={24} />
              <p>Loading your review queue…</p>
            </div>
          ) : loadError ? (
            <div className="migration-empty-state">
              <button
                className="migration-secondary-button"
                type="button"
                onClick={() => void retryLoadQueue()}
              >
                <RotateCw size={15} />
                Try again
              </button>
            </div>
          ) : questions.length === 0 ? (
            <div className="migration-empty-state">
              <div className="migration-empty-icon">
                <CheckCircle2 size={22} />
              </div>
              <h2>You’re all caught up</h2>
              <p>
                There are no imported questions waiting for review. New imports
                will appear here.
              </p>
              <Link className="import-primary-button" to="/dashboard">
                Go to your library
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="migration-question-list">
              {questions.map((question) => {
                const platform = platformName(question);
                return (
                  <article className="migration-question-card" key={question.id}>
                    <div className="migration-question-heading">
                      <div>
                        <div className="migration-question-meta">
                          <span className="migration-platform-label">{platform}</span>
                          {question.difficulty && (
                            <span
                              className={`migration-difficulty-label ${question.difficulty.toLowerCase()}`}
                            >
                              {question.difficulty}
                            </span>
                          )}
                        </div>
                        <h2>{question.name || "Imported question"}</h2>
                      </div>
                      <a
                        className="migration-open-link"
                        href={question.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open on {platform}
                        <ExternalLink size={15} />
                      </a>
                    </div>

                    {question.remark && (
                      <p className="migration-source-note">{question.remark}</p>
                    )}

                    <label className="migration-review-label" htmlFor={`review-${question.id}`}>
                      Your review
                      <textarea
                        id={`review-${question.id}`}
                        value={reviews[question.id] ?? ""}
                        onChange={(event) =>
                          setReviews((current) => ({
                            ...current,
                            [question.id]: event.target.value,
                          }))
                        }
                        placeholder="What was your approach? What would you remember next time?"
                        rows={3}
                        disabled={savingId === question.id}
                      />
                    </label>

                    <div className="migration-question-footer">
                      <span>
                        Saving adds this question to your library and removes it
                        from this queue.
                      </span>
                      <button
                        className="import-primary-button"
                        type="button"
                        disabled={
                          savingId === question.id ||
                          !(reviews[question.id] ?? "").trim()
                        }
                        onClick={() => void saveReviewedQuestion(question)}
                      >
                        {savingId === question.id ? (
                          <>
                            <LoaderCircle className="upload-loading-icon" size={15} />
                            Saving…
                          </>
                        ) : (
                          <>
                            Save review
                            <ArrowRight size={15} />
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default MigrateQuestions;
