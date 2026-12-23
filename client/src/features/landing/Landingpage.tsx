import Hero from "../../components/landing/Hero";
import DashboardPreview from "../../components/landing/DashboardPreview";
import Features from "../../components/landing/Features";
import CTA from "../../components/landing/CTA";
import Footer from "../../components/landing/Footer";
import Navbar from "../../components/landing/Navbar";
import "./Landing.css";

const LandingPage = () => {
  return (
    <main className="landing-page min-h-screen overflow-hidden bg-zinc-950 text-white">
      <div className="landing-ambient" aria-hidden="true" />
      <Navbar />
      <Hero />
      <DashboardPreview />
      <Features />
      <CTA />
      <Footer />
    </main>
  );
};

export default LandingPage;
