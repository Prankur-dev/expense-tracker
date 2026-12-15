import { useState } from 'react';
import {
  loginDemoUser,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from '../api.js';
import { SparklesIcon, WalletIcon } from './Icons.jsx';

export default function AuthForm({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [devResetHint, setDevResetHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    if (nextMode === 'login' || nextMode === 'register') {
      setDevResetHint('');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'register') {
        const result = await registerUser({ name, email, password });
        onAuthenticated(result);
      } else if (mode === 'login') {
        const result = await loginUser({ email, password });
        onAuthenticated(result);
      } else if (mode === 'forgot') {
        const res = await requestPasswordReset(email);
        setDevResetHint(res.devResetCode ? `Your 6-digit reset code: ${res.devResetCode}` : res.message);
        if (res.devResetCode) {
          setResetCode(res.devResetCode);
        }
        setPassword('');
        setMode('reset');
      } else if (mode === 'reset') {
        const result = await resetPassword({
          email,
          resetCode,
          newPassword: password,
        });
        onAuthenticated(result);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    setError('');
    setSubmitting(true);
    try {
      const result = await loginDemoUser();
      onAuthenticated(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="auth-header">
          <div className="brand-logo" aria-hidden="true">
            <WalletIcon size={22} />
          </div>
          <h1>ExpenseFlow</h1>
          <p>
            {mode === 'login' && 'Sign in to access your private finance dashboard'}
            {mode === 'register' && 'Create an account to start tracking in INR'}
            {mode === 'forgot' && 'Enter your registered email to get a reset code'}
            {mode === 'reset' && 'Enter the 6-digit code and choose a new password'}
          </p>
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div className="segmented" role="group" aria-label="Authentication mode">
            <button
              type="button"
              className={`seg-btn ${mode === 'login' ? 'active-income' : ''}`}
              onClick={() => switchMode('login')}
            >
              Log In
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'register' ? 'active-income' : ''}`}
              onClick={() => switchMode('register')}
            >
              Sign Up
            </button>
          </div>
        )}

        {error && <div className="error-banner">{error}</div>}
        {devResetHint && <div className="notice-banner">{devResetHint}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-name">Your Name</label>
              <input
                id="auth-name"
                type="text"
                placeholder="e.g., Prankur Rana"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {mode === 'reset' && (
            <div className="form-group">
              <label htmlFor="auth-code">6-Digit Reset Code</label>
              <input
                id="auth-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                required
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div className="form-group">
              <label htmlFor="auth-password">
                {mode === 'reset' ? 'New Password' : 'Password'}
              </label>
              <input
                id="auth-password"
                type="password"
                placeholder="At least 6 characters"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          )}

          {mode === 'login' && (
            <div className="auth-link-row">
              <button
                type="button"
                className="link-btn"
                onClick={() => switchMode('forgot')}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log In to Dashboard'
                : mode === 'register'
                  ? 'Create Free Account'
                  : mode === 'forgot'
                    ? 'Get Reset Code'
                    : 'Reset Password & Log In'}
          </button>

          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              className="btn btn-secondary demo-btn"
              style={{ marginTop: '0.65rem' }}
              onClick={() => switchMode('login')}
            >
              Back to Log In
            </button>
          )}
        </form>

        <div className="auth-divider">
          <span>or explore instantly</span>
        </div>

        <button
          type="button"
          className="btn btn-secondary demo-btn"
          disabled={submitting}
          onClick={handleDemoLogin}
        >
          <SparklesIcon />
          Try 1-Click Demo Account
        </button>
      </div>
    </div>
  );
}
