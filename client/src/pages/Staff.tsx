import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createUser, getUsers } from '../api';
import type { User } from '../types';

export default function Staff() {
  const [users, setUsers] = useState<User[]>([]);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'manager' | 'cashier'>('cashier');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setUsers(await getUsers());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await createUser({
        username: username.trim(),
        display_name: displayName.trim(),
        role,
        password,
      });
      setUsername('');
      setDisplayName('');
      setPassword('');
      setRole('cashier');
      setMessage('Staff account created');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2 className="panel-title">Add Staff</h2>
        <form className="stack" onSubmit={handleCreate}>
          {error && <div className="error-banner">{error}</div>}
          {message && <div className="success-banner">{message}</div>}
          <div className="row wrap">
            <div className="field">
              <label htmlFor="staff-username">Username</label>
              <input
                id="staff-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="staff-display">Display name</label>
              <input
                id="staff-display"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="row wrap">
            <div className="field">
              <label htmlFor="staff-role">Role</label>
              <select
                id="staff-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'manager' | 'cashier')}
              >
                <option value="cashier">Cashier (POS only)</option>
                <option value="manager">Manager (POS + Back Office)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="staff-password">Password</label>
              <input
                id="staff-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={4}
              />
            </div>
          </div>
          <button className="btn btn-primary" type="submit">
            Create Account
          </button>
        </form>
      </section>

      <section className="panel stack">
        <h2 className="panel-title" style={{ margin: 0 }}>
          Staff Accounts
        </h2>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.display_name}</strong>
                  </td>
                  <td>{user.username}</td>
                  <td style={{ textTransform: 'capitalize' }}>{user.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
