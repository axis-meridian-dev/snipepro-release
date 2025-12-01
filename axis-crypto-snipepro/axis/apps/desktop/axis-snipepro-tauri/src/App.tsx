import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  createEngine,
  getBalances,
  getPositions,
  placeOrder,
  runBacktest,
  updateMarketData,
} from "./lib/engine";
import {
  createSampleBacktestRequest,
  createSampleMarketBatch,
  createSampleOrder,
  defaultOrderFormState,
  sampleEngineConfig,
} from "./lib/samples";
import type {
  BacktestResultDto,
  BalanceDto,
  EngineOrderRequest,
  OrderFormState,
  OrderResponseDto,
  PositionDto,
  SignalDto,
} from "./lib/types";
import { Section } from "./components/Section";
import { MetricCard } from "./components/MetricCard";
import { SignalList } from "./components/SignalList";

const formatDecimal = (value: string | number, fractionDigits = 2) => {
  const num = Number(value);
  if (Number.isFinite(num)) {
    return num.toFixed(fractionDigits);
  }
  return String(value);
};

const randomId = () =>
  typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `order-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export default function App() {
  const [engineReady, setEngineReady] = useState(false);
  const [signals, setSignals] = useState<SignalDto[]>([]);
  const [balances, setBalances] = useState<BalanceDto[]>([]);
  const [positions, setPositions] = useState<PositionDto[]>([]);
  const [backtestResult, setBacktestResult] = useState<BacktestResultDto | null>(null);
  const [placing, setPlacing] = useState(false);
  const [runningBacktest, setRunningBacktest] = useState(false);
  const [pulse, setPulse] = useState<number>(Date.now());
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [orderForm, setOrderForm] = useState<OrderFormState>(defaultOrderFormState);
  const [lastOrder, setLastOrder] = useState<OrderResponseDto | null>(null);
  const [lastCandles, setLastCandles] = useState(createSampleMarketBatch().candles);

  useEffect(() => {
    (async () => {
      try {
        await createEngine(sampleEngineConfig);
        pushLog("Engine initialised with sample configuration");
        setEngineReady(true);
        await refreshBalances();
      } catch (err) {
        handleError(err, "Failed to bootstrap engine");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pushLog = useCallback((message: string) => {
    setLogs((prev) => {
      const entry = `[${new Date().toLocaleTimeString()}] ${message}`;
      return [...prev.slice(-199), entry];
    });
  }, []);

  const handleError = useCallback(
    (err: unknown, prefix?: string) => {
      const message = err instanceof Error ? err.message : String(err);
      const composed = prefix ? `${prefix}: ${message}` : message;
      setError(composed);
      pushLog(`⚠️ ${composed}`);
    },
    [pushLog]
  );

  const refreshBalances = useCallback(async () => {
    const [nextBalances, nextPositions] = await Promise.all([getBalances(), getPositions()]);
    setBalances(nextBalances);
    setPositions(nextPositions);
    setPulse(Date.now());
  }, []);

  const handleMarketUpdate = async () => {
    try {
      setError(null);
      const batch = createSampleMarketBatch();
      setLastCandles(batch.candles);
      const nextSignals = await updateMarketData(batch);
      setSignals(nextSignals);
      pushLog(`Processed market batch (${nextSignals.length} signals)`);
      await refreshBalances();
    } catch (err) {
      handleError(err, "Market update failed");
    }
  };

  const buildOrderPayload = useCallback((): EngineOrderRequest => {
    const payload: EngineOrderRequest = {
      clientOrderId: randomId(),
      side: orderForm.side,
      orderType: orderForm.orderType,
      qty: orderForm.qty.trim(),
      timeInForce: orderForm.timeInForce,
      submittedTs: new Date().toISOString(),
      reduceOnly: orderForm.reduceOnly,
      postOnly: orderForm.postOnly,
      metadata: { ticket: "desktop-demo" },
    };

    if (orderForm.orderType !== "market" && orderForm.price.trim().length > 0) {
      payload.price = orderForm.price.trim();
    }

    const requiresStop = orderForm.orderType === "stop" || orderForm.orderType === "stop_limit";
    if (requiresStop && orderForm.stopPrice.trim().length > 0) {
      payload.stopPrice = orderForm.stopPrice.trim();
    }

    const slippage = Number(orderForm.slippageBps);
    if (Number.isFinite(slippage) && slippage > 0) {
      payload.slippageBps = Math.round(slippage);
    }

    return payload;
  }, [orderForm]);

  const handlePlaceOrder = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    try {
      setError(null);
      setPlacing(true);

      const payload = buildOrderPayload();
      const response = await placeOrder(payload);
      setLastOrder(response);

      pushLog(
        `Order ${response.status} (qty ${formatDecimal(response.filledQty, 4)} @ ${formatDecimal(
          response.avgPrice,
          4
        )})`
      );
      await refreshBalances();
    } catch (err) {
      handleError(err, "Order placement failed");
    } finally {
      setPlacing(false);
    }
  };

  const handleRunBacktest = async () => {
    try {
      setError(null);
      setRunningBacktest(true);
      const request = createSampleBacktestRequest();
      const result = await runBacktest(request);
      setBacktestResult(result);
      pushLog(`Backtest produced ${result.trades.length} trades`);
    } catch (err) {
      handleError(err, "Backtest failed");
    } finally {
      setRunningBacktest(false);
    }
  };

  const resetEngineState = async () => {
    try {
      setError(null);
      setSignals([]);
      setBalances([]);
      setPositions([]);
      setBacktestResult(null);
      setLastOrder(null);
      setOrderForm(defaultOrderFormState);
      await refreshBalances();
      pushLog("State cleared");
    } catch (err) {
      handleError(err, "Failed to refresh state");
    }
  };

  const latestSignal = signals.at(-1) ?? null;

  const metrics = useMemo(() => {
    if (!backtestResult) return [] as Array<{ label: string; value: string; tone?: "danger" }>;
    const { metrics: m } = backtestResult;
    return [
      { label: "Total Return", value: `${formatDecimal(m.totalReturn)}%` },
      { label: "Annualized Return", value: `${formatDecimal(m.annualizedReturn)}%` },
      { label: "Sharpe", value: formatDecimal(m.sharpe) },
      { label: "Max Drawdown", value: `${formatDecimal(m.maxDrawdown)}%`, tone: "danger" as const },
      { label: "Win Rate", value: `${formatDecimal(m.winRate)}%` },
    ];
  }, [backtestResult]);

  const backtestLogs = backtestResult?.logs ?? [];

  const disablePrice = orderForm.orderType === "market";
  const requiresStop = orderForm.orderType === "stop" || orderForm.orderType === "stop_limit";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Axis Crypto SnipePro</h1>
          <p>
            Multi-asset orchestration environment powered by the Axis Rust engine. Push market data,
            simulate orders, and evaluate strategy performance before promoting to production.
          </p>
        </div>
        <span className={`status-pill ${engineReady ? "" : "neutral"}`}>
          {engineReady ? "Engine Ready" : "Bootstrapping"}
        </span>
      </header>

      {error ? (
        <div className="status-pill neutral" style={{ alignSelf: "flex-start" }}>
          {error}
        </div>
      ) : null}

      <Section
        title="Engine Controls"
        subtitle="Ingest new session data, rebalance simulated accounts, and submit high-signal orders."
        actions={
          <div className="button-row">
            <button onClick={handleMarketUpdate} disabled={!engineReady}>
              Push Market Batch
            </button>
            <button onClick={handleRunBacktest} disabled={!engineReady || runningBacktest}>
              {runningBacktest ? "Running Backtest…" : "Run Backtest"}
            </button>
            <button className="secondary" onClick={refreshBalances} disabled={!engineReady}>
              Refresh Balances
            </button>
            <button className="secondary" onClick={resetEngineState}>
              Reset Panel
            </button>
          </div>
        }
      >
        <form className="order-form" onSubmit={handlePlaceOrder}>
          <h3>Order Ticket</h3>
          <div className="order-form__grid">
            <label>
              Side
              <select
                value={orderForm.side}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, side: event.target.value as OrderFormState["side"] }))}
              >
                <option value="buy">Buy</option>
                <option value="sell">Sell</option>
              </select>
            </label>

            <label>
              Type
              <select
                value={orderForm.orderType}
                onChange={(event) =>
                  setOrderForm((prev) => ({
                    ...prev,
                    orderType: event.target.value as OrderFormState["orderType"],
                  }))
                }
              >
                <option value="market">Market</option>
                <option value="limit">Limit</option>
                <option value="stop">Stop</option>
                <option value="stop_limit">Stop-Limit</option>
              </select>
            </label>

            <label>
              Time in Force
              <select
                value={orderForm.timeInForce}
                onChange={(event) =>
                  setOrderForm((prev) => ({
                    ...prev,
                    timeInForce: event.target.value as OrderFormState["timeInForce"],
                  }))
                }
              >
                <option value="gtc">GTC</option>
                <option value="ioc">IOC</option>
                <option value="fok">FOK</option>
              </select>
            </label>

            <label>
              Quantity
              <input
                type="text"
                value={orderForm.qty}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, qty: event.target.value }))}
                placeholder="Qty"
              />
            </label>

            <label>
              Price
              <input
                type="text"
                value={orderForm.price}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, price: event.target.value }))}
                placeholder="Limit price"
                disabled={disablePrice}
              />
            </label>

            <label>
              Stop Price
              <input
                type="text"
                value={orderForm.stopPrice}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, stopPrice: event.target.value }))}
                placeholder="Trigger"
                disabled={!requiresStop}
              />
            </label>

            <label>
              Slippage (bps)
              <input
                type="text"
                value={orderForm.slippageBps}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, slippageBps: event.target.value }))}
                placeholder="50"
              />
            </label>

            <label className="order-form__checkbox">
              <input
                type="checkbox"
                checked={orderForm.reduceOnly}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, reduceOnly: event.target.checked }))}
              />
              Reduce only
            </label>

            <label className="order-form__checkbox">
              <input
                type="checkbox"
                checked={orderForm.postOnly}
                onChange={(event) => setOrderForm((prev) => ({ ...prev, postOnly: event.target.checked }))}
              />
              Post only
            </label>
          </div>

          <div className="button-row">
            <button type="submit" disabled={!engineReady || placing}>
              {placing ? "Placing…" : "Submit"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                const preset = createSampleOrder(lastCandles);
                setOrderForm({
                  side: preset.side,
                  orderType: preset.orderType,
                  timeInForce: preset.timeInForce,
                  qty: preset.qty,
                  price: preset.price ?? "",
                  stopPrice: preset.stopPrice ?? "",
                  slippageBps: String(preset.slippageBps ?? orderForm.slippageBps),
                  reduceOnly: Boolean(preset.reduceOnly),
                  postOnly: Boolean(preset.postOnly),
                });
              }}
            >
              Load Sample
            </button>
          </div>
          <p className="muted">
            Orders route through the Rust engine for validation, risk checks, and stateful position
            management.
          </p>
        </form>
      </Section>

      <Section
        title="Telemetry & Signals"
        subtitle="Latest engine output from the indicator stack across RSI, MACD, and VWAP."
      >
        <SignalList signals={signals.slice(-10)} />
        <div className="muted">
          {latestSignal
            ? `Last signal: ${latestSignal.type} @ ${formatDecimal(latestSignal.value, 4)} (${formatDecimal(
                latestSignal.strength,
                4
              )} strength)`
            : "No signals generated yet."}
        </div>
      </Section>

      <Section
        title="Balances & Positions"
        subtitle={`Pulse ${new Date(pulse).toLocaleTimeString()} • Simulated wallet snapshot after last market update.`}
      >
        <div className="metrics-grid">
          {balances.map((balance) => (
            <MetricCard
              key={balance.asset}
              label={balance.asset}
              value={formatDecimal(balance.free, 3)}
              hint={`Locked ${formatDecimal(balance.locked, 3)} • Value ${formatDecimal(balance.value, 2)}`}
            />
          ))}
        </div>
        {positions.length > 0 ? (
          <table className="positions-table">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Qty</th>
                <th>Avg Entry</th>
                <th>Mark</th>
                <th>Unrealized PnL</th>
                <th>Realized PnL</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((position) => (
                <tr key={position.symbol}>
                  <td>{position.symbol}</td>
                  <td>{formatDecimal(position.qty, 4)}</td>
                  <td>{formatDecimal(position.avgEntryPrice, 4)}</td>
                  <td>{formatDecimal(position.markedPrice, 4)}</td>
                  <td>{formatDecimal(position.unrealizedPnl, 2)}</td>
                  <td>{formatDecimal(position.realizedPnl, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">No open positions. Submit an order to open exposure.</p>
        )}
      </Section>

      <Section
        title="Backtest Insights"
        subtitle="Evaluate the latest run and inspect PnL curve snapshots."
      >
        {backtestResult ? (
          <>
            <div className="metrics-grid">
              {metrics.map((metric) => (
                <MetricCard key={metric.label} label={metric.label} value={metric.value} tone={metric.tone} />
              ))}
            </div>
            <pre className="scroll-panel">
              {JSON.stringify(backtestResult.equityCurve.slice(0, 16), null, 2)}
            </pre>
            {backtestLogs.length > 0 ? (
              <details>
                <summary>Backtest log excerpts</summary>
                <pre className="scroll-panel">{backtestLogs.slice(0, 10).join("\n")}</pre>
              </details>
            ) : null}
          </>
        ) : (
          <p className="muted">Run a backtest to populate this view.</p>
        )}
      </Section>

      <Section
        title="Last Order Response"
        subtitle="Snapshot of the most recent order routed through the engine."
      >
        {lastOrder ? (
          <div className="order-response">
            <div className="order-response__header">
              <strong>Status</strong>
              <span>{lastOrder.status}</span>
            </div>
            <div className="order-response__metrics">
              <span>Filled Qty: {formatDecimal(lastOrder.filledQty, 4)}</span>
              <span>Avg Price: {formatDecimal(lastOrder.avgPrice, 4)}</span>
              <span>Cost: {formatDecimal(lastOrder.cost, 2)}</span>
            </div>
            {lastOrder.error ? <p className="muted">{lastOrder.error}</p> : null}
            {lastOrder.fills.length > 0 ? (
              <details>
                <summary>Fills ({lastOrder.fills.length})</summary>
                <pre className="scroll-panel">{JSON.stringify(lastOrder.fills, null, 2)}</pre>
              </details>
            ) : null}
          </div>
        ) : (
          <p className="muted">Submit an order to view the response payload.</p>
        )}
      </Section>

      <Section title="Activity Stream" subtitle="Recent actions recorded during this session.">
        <div className="log-stream">
          {logs.length === 0 ? <p className="muted">No activity yet.</p> : logs.map((entry) => <p key={entry}>{entry}</p>)}
        </div>
      </Section>

      <Section
        title="Sample Candle Set"
        subtitle="Raw OHLCV payload sent with the latest market update."
      >
        <pre className="scroll-panel">{JSON.stringify(lastCandles, null, 2)}</pre>
      </Section>
    </div>
  );
}
