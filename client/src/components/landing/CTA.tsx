import AuthButtons from "../auth/AuthButtons";
import { ArrowUpRight, Sparkles } from "lucide-react";

const CTA = () => {
  return (
    <section className="landing-cta" id="get-started">
      <div className="landing-cta-card">
        <span className="landing-cta-sparkle"><Sparkles size={17} /></span>
        <span className="landing-section-kicker">YOUR NEXT REVIEW STARTS HERE</span>
        <h2>Make the work you’ve done <span>stay with you.</span></h2>
        <p>Give every solved problem a place in your learning journey.</p>
        <div className="landing-cta-actions">
          <AuthButtons />
        </div>
        <a className="landing-cta-dashboard" href="#features">See what you can do <ArrowUpRight size={14} /></a>
      </div>
    </section>
  );
};

export default CTA;