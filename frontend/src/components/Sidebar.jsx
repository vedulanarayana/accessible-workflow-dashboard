const TABS = [
  { id: 'tasks', label: 'Task List' },
  { id: 'graph', label: 'DAG Graph' },
];

export default function Sidebar({ activeTab, onSelect }) {
  return (
    <div className="sidebar">
      <div className="sidebar-title">Workflow Dashboard</div>
      {TABS.map((tab) => (
        <div
          key={tab.id}
          className={`sidebar-item${activeTab === tab.id ? ' active' : ''}`}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </div>
      ))}
    </div>
  );
}
