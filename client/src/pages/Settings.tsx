import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { changePassword, downloadBackup } from '../api';

export default function SettingsPage() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [backingUp, setBackingUp] = useState(false);

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Password updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    }
  }

  async function handleBackup() {
    setError('');
    setMessage('');
    setBackingUp(true);
    try {
      await downloadBackup();
      setMessage('Database backup downloaded. Keep this .db file safe (USB or cloud).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup failed');
    } finally {
      setBackingUp(false);
    }
  }

  return (
    <div className="stack">
      {error && <div className="error-banner">{error}</div>}
      {message && <div className="success-banner">{message}</div>}

      <section className="panel stack">
        <h2 className="panel-title" style={{ margin: 0 }}>
          Receipt / Bill Design
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Upload your logo and edit store name, address, phone, and footer on the bill template page.
        </p>
        <div>
          <Link className="btn btn-primary" to="/back-office/bill-template">
            Open Bill Template Editor
          </Link>
        </div>
      </section>

      <section className="panel stack">
        <h2 className="panel-title" style={{ margin: 0 }}>
          Database Backup
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Desktop installs keep data in AppData (
          <code>%AppData%\POS System\pos.db</code>
          ). Download a backup regularly so sales are safe if the PC fails.
        </p>
        <div>
          <button
            className="btn btn-accent"
            type="button"
            disabled={backingUp}
            onClick={() => void handleBackup()}
          >
            {backingUp ? 'Preparing…' : 'Download Database Backup'}
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title">Change My Password</h2>
        <form className="stack" onSubmit={savePassword}>
          <div className="row wrap">
            <div className="field">
              <label htmlFor="current-password">Current password</label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={4}
              />
            </div>
          </div>
          <button className="btn btn-primary" type="submit">
            Update Password
          </button>
        </form>
      </section>
    </div>
  );
}
