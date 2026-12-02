import React, { useState } from 'react';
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
  KeyRound,
  AlertCircle,
} from 'lucide-react';
import {
  authenticateUser,
  decodeSyncCode,
  getRegisteredUsers,
  hasLegacyUnsavedData,
  registerUser,
  saveUserWorkspace,
  signInAsDemo,
} from '../utils/authUtils';

export default function AuthScreen({ theme, onToggleTheme, onAuthenticated }) {
  const savedUsers = getRegisteredUsers();
  const hasLegacy = hasLegacyUnsavedData();

  const [mode, setMode] = useState(savedUsers.length > 0 ? 'signin' : 'signup'); // 'signin' | 'signup' | 'sync'
  const [name, setName] = useState('');
  const [email, setEmail] = useState(savedUsers[0]?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [starterMode, setStarterMode] = useState(hasLegacy ? 'legacy' : 'sample');
  const [syncCodeInput, setSyncCodeInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        const user = await authenticateUser({ email, password, remember });
        onAuthenticated(user, `Welcome back, ${user.name}!`);
      } else if (mode === 'signup') {
        const user = await registerUser({
          name,
          email,
          password,
          starterMode,
          remember,
        });
        onAuthenticated(user, `Account created! Saving your work as ${user.name}.`);
      } else if (mode === 'sync') {
        const decoded = decodeSyncCode(syncCodeInput);
        const importEmail = email.trim() || decoded.user?.email || '';
        const importName = name.trim() || decoded.user?.name || 'My Space';
        if (!importEmail) {
          throw new Error('Please enter an email address for your synced account.');
        }
        const user = await registerUser({
          name: importName,
          email: importEmail,
          password,
          starterMode: 'blank',
          remember,
        });
        saveUserWorkspace(user.id, decoded.workspace);
        onAuthenticated(user, 'Workspace synced and saved to this device!');
      }
    } catch (err) {
      setError(err?.message || 'Could not complete sign in.');
    } finally {
      setBusy(false);
    }
  }

  function handleDemoAccess() {
    const demo = signInAsDemo();
    onAuthenticated(demo, 'Signed in to Interactive Demo Workspace');
  }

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
              Sign in to save your monthly salary schedule, recurring MYR commitments,
              payment statuses, and custom reminders in your own personal workspace.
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
                <strong>Saved Work &amp; Cross-Device Sync</strong>
                <span>Auto-saves every update to your account with portable sync backup.</span>
              </div>
            </div>
          </div>

          <div className="auth-showcase-foot">
            <span>MYR (RM) Default · Light &amp; Dark Mode · Mobile Ready</span>
          </div>
        </section>

        {/* Right Sign In / Sign Up Form Panel */}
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
            <h2>
              {mode === 'signin'
                ? 'Welcome back'
                : mode === 'signup'
                ? 'Create your account'
                : 'Sync from another device'}
            </h2>
            <p>
              {mode === 'signin'
                ? 'Sign in with your email and password to load your saved salary and bills.'
                : mode === 'signup'
                ? 'Set up your personal account so all your monthly payments stay saved.'
                : 'Paste a Sync Code from your computer or phone to restore your account here.'}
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
            <button
              type="button"
              className={`auth-tab ${mode === 'sync' ? 'active' : ''}`}
              onClick={() => {
                setMode('sync');
                setError('');
              }}
            >
              Sync Device
            </button>
          </div>

          {mode === 'signin' && savedUsers.length > 0 && (
            <div className="saved-accounts-strip">
              <span className="saved-acc-label">Saved accounts on this device:</span>
              <div className="saved-acc-chips">
                {savedUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={`saved-acc-chip ${email === u.email ? 'selected' : ''}`}
                    onClick={() => {
                      setEmail(u.email);
                      setError('');
                    }}
                  >
                    <span className="chip-initial">{u.name.charAt(0).toUpperCase()}</span>
                    <span>{u.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="auth-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'sync' && (
              <div className="field-group">
                <label htmlFor="auth-synccode">Sync Code (from your other device)</label>
                <div className="auth-input-wrap">
                  <KeyRound size={16} />
                  <input
                    id="auth-synccode"
                    type="text"
                    required
                    placeholder="Paste NUDGY2:... sync code here"
                    value={syncCodeInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSyncCodeInput(val);
                      try {
                        const preview = decodeSyncCode(val);
                        if (preview.user?.email && !email) setEmail(preview.user.email);
                        if (preview.user?.name && !name) setName(preview.user.name);
                      } catch {
                        // wait until full code pasted
                      }
                    }}
                  />
                </div>
              </div>
            )}

            {(mode === 'signup' || mode === 'sync') && (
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
                <label>Workspace Setup</label>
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
              <span>Keep me signed in on this device</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="primary-btn auth-submit-btn full-width"
            >
              <span>
                {busy
                  ? 'Signing in...'
                  : mode === 'signin'
                  ? 'Sign In & Load Saved Work'
                  : mode === 'signup'
                  ? 'Create Account & Save Work'
                  : 'Sync & Sign In'}
              </span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="auth-divider">
            <span>or test right away</span>
          </div>

          <button
            type="button"
            className="secondary-btn full-width"
            onClick={handleDemoAccess}
          >
            <Sparkles size={15} /> Continue with Demo Account
          </button>
        </section>
      </div>
    </div>
  );
}
