import type { ReactNode } from "react";

interface FeatureCardProps {
  icon: ReactNode;
  label: string;
  title: string;
  description: string;
}

const FeatureCard = ({
  icon,
  label,
  title,
  description,
}: FeatureCardProps) => {
  return (
    <article className="landing-feature-card">
      <div className="landing-feature-card-top">
        <div className="landing-feature-icon">
        {icon}
        </div>
        <span>{label}</span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <span className="landing-feature-line" aria-hidden="true" />
    </article>
  );
};

export default FeatureCard;