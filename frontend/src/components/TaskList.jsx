import { useState } from 'react';
import StatusBadge from './StatusBadge';
import FilterDropdown from './FilterDropdown';

export default function TaskList({ nodes, onRetry, onOpenHistory }) {
  const [filter, setFilter] = useState('all');
  const visible = filter === 'all' ? nodes : nodes.filter((n) => n.state === filter);

  return (
    <div>
      <FilterDropdown value={filter} onChange={setFilter} />
      <table className="task-table">
        <caption className="sr-only">Workflow tasks and their current status</caption>
        <thead>
          <tr>
            <th scope="col">Task</th>
            <th scope="col">Status</th>
            <th scope="col">Retries</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((node) => {
            const retryDisabled = node.state === 'running' || node.state === 'retrying';
            return (
              <tr key={node.id}>
                <td>
                  <button type="button" className="task-name-btn" onClick={() => onOpenHistory(node.id)}>
                    {node.name}
                  </button>
                </td>
                <td>
                  <StatusBadge state={node.state} />
                </td>
                <td>{node.retry_count}</td>
                <td>
                  <button
                    type="button"
                    className="retry-btn"
                    disabled={retryDisabled}
                    onClick={() => onRetry(node.id)}
                  >
                    Retry
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
