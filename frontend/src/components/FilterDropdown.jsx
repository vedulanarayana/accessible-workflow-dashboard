const OPTIONS = [
  { id: 'all', label: 'All statuses' },
  { id: 'pending', label: 'Pending' },
  { id: 'running', label: 'Running' },
  { id: 'succeeded', label: 'Succeeded' },
  { id: 'failed', label: 'Failed' },
  { id: 'retrying', label: 'Retrying' },
];

export default function FilterDropdown({ value, onChange }) {
  return (
    <div className="filter-wrap">
      <label className="filter-label" htmlFor="status-filter">
        Filter by status
      </label>
      <select
        id="status-filter"
        className="filter-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {OPTIONS.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
