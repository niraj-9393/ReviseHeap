import { ArrowDown, Sparkles } from "lucide-react";
import AuthButtons from "../auth/AuthButtons";

const Hero = () => {
  return (
    <section className="landing-hero">
      <div className="landing-hero-copy">
        <div className="landing-eyebrow">
          <Sparkles size={14} />
          Your progress, remembered
        </div>
        <h1>
          Keep every solution.
          <span> Revisit what matters.</span>
        </h1>
        <p>
          Turn solved problems into lasting knowledge. ReviseHeap brings your
          toughest questions, study patterns, and review notes into one focused
          workspace.
        </p>
        <div className="landing-hero-actions">
          <AuthButtons />
        </div>
        <a className="landing-scroll-link" href="#features">
          Explore the workspace <ArrowDown size={14} />
        </a>
      </div>
      <div className="landing-hero-aside" aria-hidden="true">
        <span className="hero-orbit hero-orbit-one" />
        <span className="hero-orbit hero-orbit-two" />
        <div className="hero-aside-card">
          <span className="hero-aside-icon"><Sparkles size={17} /></span>
          <div>
            <strong>Make every review count</strong>
            <span>Build recall, one revisit at a time.</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;