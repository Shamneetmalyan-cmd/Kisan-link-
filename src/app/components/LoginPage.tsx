import { useState, useEffect } from "react";
import { Eye, EyeOff, Lock, Mail, Sprout, UserPlus } from "lucide-react";
import { ApiError, api, jsonBody } from "../lib/api";

interface LoginPageProps {
  onLogin: (email: string, password: string, createAccount: boolean) => Promise<void>;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [phase, setPhase] = useState<"splash" | "login">("splash");
  const [splashOut, setSplashOut] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Keep the intro brief so people can reach the sign-in form quickly.
    const fadeTimer = setTimeout(() => setSplashOut(true), 1250);
    const switchTimer = setTimeout(() => setPhase("login"), 1600);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(switchTimer);
    };
  }, []);

  const submitCredentials = async (submittedEmail: string, submittedPassword: string, createAccount: boolean) => {
    if (isSubmitting) return;
    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      await onLogin(submittedEmail, submittedPassword, createAccount);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in could not be completed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email && password) void submitCredentials(email, password, isSignUp);
  };

  // SVG ring: circumference of r=44 circle = 2π×44 ≈ 276.5
  const RING_C = 276.5;

  return (
    <>
      <style>{`
        .km { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
        .km-serif { font-family: 'Playfair Display', Georgia, serif; }

        /* ── Splash animations ── */
        @keyframes km-logo-drop {
          0%   { opacity: 0; transform: translateY(-28px) scale(0.88); }
          60%  { opacity: 1; transform: translateY(4px) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes km-greet-rise {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes km-ring-fill {
          from { stroke-dashoffset: ${RING_C}; }
          to   { stroke-dashoffset: 0; }
        }
        @keyframes km-dot-pulse {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.3; }
          40%            { transform: scale(1);   opacity: 1; }
        }
        @keyframes km-float {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-11px); }
        }
        @keyframes km-float-b {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50%      { transform: translateY(-15px) rotate(4deg); }
        }
        @keyframes km-particle {
          0%   { opacity: 0; transform: translateY(0) scale(0); }
          20%  { opacity: 1; transform: translateY(-10px) scale(1); }
          100% { opacity: 0; transform: translateY(-60px) scale(0.5); }
        }

        .km-logo-drop  { animation: km-logo-drop 0.75s cubic-bezier(0.34,1.56,0.64,1) 0.1s both; }
        .km-greet-rise { animation: km-greet-rise 0.65s cubic-bezier(0.22,1,0.36,1) 0.65s both; }
        .km-tagline    { animation: km-greet-rise 0.65s cubic-bezier(0.22,1,0.36,1) 0.9s both; }
        .km-ring-anim  { animation: km-ring-fill 1.6s linear 0.1s both; }
        .km-float      { animation: km-float 5s ease-in-out infinite; }
        .km-float-b    { animation: km-float-b 7s ease-in-out infinite 1.2s; }

        .km-dot-1 { animation: km-dot-pulse 1.2s ease-in-out 0s infinite; }
        .km-dot-2 { animation: km-dot-pulse 1.2s ease-in-out 0.2s infinite; }
        .km-dot-3 { animation: km-dot-pulse 1.2s ease-in-out 0.4s infinite; }

        .km-p1 { animation: km-particle 3s ease-out 0.5s infinite; }
        .km-p2 { animation: km-particle 3s ease-out 1.1s infinite; }
        .km-p3 { animation: km-particle 3s ease-out 1.7s infinite; }
        .km-p4 { animation: km-particle 3s ease-out 0.8s infinite; }

        /* ── Splash fade-out ── */
        .km-splash-out {
          animation: km-fade-out 0.35s ease-in forwards;
        }
        @keyframes km-fade-out {
          to { opacity: 0; transform: scale(1.03); }
        }

        /* ── Login card entrance ── */
        @keyframes km-card-in {
          from { opacity: 0; transform: translateY(48px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .km-card-in {
          animation: km-card-in 0.6s cubic-bezier(0.22,1,0.36,1) both;
        }
        @keyframes km-overlay-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        .km-overlay-in {
          animation: km-overlay-in 0.4s ease both;
        }

        /* ── Form field stagger ── */
        .km-f1 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.05s both; }
        .km-f2 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.15s both; }
        .km-f3 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.25s both; }
        .km-f4 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.32s both; }
        .km-f5 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.40s both; }
        .km-f6 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.48s both; }
        .km-f7 { animation: km-greet-rise 0.5s cubic-bezier(0.22,1,0.36,1) 0.56s both; }

        /* ── Inputs ── */
        .km-input {
          width: 100%;
          padding: 0.72rem 1rem 0.72rem 2.7rem;
          background: #f7f3eb;
          border: 1.5px solid rgba(27,67,50,0.12);
          border-radius: 0.85rem;
          color: #1b4332;
          font-size: 0.875rem;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          transition: border-color 0.18s, box-shadow 0.18s, background 0.18s;
        }
        .km-input::placeholder { color: rgba(27,67,50,0.28); }
        .km-input:focus {
          outline: none;
          background: #fff;
          border-color: #2d6a4f;
          box-shadow: 0 0 0 3px rgba(45,106,79,0.13);
        }

        /* ── Buttons ── */
        .km-btn-primary {
          width: 100%;
          padding: 0.85rem 1rem;
          background: #1b4332;
          color: #fdf8f0;
          border: none;
          border-radius: 0.85rem;
          font-weight: 600;
          font-size: 0.9rem;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          cursor: pointer;
          transition: background 0.18s, box-shadow 0.18s, transform 0.1s;
        }
        .km-btn-primary:hover {
          background: #2d6a4f;
          box-shadow: 0 8px 24px rgba(27,67,50,0.22);
        }
        .km-btn-primary:active { transform: scale(0.985); }

        .km-btn-account {
          width: 100%;
          padding: 0.72rem 1rem;
          background: rgba(245,158,11,0.07);
          border: 1.5px solid rgba(245,158,11,0.28);
          color: #92400e;
          border-radius: 0.85rem;
          font-weight: 600;
          font-size: 0.875rem;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          cursor: pointer;
          transition: background 0.18s, border-color 0.18s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
        }
        .km-btn-account:hover {
          background: rgba(245,158,11,0.13);
          border-color: rgba(245,158,11,0.45);
        }

        .km-btn-google {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          padding: 0.72rem 1rem;
          background: #fff;
          border: 1.5px solid rgba(27,67,50,0.11);
          border-radius: 0.85rem;
          font-weight: 500;
          font-size: 0.875rem;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          color: #374151;
          cursor: pointer;
          transition: background 0.18s, border-color 0.18s, box-shadow 0.18s;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05);
        }
        .km-btn-google:hover {
          background: #f9fafb;
          border-color: rgba(27,67,50,0.2);
          box-shadow: 0 2px 8px rgba(0,0,0,0.07);
        }
      `}</style>

      {/* ══ FULL-SCREEN WRAPPER ══ */}
      <div
        className="km"
        style={{
          minHeight: "100svh",
          background: "linear-gradient(145deg,#1b4332 0%,#2d6a4f 50%,#1b4332 100%)",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Ambient blobs */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 70% 55% at 80% 15%, rgba(245,158,11,0.14) 0%, transparent 60%)"
        }} />
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 60% 50% at 10% 90%, rgba(0,0,0,0.28) 0%, transparent 55%)"
        }} />

        {/* Dot grid */}
        <div style={{
          position: "absolute", inset: 0, opacity: 0.04, pointerEvents: "none",
          backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }} />

        {/* Decorative rings */}
        <div style={{
          position: "absolute", right: "-140px", top: "50%", transform: "translateY(-50%)",
          width: 520, height: 520, borderRadius: "50%",
          border: "1px solid rgba(255,255,255,0.05)", pointerEvents: "none"
        }} />
        <div style={{
          position: "absolute", right: "-80px", top: "50%", transform: "translateY(-50%)",
          width: 360, height: 360, borderRadius: "50%",
          border: "1px solid rgba(255,255,255,0.05)", pointerEvents: "none"
        }} />

        {/* Floating SVG wheat (always visible, behind everything) */}
        <div
          className="km-float"
          style={{ position: "absolute", left: "4%", bottom: "8%", opacity: 0.18, pointerEvents: "none" }}
        >
          <svg viewBox="0 0 80 160" width="60" fill="none">
            <line x1="40" y1="155" x2="38" y2="40" stroke="#86efac" strokeWidth="2.5" />
            <ellipse cx="37" cy="34" rx="7" ry="14" fill="#fcd34d" transform="rotate(-5,37,34)" />
            <ellipse cx="29" cy="30" rx="5.5" ry="11" fill="#fde68a" transform="rotate(-18,29,30)" />
            <ellipse cx="45" cy="31" rx="5.5" ry="11" fill="#fbbf24" transform="rotate(10,45,31)" />
            <line x1="38" y1="90" x2="24" y2="72" stroke="#86efac" strokeWidth="1.8" />
          </svg>
        </div>
        <div
          className="km-float-b"
          style={{ position: "absolute", right: "3%", top: "15%", opacity: 0.15, pointerEvents: "none" }}
        >
          <svg viewBox="0 0 80 160" width="50" fill="none">
            <line x1="40" y1="155" x2="42" y2="38" stroke="#86efac" strokeWidth="2.5" />
            <ellipse cx="43" cy="32" rx="7" ry="14" fill="#fcd34d" transform="rotate(4,43,32)" />
            <ellipse cx="51" cy="29" rx="5.5" ry="11" fill="#fde68a" transform="rotate(15,51,29)" />
            <ellipse cx="35" cy="30" rx="5.5" ry="11" fill="#fbbf24" transform="rotate(-7,35,30)" />
          </svg>
        </div>
        <div
          className="km-float"
          style={{ position: "absolute", left: "18%", top: "6%", opacity: 0.12, pointerEvents: "none" }}
        >
          <svg viewBox="0 0 40 40" width="36" fill="none">
            <circle cx="20" cy="20" r="14" fill="rgba(251,191,36,0.15)" />
            {[0,45,90,135,180,225,270,315].map((d) => {
              const r2 = (d * Math.PI) / 180;
              return <ellipse key={d} cx={20 + Math.cos(r2) * 14} cy={20 + Math.sin(r2) * 14}
                rx="5" ry="3.5" fill="#fbbf24" transform={`rotate(${d},${20+Math.cos(r2)*14},${20+Math.sin(r2)*14})`} opacity="0.7" />;
            })}
            <circle cx="20" cy="20" r="7" fill="#f59e0b" />
          </svg>
        </div>

        {/* Rising particles */}
        <div className="km-p1" style={{ position: "absolute", left: "28%", bottom: "22%", width: 6, height: 6, borderRadius: "50%", background: "rgba(251,191,36,0.6)", pointerEvents: "none" }} />
        <div className="km-p2" style={{ position: "absolute", left: "52%", bottom: "18%", width: 5, height: 5, borderRadius: "50%", background: "rgba(134,239,172,0.5)", pointerEvents: "none" }} />
        <div className="km-p3" style={{ position: "absolute", left: "70%", bottom: "28%", width: 4, height: 4, borderRadius: "50%", background: "rgba(251,191,36,0.5)", pointerEvents: "none" }} />
        <div className="km-p4" style={{ position: "absolute", left: "38%", bottom: "32%", width: 5, height: 5, borderRadius: "50%", background: "rgba(134,239,172,0.45)", pointerEvents: "none" }} />


        {/* ══ PHASE 1: SPLASH ══ */}
        {phase === "splash" && (
          <div
            className={splashOut ? "km-splash-out" : ""}
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "1.5rem",
              padding: "2rem",
              textAlign: "center",
            }}
          >
            {/* Logo mark */}
            <div className="km-logo-drop" style={{ position: "relative" }}>
              <div style={{
                width: 72, height: 72,
                borderRadius: "1.4rem",
                background: "rgba(245,158,11,0.18)",
                border: "1.5px solid rgba(245,158,11,0.38)",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 0 32px rgba(245,158,11,0.18)",
              }}>
                <Sprout style={{ width: 36, height: 36, color: "#fbbf24" }} />
              </div>
            </div>

            {/* Brand name */}
            <div className="km-greet-rise" style={{ lineHeight: 1 }}>
              <h1
                className="km-serif"
                style={{ color: "#fff", fontSize: "clamp(2.4rem, 6vw, 3.4rem)", fontWeight: 700, letterSpacing: "0.01em" }}
              >
                KisanMilan
              </h1>
              <p style={{ color: "rgba(251,191,36,0.7)", fontSize: "0.78rem", letterSpacing: "0.22em", marginTop: "0.35rem", fontWeight: 300 }}>
                किसान मिलन
              </p>
            </div>

            {/* Greeting */}
            <div className="km-tagline" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.4rem" }}>
              <p style={{ color: "rgba(187,247,208,0.9)", fontSize: "clamp(1rem, 2.5vw, 1.2rem)", fontWeight: 500 }}>
                नमस्ते, किसान मित्र! 🙏
              </p>
              <p style={{ color: "rgba(187,247,208,0.5)", fontSize: "0.85rem", maxWidth: 340, lineHeight: 1.6 }}>
                {"India's home for farmers — connect, learn, and grow together."}
              </p>
            </div>

            {/* Loading ring + dots */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", marginTop: "0.5rem" }}>
              <svg width="100" height="100" viewBox="0 0 100 100" style={{ transform: "rotate(-90deg)" }}>
                {/* Track */}
                <circle cx="50" cy="50" r="44"
                  fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
                {/* Fill */}
                <circle
                  cx="50" cy="50" r="44"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={RING_C}
                  strokeDashoffset={RING_C}
                  className="km-ring-anim"
                />
                {/* Inner icon — straight SVG text won't rotate with parent, so use foreignObject trick via g */}
              </svg>

              {/* Dots below ring */}
              <div style={{ display: "flex", gap: "0.45rem", marginTop: "-0.25rem" }}>
                <div className="km-dot-1" style={{ width: 7, height: 7, borderRadius: "50%", background: "rgba(251,191,36,0.7)" }} />
                <div className="km-dot-2" style={{ width: 7, height: 7, borderRadius: "50%", background: "rgba(251,191,36,0.7)" }} />
                <div className="km-dot-3" style={{ width: 7, height: 7, borderRadius: "50%", background: "rgba(251,191,36,0.7)" }} />
              </div>

              <p style={{ color: "rgba(187,247,208,0.4)", fontSize: "0.75rem", letterSpacing: "0.08em" }}>
                Loading your farm...
              </p>
            </div>

            {/* Bottom stats row */}
            <div
              className="km-tagline"
              style={{
                display: "flex", gap: "1.5rem",
                marginTop: "1rem",
                padding: "1rem 2rem",
                borderRadius: "1.2rem",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.09)",
              }}
            >
              {[
                { n: "Learn", l: "from farmers" },
                { n: "Share", l: "farm knowledge" },
                { n: "Grow", l: "together" },
              ].map((s) => (
                <div key={s.l} style={{ textAlign: "center" }}>
                  <p className="km-serif" style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700, lineHeight: 1 }}>{s.n}</p>
                  <p style={{ color: "rgba(187,247,208,0.5)", fontSize: "0.7rem", marginTop: "0.25rem" }}>{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        )}


        {/* ══ PHASE 2: LOGIN CARD ══ */}
        {phase === "login" && (
          <>
            {/* Backdrop overlay */}
            <div
              className="km-overlay-in"
              style={{
                position: "absolute", inset: 0,
                background: "rgba(0,0,0,0.45)",
                backdropFilter: "blur(6px)",
                WebkitBackdropFilter: "blur(6px)",
              }}
            />

            {/* Login card */}
            <div
              className="km-card-in"
              style={{
                position: "relative",
                zIndex: 10,
                width: "100%",
                maxWidth: 420,
                margin: "1rem",
                background: "#fdf8f0",
                borderRadius: "1.5rem",
                padding: "2.25rem 2rem 2rem",
                boxShadow: "0 24px 80px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.06)",
              }}
            >
              {/* Card logo */}
              <div className="km-f1" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.6rem", marginBottom: "1.5rem" }}>
                <div style={{
                  width: 34, height: 34, borderRadius: "0.7rem",
                  background: "#1b4332",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <Sprout style={{ width: 18, height: 18, color: "#fbbf24" }} />
                </div>
                <span className="km-serif" style={{ color: "#1b4332", fontSize: "1.3rem", fontWeight: 700 }}>KisanMilan</span>
              </div>

              {showForgotPassword ? (
                <ForgotPasswordPanel
                  initialIdentifier={email}
                  onBack={(value) => { setEmail(value); setShowForgotPassword(false); setError(""); }}
                  onComplete={(value) => {
                    setEmail(value);
                    setPassword("");
                    setShowForgotPassword(false);
                    setError("");
                    setNotice("Password updated. Sign in with your new password.");
                  }}
                />
              ) : (
                <>
              {/* Heading */}
              <div className="km-f2" style={{ textAlign: "center", marginBottom: "1.6rem" }}>
                <h2 className="km-serif" style={{ color: "#1b4332", fontSize: "1.55rem", fontWeight: 700, lineHeight: 1.25 }}>
                  {isSignUp ? "Join the community" : "Welcome back"}
                </h2>
                <p style={{ color: "rgba(27,67,50,0.5)", fontSize: "0.83rem", marginTop: "0.35rem" }}>
                  {isSignUp
                    ? "Create your account to connect with farmers"
                    : "Sign in to your KisanMilan account"}
                </p>
              </div>

              {/* Error */}
              {notice && (
                <div role="status" style={{ marginBottom: "1rem", padding: "0.65rem 0.85rem", background: "rgba(45,106,79,0.08)", border: "1px solid rgba(45,106,79,0.2)", borderRadius: "0.75rem", color: "#1b4332", fontSize: "0.8rem" }}>
                  {notice}
                </div>
              )}
              {error && (
                <div style={{
                  marginBottom: "1rem", padding: "0.65rem 0.85rem",
                  background: "rgba(212,24,61,0.07)", border: "1px solid rgba(212,24,61,0.18)",
                  borderRadius: "0.75rem", color: "#9b1c1c", fontSize: "0.8rem",
                }}>
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                {/* Email */}
                <div className="km-f3">
                  <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#1b4332", marginBottom: "0.4rem" }}>
                    {isSignUp ? "Email address" : "Email or username"}
                  </label>
                  <div style={{ position: "relative" }}>
                    <Mail style={{ position: "absolute", left: "0.85rem", top: "50%", transform: "translateY(-50%)", width: 15, height: 15, color: "rgba(27,67,50,0.35)" }} />
                    <input
                      type={isSignUp ? "email" : "text"} value={email} autoComplete={isSignUp ? "email" : "username"}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isSignUp ? "you@example.com" : "Email or username"}
                      className="km-input" required
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="km-f4">
                  <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#1b4332", marginBottom: "0.4rem" }}>
                    Password
                  </label>
                  <div style={{ position: "relative" }}>
                    <Lock style={{ position: "absolute", left: "0.85rem", top: "50%", transform: "translateY(-50%)", width: 15, height: 15, color: "rgba(27,67,50,0.35)" }} />
                    <input
                      type={showPassword ? "text" : "password"} value={password}
                      autoComplete={isSignUp ? "new-password" : "current-password"}
                      minLength={isSignUp ? 8 : undefined}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="km-input" style={{ paddingRight: "2.8rem" }} required
                    />
                    <button
                      type="button" onClick={() => setShowPassword(!showPassword)}
                      style={{ position: "absolute", right: "0.85rem", top: "50%", transform: "translateY(-50%)", color: "rgba(27,67,50,0.35)", background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex" }}
                    >
                      {showPassword ? <EyeOff style={{ width: 15, height: 15 }} /> : <Eye style={{ width: 15, height: 15 }} />}
                    </button>
                  </div>
                </div>

                {/* Remember / Forgot */}
                {!isSignUp && (
                  <div className="km-f4" style={{ display: "flex", justifyContent: "flex-end", fontSize: "0.78rem" }}>
                    <button
                      type="button"
                      onClick={() => { setNotice(""); setError(""); setShowForgotPassword(true); }}
                      style={{ color: "#2d6a4f", fontWeight: 700, background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: "inherit" }}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {/* Submit */}
                <div className="km-f5" style={{ paddingTop: "0.2rem" }}>
                  <button type="submit" className="km-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? "Please wait..." : isSignUp ? "Create Account" : "Sign In"}
                  </button>
                </div>
              </form>

              {/* Create account shortcut */}
              {!isSignUp && (
                <div className="km-f5" style={{ marginTop: "0.6rem" }}>
                  <button type="button" onClick={() => { setIsSignUp(true); setError(""); }} className="km-btn-account">
                    <UserPlus size={17} aria-hidden="true" /><span>Create Account</span>
                  </button>
                </div>
              )}

              {/* Return to sign in from signup */}
              {isSignUp && <p className="km-f7" style={{ textAlign: "center", fontSize: "0.8rem", color: "rgba(27,67,50,0.5)", marginTop: "1.1rem" }}>
                Already have an account?{" "}
                <button
                  onClick={() => { setIsSignUp(false); setError(""); }}
                  style={{ color: "#1b4332", fontWeight: 700, background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: "inherit" }}
                >
                  Sign In
                </button>
              </p>}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}

interface ForgotPasswordPanelProps {
  initialIdentifier: string;
  onBack: (identifier: string) => void;
  onComplete: (identifier: string) => void;
}

function ForgotPasswordPanel({ initialIdentifier, onBack, onComplete }: ForgotPasswordPanelProps) {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const sendCode = async () => {
    if (isSubmitting) return;
    setError("");
    setMessage("");
    setIsSubmitting(true);
    try {
      const result = await api<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: jsonBody({ identifier }),
      });
      setSent(true);
      setCode("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage(result.message);
      setResendIn(60);
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 401
        ? "The API server is still on an older version. Stop the running dev server and restart it."
        : cause instanceof Error ? cause.message : "We could not send a reset code. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (newPassword !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    setError("");
    setMessage("");
    setIsSubmitting(true);
    try {
      await api<{ ok: boolean }>("/auth/reset-password", {
        method: "POST",
        body: jsonBody({ identifier, code, newPassword }),
      });
      onComplete(identifier);
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 401
        ? "The API server is still on an older version. Stop the running dev server and restart it."
        : cause instanceof Error ? cause.message : "We could not reset your password. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div style={{ textAlign: "center", marginBottom: "1.4rem" }}>
        <h2 className="km-serif" style={{ color: "#1b4332", fontSize: "1.55rem", fontWeight: 700, lineHeight: 1.25 }}>
          Reset your password
        </h2>
        <p style={{ color: "rgba(27,67,50,0.58)", fontSize: "0.83rem", marginTop: "0.4rem" }}>
          {sent ? "Enter the 6-digit code sent to your account email, then choose a new password." : "We’ll send a code to the email connected to your account."}
        </p>
      </div>

      {message && <div role="status" style={{ marginBottom: "1rem", padding: "0.65rem 0.85rem", background: "rgba(45,106,79,0.08)", border: "1px solid rgba(45,106,79,0.2)", borderRadius: "0.75rem", color: "#1b4332", fontSize: "0.8rem" }}>{message}</div>}
      {error && <div role="alert" style={{ marginBottom: "1rem", padding: "0.65rem 0.85rem", background: "rgba(212,24,61,0.07)", border: "1px solid rgba(212,24,61,0.18)", borderRadius: "0.75rem", color: "#9b1c1c", fontSize: "0.8rem" }}>{error}</div>}

      {!sent ? (
        <form onSubmit={(event) => { event.preventDefault(); void sendCode(); }} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#1b4332" }}>
            Email or username
            <input className="km-input" type="text" autoComplete="username" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="Email or username" style={{ display: "block", marginTop: "0.4rem", paddingLeft: "1rem" }} />
            <span style={{ display: "block", marginTop: "0.35rem", fontSize: "0.72rem", fontWeight: 400, color: "rgba(27,67,50,0.58)" }}>Username means the part before @ in your email, or your unique profile name.</span>
          </label>
          <button type="submit" className="km-btn-primary" disabled={isSubmitting}>{isSubmitting ? "Sending code..." : "Send reset code"}</button>
        </form>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "0.8rem", fontSize: "0.82rem", color: "rgba(27,67,50,0.68)" }}>
            <span>{identifier}</span>
            <button type="button" onClick={() => { setSent(false); setError(""); setMessage(""); }} style={{ color: "#2d6a4f", fontWeight: 700, background: "none", border: "none", cursor: "pointer", padding: 0, whiteSpace: "nowrap" }}>Change email or username</button>
          </div>
          <form onSubmit={(event) => void resetPassword(event)} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#1b4332" }}>
              Email code
              <input className="km-input" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" style={{ display: "block", marginTop: "0.4rem", paddingLeft: "1rem", letterSpacing: "0.2rem" }} />
            </label>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#1b4332" }}>
              New password
              <input className="km-input" type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="At least 12 characters" style={{ display: "block", marginTop: "0.4rem", paddingLeft: "1rem" }} />
            </label>
            <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 600, color: "#1b4332" }}>
              Confirm new password
              <input className="km-input" type="password" autoComplete="new-password" minLength={12} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the new password again" style={{ display: "block", marginTop: "0.4rem", paddingLeft: "1rem" }} />
            </label>
            <button type="submit" className="km-btn-primary" disabled={isSubmitting}>{isSubmitting ? "Updating password..." : "Set new password"}</button>
          </form>
          <button type="button" onClick={() => void sendCode()} disabled={isSubmitting || resendIn > 0} style={{ display: "block", margin: "0.8rem auto 0", color: "#2d6a4f", fontWeight: 700, background: "none", border: "none", cursor: resendIn > 0 ? "default" : "pointer", opacity: resendIn > 0 ? 0.6 : 1 }}>
            {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
          </button>
        </>
      )}

      <button type="button" onClick={() => onBack(identifier)} style={{ display: "block", margin: "1rem auto 0", color: "rgba(27,67,50,0.7)", background: "none", border: "none", cursor: "pointer", fontSize: "0.82rem" }}>
        Back to sign in
      </button>
    </>
  );
}
