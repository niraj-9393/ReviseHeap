import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileSpreadsheet,
  FileText,
  Globe,
  Layers3,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/landing/Navbar";
import "./ImportFlow.css";

const ImportConsent = () => {
  const [accepted, setAccepted] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <Navbar />
      <main className="import-page">
        <Link className="import-back-link" to="/dashboard">
          <ArrowLeft size={15} />
          Back to dashboard
        </Link>

        <section className="import-card consent-card">
          <div className="import-heading">
            <div className="import-icon">
              <ShieldCheck size={23} />
            </div>
            <div className="import-eyebrow">BEFORE YOU IMPORT</div>
            <h1>Your questions stay yours.</h1>
            <p>
              Here’s what happens to your questions when you bring them into
              ReviseHeap.
            </p>
          </div>

          <div className="source-list" aria-label="Supported import sources">
            <div className="source-item">
              <span className="source-icon"><FileText size={17} /></span>
              <span>PDF documents</span>
            </div>
            <div className="source-item">
              <span className="source-icon"><FileSpreadsheet size={17} /></span>
              <span>Google Sheets</span>
            </div>
            <div className="source-item">
              <span className="source-icon"><Globe size={17} /></span>
              <span>Chrome Extension</span>
              <small>LeetCode &amp; GeeksforGeeks</small>
            </div>
          </div>

          <div className="workflow-list">
            <div className="workflow-item">
              <span className="workflow-number">01</span>
              <div>
                <h2>Your new questions go to a review queue</h2>
                <p>
                  Questions that are already in your library are skipped. New
                  questions wait in your queue until you solve and review them
                  with the browser extension.
                </p>
              </div>
            </div>
            <div className="workflow-item">
              <span className="workflow-number">02</span>
              <div>
                <h2>Only the extension adds questions to your library</h2>
                <p>
                  Open a question on its platform, solve it, and submit your
                  review through the browser extension. The import queue itself
                  never adds questions to your library.
                </p>
              </div>
            </div>
            <div className="workflow-item">
              <span className="workflow-number">03</span>
              <div>
                <h2>Your queue stays up to date</h2>
                <p>
                  After the extension successfully saves your solved question
                  or review, it leaves the queue. The dashboard hides the queue
                  link when you’re all caught up.
                </p>
              </div>
            </div>
          </div>

          <label className="consent-checkbox">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <span className="custom-checkbox" aria-hidden="true">
              {accepted && <Check size={13} />}
            </span>
            <span>
              I understand how my imported questions are saved and added to
              Revision Heap.
            </span>
          </label>

          <div className="consent-actions">
            <button
              className="import-primary-button"
              type="button"
              disabled={!accepted}
              onClick={() =>
                navigate("/dashboard/import/upload", {
                  state: { consentAccepted: true },
                })
              }
            >
              Continue to upload
              <ArrowRight size={16} />
            </button>
            <span className="consent-required">Consent is required to continue</span>
          </div>
        </section>

        <div className="import-footnote">
          <Layers3 size={14} />
          Your dashboard is the home for every question you import.
        </div>
      </main>
    </div>
  );
};

export default ImportConsent;
