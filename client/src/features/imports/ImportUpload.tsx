import axios from "axios";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  LockKeyhole,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Navbar from "../../components/landing/Navbar";
import { backendUrl } from "../../lib/constants";
import "./ImportFlow.css";

type ImportResponse = {
  savedCount?: number;
  totalProblems?: number;
  message?: string;
};

const ImportUpload = () => {
  const [source, setSource] = useState<"pdf" | "sheet">("pdf");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sheetUrl, setSheetUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const progressTimer = useRef<number | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const consentAccepted = (
    location.state as { consentAccepted?: boolean } | null
  )?.consentAccepted;

  useEffect(
    () => () => {
      if (progressTimer.current !== null) {
        window.clearInterval(progressTimer.current);
      }
    },
    [],
  );

  if (!consentAccepted) {
    return <Navigate to="/dashboard/import" replace />;
  }

  const startImport = async () => {
    setUploadError("");

    if (source === "pdf" && !selectedFile) {
      setUploadError("Choose a PDF before starting the import.");
      return;
    }

    if (source === "sheet") {
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(sheetUrl.trim());
      } catch {
        setUploadError("Enter a valid Google Sheets link.");
        return;
      }
      if (
        parsedUrl.hostname !== "docs.google.com" ||
        !parsedUrl.pathname.includes("/spreadsheets/d/")
      ) {
        setUploadError("Enter a valid Google Sheets link.");
        return;
      }
    }

    setIsUploading(true);
    setUploadProgress(0);
    progressTimer.current = window.setInterval(() => {
      setUploadProgress((progress) => Math.min(progress + 3, 90));
    }, 250);

    try {
      let response;
      if (source === "pdf") {
        const formData = new FormData();
        if (!selectedFile) {
          throw new Error("Choose a PDF before starting the import.");
        }
        formData.append("sheet", selectedFile);
        response = await axios.post<ImportResponse>(
          `${backendUrl}/api/migrate/pdf/upload`,
          formData,
          { withCredentials: true },
        );
      } else {
        response = await axios.post<ImportResponse>(
          `${backendUrl}/api/migrate/googleSheet/upload`,
          { googleSheetUrl: sheetUrl.trim() },
          { withCredentials: true },
        );
      }

      setUploadProgress(100);
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      navigate("/dashboard/migrations", {
        state: {
          importedCount: response.data.savedCount ?? 0,
          totalProblems: response.data.totalProblems ?? 0,
          sourceLabel: source === "pdf" ? selectedFile?.name : "Google Sheets",
        },
      });
    } catch (error) {
      setUploadError(
        axios.isAxiosError(error)
          ? (error.response?.data?.message ?? "Could not import the questions.")
          : error instanceof Error
            ? error.message
            : "Could not import the questions.",
      );
      setUploadProgress(0);
    } finally {
      if (progressTimer.current !== null) {
        window.clearInterval(progressTimer.current);
        progressTimer.current = null;
      }
      setIsUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <Navbar />
      <main className="import-page upload-page">
        <Link className="import-back-link" to="/dashboard/import">
          <ArrowLeft size={15} />
          Back to consent
        </Link>

        <section className="import-card upload-card">
          <div className="upload-stepper" aria-label="Import steps">
            <span className="step-complete">
              <span>1</span> Consent
            </span>
            <span className="step-connector" />
            <span className="step-current">
              <span>2</span> Choose source
            </span>
          </div>

          <div className="import-heading upload-heading">
            <div className="import-icon">
              <UploadCloud size={24} />
            </div>
            <div className="import-eyebrow">YOUR QUESTION LIBRARY</div>
            <h1>Bring your questions along.</h1>
            <p>
              Import a PDF or Google Sheet. We’ll find new questions and add
              them to your review queue.
            </p>
          </div>

          <div className="import-source-choices" aria-label="Choose an import source">
            <button
              className={`import-source-choice ${source === "pdf" ? "is-selected" : ""}`}
              type="button"
              aria-pressed={source === "pdf"}
              onClick={() => {
                setSource("pdf");
                setUploadError("");
              }}
              disabled={isUploading}
            >
              <span className="import-source-choice-icon"><FileText size={19} /></span>
              <span>
                <strong>PDF document</strong>
                <small>Upload one PDF file</small>
              </span>
              {source === "pdf" && <CheckCircle2 size={17} />}
            </button>
            <button
              className={`import-source-choice ${source === "sheet" ? "is-selected" : ""}`}
              type="button"
              aria-pressed={source === "sheet"}
              onClick={() => {
                setSource("sheet");
                setUploadError("");
              }}
              disabled={isUploading}
            >
              <span className="import-source-choice-icon"><FileSpreadsheet size={19} /></span>
              <span>
                <strong>Google Sheets</strong>
                <small>Paste a sharing link</small>
              </span>
              {source === "sheet" && <CheckCircle2 size={17} />}
            </button>
          </div>

          {source === "pdf" ? (
            <div className="upload-dropzone">
              <div className="upload-cloud-icon">
                <UploadCloud size={25} />
              </div>
              <h2>{selectedFile ? "PDF ready to import" : "Choose one PDF"}</h2>
              <p>Only one PDF is processed at a time.</p>
              <label className="upload-select-button">
                {selectedFile ? "Choose a different PDF" : "Select PDF"}
                <input
                  type="file"
                  name="sheet"
                  accept=".pdf,application/pdf"
                  disabled={isUploading}
                  onChange={(event) => {
                    setSelectedFile(event.currentTarget.files?.[0] ?? null);
                    setUploadError("");
                  }}
                />
              </label>
              {selectedFile && (
                <div className="selected-import-file" role="status">
                  <FileText size={16} />
                  <span>{selectedFile.name}</span>
                  <CheckCircle2 size={16} />
                </div>
              )}
            </div>
          ) : (
            <div className="upload-dropzone sheet-import-dropzone">
              <div className="upload-cloud-icon">
                <FileSpreadsheet size={25} />
              </div>
              <h2>Connect a Google Sheet</h2>
              <p>Make sure the sheet is shared so it can be read.</p>
              <label className="sheet-url-label" htmlFor="sheet-url">
                Google Sheets link
              </label>
              <input
                id="sheet-url"
                className="sheet-url-input"
                type="url"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={sheetUrl}
                onChange={(event) => {
                  setSheetUrl(event.target.value);
                  setUploadError("");
                }}
                disabled={isUploading}
              />
            </div>
          )}

          {uploadError && (
            <div className="upload-error" role="alert">
              {uploadError}
            </div>
          )}

          {isUploading && (
            <div className="import-progress" role="status" aria-live="polite">
              <div className="import-progress-heading">
                <span>Finding and saving questions</span>
                <strong>{uploadProgress}%</strong>
              </div>
              <div
                className="import-progress-track"
                role="progressbar"
                aria-label="Import progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={uploadProgress}
              >
                <span style={{ width: `${uploadProgress}%` }} />
              </div>
              <small>
                {uploadProgress < 90
                  ? "Reading your source and extracting questions…"
                  : "Saving your questions…"}
              </small>
            </div>
          )}

          <div className="upload-privacy-note">
            <LockKeyhole size={15} />
            <span>
              Questions already in your library won’t be added to the queue
              again.
            </span>
          </div>

          <div className="upload-actions">
            <Link className="upload-back-button" to="/dashboard/import">
              <ArrowLeft size={15} />
              Back
            </Link>
            <button
              className="import-primary-button"
              type="button"
              onClick={() => void startImport()}
              disabled={
                isUploading ||
                (source === "pdf" && !selectedFile) ||
                (source === "sheet" && !sheetUrl.trim())
              }
            >
              {isUploading ? (
                <>
                  <LoaderCircle className="upload-loading-icon" size={16} />
                  Importing…
                </>
              ) : (
                <>
                  Start import
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default ImportUpload;
