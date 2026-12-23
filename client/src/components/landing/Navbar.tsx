
import { useState } from "react";
import { BrainCircuit, ChevronDown, LogOut, User } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { authClient } from "../../lib/auth-client";

const Navbar = () => {
  const [showProfile, setShowProfile] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const { pathname } = useLocation();
  const user = session?.user;
  const handleLogout = async () => {
    await authClient.signOut();
    setShowProfile(false);
  };

  return (
    <header className="landing-header">
      <nav className="landing-nav" aria-label="Main navigation">
        <Link to="/" className="landing-brand" aria-label="ReviseHeap home">
          <span className="landing-brand-mark"><BrainCircuit size={20} /></span>
          <span>Revise<span className="landing-brand-accent">Heap</span></span>
        </Link>

        {pathname === "/" && (
          <div className="landing-nav-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
          </div>
        )}

        {!isPending && (
          <div className="landing-nav-actions">
            {user ? (
              <>
                <Link to="/dashboard" className="landing-nav-button">Dashboard</Link>
                <div className="relative">
                  <button
                    onClick={() => setShowProfile((prev) => !prev)}
                    className="landing-profile-button"
                    aria-expanded={showProfile}
                    aria-label="Open profile menu"
                  >
                    <span className="landing-avatar">
                      {user.name?.charAt(0).toUpperCase() || <User size={16} />}
                    </span>
                    <span className="hidden text-sm font-medium sm:block">{user.name}</span>
                    <ChevronDown size={16} className={`transition-transform ${showProfile ? "rotate-180" : ""}`} />
                  </button>
                  {showProfile && (
                    <div className="landing-profile-menu">
                      <div className="landing-profile-info">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                      <button onClick={handleLogout} className="landing-logout">
                        <LogOut size={17} />
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="landing-signin">Sign in</Link>
                <Link to="/signup" className="landing-nav-cta">Get started <span aria-hidden="true">↗</span></Link>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
};

export default Navbar;
