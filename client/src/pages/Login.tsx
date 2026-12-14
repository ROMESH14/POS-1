import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import AppFooter from '../components/AppFooter';
import ThemeToggle from '../components/ThemeToggle';

export default function Login() {
  const { user, loading, login } = useAuth();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={user.role === 'manager' ? '/back-office' : '/'} replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page no-print">
      <div className="login-theme-wrap">
        <ThemeToggle />
      </div>
      <form className="login-card stack" onSubmit={handleSubmit}>
        <div>
          <div className="brand" style={{ marginBottom: '0.75rem' }}>
            <span className="brand-mark login-brand-mark">POS</span>
          </div>
          <h1>Welcome back</h1>
          <p className="subtitle">Sign in to open the register or manage stock.</p>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            autoFocus
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign In'}
        </button>

        <div className="login-hints">
          Demo accounts:
          <div>
            Manager — <code>admin</code> / <code>admin123</code>
          </div>
          <div>
            Cashier — <code>cashier</code> / <code>cashier123</code>
          </div>
        </div>
      </form>

      <AppFooter />
    </div>
  );
}
