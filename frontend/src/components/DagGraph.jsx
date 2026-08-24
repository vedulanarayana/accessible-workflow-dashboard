const COL_WIDTH = 190;
const ROW_HEIGHT = 70;
const NODE_W = 150;
const NODE_H = 46;

export default function DagGraph({ nodes, onOpenHistory }) {
  if (nodes.length === 0) return null;

  const byLevel = {};
  nodes.forEach((n) => {
    byLevel[n.level] = byLevel[n.level] || [];
    byLevel[n.level].push(n);
  });
  const levelCount = Math.max(...nodes.map((n) => n.level)) + 1;

  const pos = {};
  for (let lvl = 0; lvl < levelCount; lvl++) {
    (byLevel[lvl] || []).forEach((n, i) => {
      pos[n.id] = { x: lvl * COL_WIDTH + 20, y: i * ROW_HEIGHT + 20 };
    });
  }
  const maxRows = Math.max(...Object.values(byLevel).map((a) => a.length));
  const width = levelCount * COL_WIDTH + NODE_W;
  const height = maxRows * ROW_HEIGHT + NODE_H;

  const activate = (n) => onOpenHistory(n.id);
  const handleKeyDown = (n) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activate(n);
    }
  };

  return (
    <div
      className="graph-wrap"
      tabIndex={0}
      role="region"
      aria-label="DAG dependency graph, scrollable, use arrow keys or drag to scroll horizontally"
    >
      <svg width={width} height={height} role="presentation">
        {nodes.flatMap((n) =>
          n.dependencies.map((depId) => {
            const from = pos[depId];
            const to = pos[n.id];
            if (!from || !to) return null;
            return (
              <line
                key={`${depId}-${n.id}`}
                className="dag-edge"
                x1={from.x + NODE_W}
                y1={from.y + NODE_H / 2}
                x2={to.x}
                y2={to.y + NODE_H / 2}
              />
            );
          })
        )}
        {nodes.map((n) => {
          const p = pos[n.id];
          if (!p) return null;
          return (
            <g
              key={n.id}
              className="dag-node"
              role="button"
              tabIndex={0}
              aria-label={`Task ${n.name}, status ${n.state}, ${n.retry_count} retries. Activate to view retry history.`}
              onClick={() => activate(n)}
              onKeyDown={handleKeyDown(n)}
            >
              <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={6} fill={`var(--badge-${n.state}-bg)`} />
              <text x={p.x + 10} y={p.y + 19} className="dag-node-label" aria-hidden="true">
                {n.name}
              </text>
              <text x={p.x + 10} y={p.y + 34} className="dag-node-sub" aria-hidden="true">
                {n.state} · retries: {n.retry_count}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
