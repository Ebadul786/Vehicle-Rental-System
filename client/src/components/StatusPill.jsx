export default function StatusPill({ value }) {
  return <span className={`status-pill status-${value}`}>{value}</span>;
}
