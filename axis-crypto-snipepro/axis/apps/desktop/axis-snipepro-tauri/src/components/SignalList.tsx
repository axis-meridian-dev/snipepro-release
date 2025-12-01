import { SignalDto } from "../lib/types";

interface SignalListProps {
  signals: SignalDto[];
}

export function SignalList({ signals }: SignalListProps) {
  if (signals.length === 0) {
    return <p className="muted">No signals generated yet.</p>;
  }
  return (
    <div className="signal-table">
      <div className="signal-table__header">
        <span>ID</span>
        <span>Type</span>
        <span>Value</span>
        <span>Strength</span>
        <span>Timestamp</span>
      </div>
      {signals.map((signal) => (
        <div key={signal.id} className="signal-table__row">
          <span title={signal.id}>{signal.id.slice(0, 10)}…</span>
          <span className={`signal-pill signal-pill--${signal.type}`}>{signal.type}</span>
          <span>{Number(signal.value).toFixed(2)}</span>
          <span>{Number(signal.strength).toFixed(2)}</span>
          <span>{new Date(signal.ts).toLocaleTimeString()}</span>
        </div>
      ))}
    </div>
  );
}
