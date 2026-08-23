export default function StatusBadge({ state }) {
  return <span className={`badge badge-${state}`}>{state}</span>;
}
