import { useState } from 'react';
import { updateProfile } from '../api.js';

export default function ProfileModal({ user, onUpdated, onClose }) {
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const result = await updateProfile(name.trim());
      onUpdated(result);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit profile">
      <div className="card modal-card">
        <div className="toolbar" style={{ marginBottom: '0.85rem' }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            Your Profile
          </h2>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="profile-name">Display Name</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={60}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="profile-email">Account Email</label>
            <input id="profile-email" type="email" value={user.email} disabled />
          </div>

          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Name'}
          </button>
        </form>
      </div>
    </div>
  );
}
