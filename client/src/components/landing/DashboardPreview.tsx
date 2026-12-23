import {
  ArrowUpRight,
  Check,
  CircleHelp,
  Clock3,
  Flame,
  Layers3,
  RotateCcw,
  Sparkles,
} from "lucide-react";

const DashboardPreview = () => {
  return (
    <section className="landing-preview-section" aria-label="ReviseHeap preview">
      <div className="landing-preview-frame">
        <div className="preview-topbar">
          <div className="preview-window-dots" aria-hidden="true"><i /><i /><i /></div>
          <div className="preview-brand"><Layers3 size={15} /> ReviseHeap <span>/ Revision Heap</span></div>
          <span className="preview-live"><i /> YOUR WORKSPACE</span>
        </div>
        <div className="preview-content">
          <div className="preview-main">
            <div className="preview-heading">
              <div>
                <span className="preview-kicker">NEXT UP FOR REVIEW</span>
                <h2>Make this one stick.</h2>
              </div>
              <span className="preview-queue-count"><Layers3 size={14} /> Your queue</span>
            </div>
            <article className="preview-question">
              <div className="preview-question-top">
                <span className="preview-difficulty">HARD</span>
                <span className="preview-priority"><Flame size={13} /> High priority</span>
              </div>
              <h3>Trapping Rain Water</h3>
              <p>Revisit the approach. Your past review says this one took a hint.</p>
              <div className="preview-question-footer">
                <span><RotateCcw size={14} /> Revision #2</span>
                <span><Clock3 size={14} /> Ready to revisit</span>
                <span className="preview-open">Open question <ArrowUpRight size={14} /></span>
              </div>
            </article>
            <div className="preview-next-row">
              <span className="preview-next-icon"><CircleHelp size={15} /></span>
              <span><strong>After you solve it</strong><small>Log how it went to shape your next review.</small></span>
              <span className="preview-next-check"><Check size={14} /></span>
            </div>
          </div>
          <aside className="preview-side">
            <div className="preview-side-heading"><span>REVISION SIGNAL</span><Sparkles size={14} /></div>
            <div className="preview-score">Needs a revisit</div>
            <div className="preview-meter"><span /></div>
            <p>Your review history helps bring tougher-to-recall problems forward.</p>
            <div className="preview-side-divider" />
            <div className="preview-side-foot"><span className="preview-side-icon"><RotateCcw size={15} /></span><span><strong>Keep the cycle going</strong><small>One focused review at a time</small></span></div>
          </aside>
        </div>
      </div>
    </section>
  );
};

export default DashboardPreview;