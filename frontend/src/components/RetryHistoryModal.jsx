import FocusTrap from 'focus-trap-react';
import { CloseIcon, RetryIcon } from './Icons';
import StatusBadge from './StatusBadge';

export default function RetryHistoryModal({ node, history, onClose, onRetry }) {
  const open = Boolean(node);

  // FocusTrap must stay mounted across opens/closes (toggling `active`) rather than being
  // conditionally mounted/unmounted -- mounting it fresh on every open makes React's
  // StrictMode dev-mode mount/unmount/remount check run activate()/deactivate() on it every
  // time, which fires a spurious onDeactivate right after opening and closes the modal
  // immediately. See https://github.com/focus-trap/focus-trap-react#a-note-about-refs
  return (
    <FocusTrap active={open} focusTrapOptions={{ onDeactivate: onClose, escapeDeactivates: true }}>
      <div className="modal-overlay" style={{ display: open ? 'flex' : 'none' }} onClick={onClose}>
        <div
          className="modal-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(e) => e.stopPropagation()}
        >
          {open && (
            <>
              <button className="modal-close" onClick={onClose} aria-label="Close dialog">
                <CloseIcon />
              </button>
              <h2 className="modal-title" id="modal-title">
                {node.name}
              </h2>
              <p className="meta">
                Current status: <StatusBadge state={node.state} /> &nbsp;·&nbsp; retries: {node.retry_count}
              </p>
              <button
                className="retry-btn modal-retry-btn"
                onClick={() => onRetry(node.id)}
                aria-label={`Retry task ${node.name}`}
              >
                <RetryIcon /> Retry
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
            </>
          )}
        </div>
      </div>
    </FocusTrap>
  );
}
