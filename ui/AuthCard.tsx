import React, { useEffect, useState } from "react";
import { useAuth } from "../react.tsx";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
    </svg>
  );
}

export function AuthCard() {
  const { api, login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState(() => new URLSearchParams(window.location.search).get("error") ?? "");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!avatar) return setPreviewUrl("");
    const url = URL.createObjectURL(avatar);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);

  function handleGoogleAuth() {
    window.location.href = `${api}/auth/google`;
  }

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      await login(loginEmail, loginPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    }
  }

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      await register({ name: regName, email: regEmail, password: regPassword, avatar });
      setIsRegister(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    }
  }

  const switchMode = (next: boolean) => {
    setError("");
    setIsRegister(next);
  };

  return (
    <main className={`auth-card${isRegister ? " is-register" : ""}`}>
      <section className="form-panel form-login" aria-label="Login">
        <form onSubmit={handleLogin}>
          <h1>Welcome back</h1>
          <p className="subtitle">Sign in to continue to your account.</p>

          <div className="field">
            <label htmlFor="loginEmail">Email</label>
            <input
              type="email"
              id="loginEmail"
              autoComplete="email"
              placeholder="you@example.com"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="loginPassword">Password</label>
            <input
              type="password"
              id="loginPassword"
              autoComplete="current-password"
              placeholder="••••••••"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
            />
          </div>

          {!isRegister && error && <p className="subtitle" style={{ color: "#ff6b6b" }}>{error}</p>}

          <button type="submit" className="btn-primary">Sign In</button>
          <div className="divider"><span>or</span></div>
          <button type="button" onClick={handleGoogleAuth} className="btn-google">
            <GoogleIcon />
            Continue with Google
          </button>
          <p className="mobile-switch">
            New here?{" "}
            <button type="button" className="link-btn" onClick={() => switchMode(true)}>
              Create account
            </button>
          </p>
        </form>
      </section>

      <section className="form-panel form-register" aria-label="Register">
        <form onSubmit={handleRegister}>
          <h1>Create account</h1>
          <p className="subtitle">Get started in a few seconds.</p>

          <div className="field">
            <label htmlFor="regName">Full Name</label>
            <input
              type="text"
              id="regName"
              autoComplete="name"
              placeholder="Alex Rivera"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="regEmail">Email</label>
            <input
              type="email"
              id="regEmail"
              autoComplete="email"
              placeholder="you@example.com"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="regPassword">Password</label>
            <input
              type="password"
              id="regPassword"
              autoComplete="new-password"
              placeholder="••••••••"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="userImage">Profile image</label>
            <div className="image-upload">
              <input
                type="file"
                id="userImage"
                accept="image/*"
                onChange={(e) => setAvatar(e.target.files?.[0] ?? null)}
              />
              {previewUrl && (
                <img id="preview" src={previewUrl} alt="Image preview" style={{ display: "block" }} />
              )}
            </div>
          </div>

          {isRegister && error && <p className="subtitle" style={{ color: "#ff6b6b" }}>{error}</p>}

          <button type="submit" className="btn-primary">Sign Up</button>
          <div className="divider"><span>or</span></div>
          <button type="button" onClick={handleGoogleAuth} className="btn-google">
            <GoogleIcon />
            Sign up with Google
          </button>
          <p className="mobile-switch">
            Already have an account?{" "}
            <button type="button" className="link-btn" onClick={() => switchMode(false)}>
              Sign in
            </button>
          </p>
        </form>
      </section>

      <div className="overlay-track" aria-hidden="true">
        <div className="overlay-inner">
          <div className="overlay-pane overlay-left">
            <h2>Already a member?</h2>
            <p>Sign in with your email and password to pick up where you left off.</p>
            <button type="button" className="btn-ghost" onClick={() => switchMode(false)}>
              Sign In
            </button>
          </div>
          <div className="overlay-pane overlay-right">
            <h2>New around here?</h2>
            <p>Create an account and explore everything waiting for you.</p>
            <button type="button" className="btn-ghost" onClick={() => switchMode(true)}>
              Sign Up
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
