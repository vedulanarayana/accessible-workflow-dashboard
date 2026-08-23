import { CloseIcon, RetryIcon } from './Icons';
import StatusBadge from './StatusBadge';

export default function RetryHistoryModal({ node, history, onClose, onRetry }) {
  if (!node) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <CloseIcon />
        </button>
        <h2 className="modal-title">{node.name}</h2>
        <p className="meta">
          Current status: <StatusBadge state={node.state} /> &nbsp;·&nbsp; retries: {node.retry_count}
        </p>
        <button className="retry-btn" onClick={() => onRetry(node.id)} style={{ marginBottom: '1rem', border: 'none' }}>
          <RetryIcon />
        </button>
        <ul className="history-list">
          {history.length === 0 && <li className="history-item">No history yet.</li>}
          {history.map((h, i) => (
            <li className="history-item" key={i}>
              {(h.old_state ?? 'start')} → {h.new_state} (attempt {h.retry_count}) — {h.occurred_at}
              {h.error && <div className="history-error">{h.error}</div>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
