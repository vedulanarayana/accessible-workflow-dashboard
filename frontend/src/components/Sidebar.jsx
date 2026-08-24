const TABS = [
  { id: 'tasks', label: 'Task List' },
  { id: 'graph', label: 'DAG Graph' },
];

export default function Sidebar({ activeTab, onSelect }) {
  return (
    <nav className="sidebar" aria-label="Dashboard sections">
      <div className="sidebar-title">Workflow Dashboard</div>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="sidebar-item"
          aria-current={activeTab === tab.id ? 'page' : undefined}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
