import { useState } from 'react';
import { loginUser, registerUser } from '../api.js';
import { WalletIcon } from './Icons.jsx';

export default function AuthForm({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const result =
        mode === 'register'
          ? await registerUser({ name, email, password })
          : await loginUser({ email, password });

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
            {mode === 'login'
              ? 'Sign in to access your private finance dashboard'
              : 'Create an account to start tracking your expenses'}
          </p>
        </div>

        <div className="segmented" role="group" aria-label="Authentication mode">
          <button
            type="button"
            className={`seg-btn ${mode === 'login' ? 'active-income' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Log In
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'register' ? 'active-income' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Sign Up
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-name">Full Name</label>
              <input
                id="auth-name"
                type="text"
                placeholder="e.g., Prankur"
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

          <div className="form-group">
            <label htmlFor="auth-password">Password</label>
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

          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Log In to Dashboard'
                : 'Create Free Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
