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

  return (
    <div className="graph-wrap">
      <svg width={width} height={height}>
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
            <g key={n.id} onClick={() => onOpenHistory(n.id)} style={{ cursor: 'pointer' }}>
              <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={6} fill={`var(--badge-${n.state}-bg)`} />
              <text x={p.x + 10} y={p.y + 19} className="dag-node-label">
                {n.name}
              </text>
              <text x={p.x + 10} y={p.y + 34} className="dag-node-sub">
                {n.state} · retries: {n.retry_count}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
