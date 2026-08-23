import { useState } from 'react';

const OPTIONS = [
  { id: 'all', label: 'All statuses' },
  { id: 'pending', label: 'Pending' },
  { id: 'running', label: 'Running' },
  { id: 'succeeded', label: 'Succeeded' },
  { id: 'failed', label: 'Failed' },
  { id: 'retrying', label: 'Retrying' },
];

export default function FilterDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const current = OPTIONS.find((o) => o.id === value) || OPTIONS[0];

  return (
    <div className="filter-wrap">
      <div className="filter-trigger" onClick={() => setOpen((o) => !o)}>
        {current.label} {open ? '▲' : '▼'}
      </div>
      {open && (
        <div className="filter-menu">
          {OPTIONS.map((opt) => (
            <div
              key={opt.id}
              className="filter-option"
              onClick={() => {
                onChange(opt.id);
                setOpen(false);
              }}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
