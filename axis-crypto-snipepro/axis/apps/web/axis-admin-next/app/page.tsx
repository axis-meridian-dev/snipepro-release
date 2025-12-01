import Link from "next/link";

export default function Page() {
  return (
    <main>
      <header>
        <h1>Axis Admin Console</h1>
        <p>Manage token operations, engine snapshots, and promotion flows across clusters.</p>
      </header>

      <section className="card">
        <h2>Engine Utilities</h2>
        <p>Trigger cross-language parity checks and inspect latest backtest outputs.</p>
        <div className="button-row">
          <Link href="/engine">Open Engine Dashboard</Link>
        </div>
      </section>

      <section className="card">
        <h2>Token Operations</h2>
        <p>Create mints, manage authorities, and monitor transfers from a single surface.</p>
        <div className="button-row">
          <Link href="/token/mints">Mint Manager</Link>
          <Link href="/token/transfer">Transfer Wizard</Link>
        </div>
      </section>
    </main>
  );
}
