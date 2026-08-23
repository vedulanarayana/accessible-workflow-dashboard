import { useState } from 'react';
import StatusBadge from './StatusBadge';
import FilterDropdown from './FilterDropdown';

export default function TaskList({ nodes, onRetry, onOpenHistory }) {
  const [filter, setFilter] = useState('all');
  const visible = filter === 'all' ? nodes : nodes.filter((n) => n.state === filter);

  return (
    <div>
      <FilterDropdown value={filter} onChange={setFilter} />
      <div className="task-grid">
        <div className="task-row head">
          <div>Task</div>
          <div>Status</div>
          <div>Retries</div>
          <div>Action</div>
        </div>
        {visible.map((node) => {
          const retryDisabled = node.state === 'running' || node.state === 'retrying';
          return (
            <div className="task-row" key={node.id}>
              <div>
                <span className="task-name-btn" onClick={() => onOpenHistory(node.id)}>
                  {node.name}
                </span>
              </div>
              <div>
                <StatusBadge state={node.state} />
              </div>
              <div>{node.retry_count}</div>
              <div>
                <div
                  className={`retry-btn${retryDisabled ? ' disabled' : ''}`}
                  onClick={() => !retryDisabled && onRetry(node.id)}
                >
                  Retry
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
