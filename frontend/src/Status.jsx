export default function Status({ status }) {
  return <span className={`status status-${status.toLowerCase()}`}>{status}</span>;
}
