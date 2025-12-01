export default function MintManagerPage() {
  return (
    <main>
      <section className="card">
        <h1>Mint Manager</h1>
        <p>Use the CLI (`axis-token`) or automation flows to create and configure Token-2022 mints. This view will surface mint metadata once the SDK wiring is complete.</p>
        <pre>axis-token mint-create --name AXIS --symbol AXIS --uri https://example.com/metadata.json</pre>
      </section>
    </main>
  );
}
