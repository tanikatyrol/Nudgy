import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  BellRing,
  CalendarClock,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  authenticateUser,
  authenticateWithGoogle,
  fetchAuthConfig,
  getLocalGoogleClientId,
  getRegisteredUsers,
  hasLegacyUnsavedData,
  loadGoogleIdentityScript,
  registerUser,
  saveLocalGoogleClientId,
} from '../utils/authUtils';

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function AuthScreen({ theme, onToggleTheme, onAuthenticated }) {
  const savedUsers = getRegisteredUsers();
  const hasLegacy = hasLegacyUnsavedData();

  const [mode, setMode] = useState(savedUsers.length > 0 ? 'signin' : 'signup'); // 'signin' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState(savedUsers[0]?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [starterMode, setStarterMode] = useState(hasLegacy ? 'legacy' : 'guided');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [googleClientId, setGoogleClientId] = useState(() => getLocalGoogleClientId() || '');
  const [showGoogleSetup, setShowGoogleSetup] = useState(false);
  const [clientIdDraft, setClientIdDraft] = useState('');

  useEffect(() => {
    let active = true;
    loadGoogleIdentityScript().catch(() => {});
    fetchAuthConfig().then((cfg) => {
      if (active && cfg?.googleClientId) {
        setGoogleClientId(cfg.googleClientId);
        setShowGoogleSetup(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        const result = await authenticateUser({ email, password, remember });
        onAuthenticated(
          result.user,
          result.workspace,
          `Welcome back, ${result.user.name}!`
        );
      } else {
        const result = await registerUser({
          name,
          email,
          password,
          starterMode,
          remember,
        });
        onAuthenticated(
          result.user,
          result.workspace,
          `Account created! Welcome, ${result.user.name}.`
        );
      }
    } catch (err) {
      setError(err?.message || 'Could not complete sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function runGoogleFlow(activeClientId) {
    setError('');
    setGoogleBusy(true);
    try {
      const result = await authenticateWithGoogle({
        clientId: activeClientId,
        starterMode,
        remember,
      });
      onAuthenticated(
        result.user,
        result.workspace,
        result.isNewUser
          ? `Google account connected! Welcome, ${result.user.name}.`
          : `Welcome back, ${result.user.name}!`
      );
    } catch (err) {
      setError(err?.message || 'Could not complete Google sign-in.');
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleGoogleClick() {
    setError('');
    let activeId = googleClientId;
    if (!activeId) {
      setGoogleBusy(true);
      const cfg = await fetchAuthConfig();
      setGoogleBusy(false);
      if (cfg?.googleClientId) {
        activeId = cfg.googleClientId;
        setGoogleClientId(activeId);
        setShowGoogleSetup(false);
      }
    }
    if (!activeId) {
      setShowGoogleSetup(true);
      return;
    }
    runGoogleFlow(activeId);
  }

  function handleSaveAndConnectClientId(e) {
    e.preventDefault();
    const trimmed = clientIdDraft.trim();
    if (!trimmed.includes('.apps.googleusercontent.com')) {
      setError('Please enter a valid Google OAuth Client ID ending in .apps.googleusercontent.com');
      return;
    }
    saveLocalGoogleClientId(trimmed);
    setGoogleClientId(trimmed);
    setShowGoogleSetup(false);
    runGoogleFlow(trimmed);
  }

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://nudgy-wheat.vercel.app';

  return (
    <div className="auth-page">
      <div className="auth-shell">
        {/* Left Teal Brand & Feature Showcase */}
        <section className="auth-showcase">
          <div className="auth-showcase-glow" aria-hidden="true" />
          <div className="auth-brand">
            <div className="auth-logo-mark">N</div>
            <div>
              <strong>
                Nudgy<span>.</span>
              </strong>
              <small>Salary &amp; Monthly Payment Assistant</small>
            </div>
          </div>

          <div className="auth-hero-copy">
            <span className="auth-pill">
              <Sparkles size={13} /> PERSONAL FINTECH WORKSPACE
            </span>
            <h1>Never miss a bill. Know exactly what&rsquo;s left after payday.</h1>
            <p>
              Sign in with Google or email to save your monthly salary schedule, recurring
              MYR commitments, payment statuses, and custom reminders directly to your account.
            </p>
          </div>

          <div className="auth-feature-list">
            <div className="auth-feature-item">
              <div className="auth-feat-icon">
                <CalendarClock size={18} />
              </div>
              <div>
                <strong>Automatic Payday Countdown</strong>
                <span>Track exact days to payday &amp; bills due before salary lands.</span>
              </div>
            </div>

            <div className="auth-feature-item">
              <div className="auth-feat-icon">
                <BellRing size={18} />
              </div>
              <div>
                <strong>Smart 3-Day, 1-Day &amp; Due-Date Reminders</strong>
                <span>Clear overdue highlights and one-click Mark as Paid tracking.</span>
              </div>
            </div>

            <div className="auth-feature-item">
              <div className="auth-feat-icon">
                <ShieldCheck size={18} />
              </div>
              <div>
                <strong>Personal Account Storage</strong>
                <span>Your salary, bills, and payment history stay saved to your login.</span>
              </div>
            </div>
          </div>

          <div className="auth-showcase-foot">
            <span>MYR (RM) Default · Light &amp; Dark Mode · Mobile Ready</span>
          </div>
        </section>

        {/* Right Sign In / Create Account Form Panel */}
        <section className="auth-form-panel">
          <div className="auth-panel-topbar">
            <span className="auth-secure-tag">
              <CheckCircle2 size={14} /> Auto-Save Enabled
            </span>
            <button
              type="button"
              className="header-icon-btn"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>

          <div className="auth-heading">
            <h2>{mode === 'signin' ? 'Sign in to Nudgy' : 'Create your account'}</h2>
            <p>
              {mode === 'signin'
                ? 'Continue with Google or enter your email and password.'
                : 'Sign up in one click with Google or create an account with your email.'}
            </p>
          </div>

          <div className="auth-mode-tabs" role="tablist">
            <button
              type="button"
              className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
              onClick={() => {
                setMode('signin');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          <button
            type="button"
            className="google-oauth-btn"
            disabled={busy || googleBusy}
            onClick={handleGoogleClick}
          >
            <GoogleLogo />
            <span>
              {googleBusy
                ? 'Connecting to Google...'
                : mode === 'signup'
                ? 'Sign up with Google'
                : 'Continue with Google'}
            </span>
          </button>

          {showGoogleSetup && !googleClientId && (
            <form className="google-setup-card" onSubmit={handleSaveAndConnectClientId}>
              <div className="google-setup-head">
                <strong>Connect Google OAuth Client ID</strong>
                <button
                  type="button"
                  className="google-setup-close"
                  aria-label="Close setup"
                  onClick={() => setShowGoogleSetup(false)}
                >
                  <X size={15} />
                </button>
              </div>
              <p>
                Add <code>{currentOrigin}</code> under{' '}
                <strong>Authorized JavaScript origins</strong> in Google Cloud Console, then set{' '}
                <code>GOOGLE_CLIENT_ID</code> in Vercel (or paste your Client ID below to use
                immediately):
              </p>
              <div className="google-setup-row">
                <input
                  type="text"
                  placeholder="123456789-abc.apps.googleusercontent.com"
                  value={clientIdDraft}
                  onChange={(e) => setClientIdDraft(e.target.value)}
                  required
                />
                <button type="submit" className="primary-btn">
                  Connect
                </button>
              </div>
            </form>
          )}

          <div className="auth-divider">
            <span>or continue with email</span>
          </div>

          {error && (
            <div className="auth-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <div className="field-group">
                <label htmlFor="auth-name">Your Name</label>
                <div className="auth-input-wrap">
                  <User size={16} />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    maxLength={50}
                    placeholder="e.g. Aiman Hakimi"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="field-group">
              <label htmlFor="auth-email">Email Address</label>
              <div className="auth-input-wrap">
                <Mail size={16} />
                <input
                  id="auth-email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="auth-password">
                {mode === 'signin' ? 'Password' : 'Create Password (min. 6 characters)'}
              </label>
              <div className="auth-input-wrap">
                <Lock size={16} />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signin' ? 1 : 6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="pw-eye-btn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div className="field-group">
                <label>Initial Workspace</label>
                <div className="starter-radio-list">
                  {hasLegacy && (
                    <label
                      className={`starter-radio-card ${
                        starterMode === 'legacy' ? 'selected' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="starter"
                        checked={starterMode === 'legacy'}
                        onChange={() => setStarterMode('legacy')}
                      />
                      <div>
                        <strong>Keep my existing browser data</strong>
                        <span>Save the salary &amp; bills already configured here</span>
                      </div>
                    </label>
                  )}

                  <label
                    className={`starter-radio-card ${
                      starterMode === 'guided' ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="starter"
                      checked={starterMode === 'guided'}
                      onChange={() => setStarterMode('guided')}
                    />
                    <div>
                      <strong>Guided 30-sec personalized setup</strong>
                      <span>Pick your salary, payday &amp; bills in 3 quick steps</span>
                    </div>
                  </label>

                  <label
                    className={`starter-radio-card ${
                      starterMode === 'sample' ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="starter"
                      checked={starterMode === 'sample'}
                      onChange={() => setStarterMode('sample')}
                    />
                    <div>
                      <strong>Start with MYR sample data</strong>
                      <span>Preloaded salary &amp; bills so you can explore right away</span>
                    </div>
                  </label>

                  <label
                    className={`starter-radio-card ${
                      starterMode === 'blank' ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="starter"
                      checked={starterMode === 'blank'}
                      onChange={() => setStarterMode('blank')}
                    />
                    <div>
                      <strong>Start with a clean blank workspace</strong>
                      <span>Empty bill list ready for your own recurring payments</span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            <label className="remember-row">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>Keep me signed in</span>
            </label>

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="primary-btn auth-submit-btn full-width"
            >
              <span>
                {busy
                  ? 'Please wait...'
                  : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
              </span>
              <ArrowRight size={16} />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
