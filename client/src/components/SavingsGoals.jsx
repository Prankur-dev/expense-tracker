import { useState } from 'react';
import { formatCurrency } from '../constants.js';
import { TrashIcon } from './Icons.jsx';

export default function SavingsGoals({ goals, onCreateGoal, onContribute, onDeleteGoal }) {
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [contributions, setContributions] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const target = Number(targetAmount);
    if (!name.trim() || name.trim().length < 2) {
      setFormError('Enter a goal name (2+ characters).');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setFormError('Enter a positive target amount.');
      return;
    }

    setSaving(true);
    try {
      await onCreateGoal({
        name: name.trim(),
        targetAmount: target,
        deadline,
      });
      setName('');
      setTargetAmount('');
      setDeadline('');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMoney(goalId) {
    const raw = contributions[goalId];
    const amount = Number(raw || 50);
    if (!Number.isFinite(amount) || amount <= 0) return;
    await onContribute(goalId, amount);
    setContributions((prev) => ({ ...prev, [goalId]: '' }));
  }

  return (
    <div className="card">
      <div className="toolbar" style={{ marginBottom: '0.85rem' }}>
        <h2 className="card-title" style={{ margin: 0 }}>
          Savings Goals
        </h2>
        <span className="count-badge tabular">{goals.length}</span>
      </div>

      {formError && <div className="error-banner">{formError}</div>}

      <form className="goal-form" onSubmit={handleSubmit}>
        <input
          type="text"
          aria-label="Goal name"
          placeholder="Goal (e.g. Emergency Fund)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="input-prefix-wrap">
          <span className="input-prefix">₹</span>
          <input
            type="number"
            min="1"
            step="1"
            aria-label="Target amount"
            placeholder="Target"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
          />
        </div>
        <input
          type="date"
          aria-label="Goal deadline"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
        />
        <button className="btn btn-secondary" type="submit" disabled={saving}>
          {saving ? '...' : 'Add'}
        </button>
      </form>

      {goals.length === 0 ? (
        <div className="empty-state" style={{ padding: '1rem 0.5rem' }}>
          Create a savings target above to track progress toward your financial goals.
        </div>
      ) : (
        <div className="goal-grid">
          {goals.map((goal) => (
            <div key={goal.id} className="goal-card">
              <div className="bar-header">
                <div>
                  <strong>{goal.name}</strong>
                  {goal.deadline && (
                    <span className="goal-deadline"> · By {goal.deadline}</span>
                  )}
                </div>
                <div className="budget-right">
                  <span className={`budget-badge ${goal.completed ? 'ok' : 'neutral'}`}>
                    {goal.completed ? 'Reached!' : `${goal.progressPercent}%`}
                  </span>
                  <button
                    type="button"
                    className="btn-icon-danger"
                    aria-label={`Delete ${goal.name}`}
                    onClick={() => onDeleteGoal(goal.id)}
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>
              </div>

              <div className="bar-track" style={{ margin: '0.45rem 0' }}>
                <div
                  className="mini-progress-fill"
                  style={{ width: `${goal.progressPercent}%` }}
                />
              </div>

              <div className="goal-footer">
                <span className="budget-sub tabular">
                  {formatCurrency(goal.currentAmount)} / {formatCurrency(goal.targetAmount)}
                </span>

                <div className="goal-contribute">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="50"
                    aria-label={`Contribute to ${goal.name}`}
                    value={contributions[goal.id] ?? ''}
                    onChange={(e) =>
                      setContributions((prev) => ({
                        ...prev,
                        [goal.id]: e.target.value,
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleAddMoney(goal.id)}
                  >
                    +₹ Add
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
