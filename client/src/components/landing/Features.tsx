import {
  FileSpreadsheet,
  MessageSquareText,
  RotateCcw,
  Waves,
} from "lucide-react";

import FeatureCard from "./FeatureCard";

const Features = () => {
  const features = [
    {
      icon: <Waves />,
      label: "01 / PRIORITY REVISION",
      title: "Start with the problems that challenge you.",
      description:
        "The Revision Heap uses your review feedback to surface questions that were harder to solve or harder to remember, so your next session has a clear starting point.",
    },
    {
      icon: <RotateCcw />,
      label: "02 / CYCLE PATTERNS",
      title: "Build a steady pattern-by-pattern habit.",
      description:
        "Create your own topic or pattern cycles, mark progress as you go, and look back at completed cycles to see how your practice is adding up.",
    },
    {
      icon: <FileSpreadsheet />,
      label: "03 / BRING YOUR LIST",
      title: "Import the questions you already collected.",
      description:
        "Bring in a PDF or Google Sheet. New questions land in a review queue first, ready for you to solve and save with the browser extension.",
    },
    {
      icon: <MessageSquareText />,
      label: "04 / YOUR REVIEW STYLE",
      title: "Make the extension feel like yours.",
      description:
        "Customize the solve and revision labels shown in the browser extension, then capture useful feedback while saving problems from LeetCode and GeeksforGeeks.",
    },
  ];

  return (
    <section className="landing-features" id="features">
      <div className="landing-section-container">
        <div className="landing-section-heading">
          <span className="landing-section-kicker">A BETTER WAY TO REVISE</span>
          <h2>Everything you need to <span>remember more.</span></h2>
          <p>From the first save to the next review, keep your practice connected.</p>
        </div>

        <div className="landing-feature-grid">
          {features.map((feature) => (
            <FeatureCard
              key={feature.title}
              icon={feature.icon}
              label={feature.label}
              title={feature.title}
              description={feature.description}
            />
          ))}
        </div>

        <div className="landing-workflow" id="how-it-works">
          <div className="workflow-intro">
            <span className="landing-section-kicker">MADE FOR YOUR FLOW</span>
            <h3>Capture it. Revisit it. Keep moving.</h3>
          </div>
          <div className="workflow-step"><span>01</span><div><strong>Save</strong><small>Collect solved problems with the extension or import your own list.</small></div></div>
          <div className="workflow-step"><span>02</span><div><strong>Reflect</strong><small>Record what was easy, what was tough, and what you want to remember.</small></div></div>
          <div className="workflow-step"><span>03</span><div><strong>Return</strong><small>Use the heap and cycle tracker to make your next session count.</small></div></div>
        </div>
      </div>
    </section>
  );
};

export default Features;