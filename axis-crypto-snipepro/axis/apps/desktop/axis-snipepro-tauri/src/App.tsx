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
  BotConfig,
  ChainConfig,
  EngineOrderRequest,
  OrderFormState,
  OrderResponseDto,
  PositionDto,
  SignalDto,
  WalletInfo,
  Web3BalanceInfo,
} from "./lib/types";
import { Section } from "./components/Section";
import { MetricCard } from "./components/MetricCard";
import { SignalList } from "./components/SignalList";
import { listNetworks } from "./lib/networks";
import {
  getWalletInfo,
  hasSavedWallet,
  importWallet,
  loadWalletFromKeyring,
  disconnectWallet,
  formatAddress,
  isValidPrivateKey,
} from "./lib/wallet";
import {
  testConnection,
  getWalletBalance,
  DEFAULT_RPC_URLS,
  getNativeTokenSymbol,
} from "./lib/web3";

type LiveMode = "backtest" | "dry-run" | "live";
type TabId = "dashboard" | "bots" | "trades" | "wallet";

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
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [liveMode, setLiveMode] = useState<LiveMode>("backtest");
  const [maxDailyLossPct, setMaxDailyLossPct] = useState("5");
  const [maxTradeNotional, setMaxTradeNotional] = useState("100");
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

  // Wallet & Web3 state
  const [walletInfo, setWalletInfo] = useState<WalletInfo | null>(null);
  const [walletPassword, setWalletPassword] = useState("");
  const [privateKeyInput, setPrivateKeyInput] = useState("");
  const [saveToKeyring, setSaveToKeyring] = useState(true);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [bscRpcUrl, setBscRpcUrl] = useState(DEFAULT_RPC_URLS.BSC_MAINNET);
  const [chainInfo, setChainInfo] = useState<ChainConfig | null>(null);
  const [web3Balance, setWeb3Balance] = useState<Web3BalanceInfo | null>(null);
  const [testingRpc, setTestingRpc] = useState(false);
  const [bots, setBots] = useState<BotConfig[]>([
    {
      id: "bot-1",
      pair: "BNB/USDT",
      enabled: false,
      allocationUsd: "100",
      rsiBuy: 30,
      rsiSell: 70,
      momentumThreshold: 0.2,
      volThreshold: 0.01,
    },
  ]);
  const [availableNetworks, setAvailableNetworks] = useState<NetworkInfo[]>([]);

  useEffect(() => {
    (async () => {
      const nets = await listNetworks();
      setAvailableNetworks(nets);
    })();
  }, []);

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

  // Check for saved wallet and current wallet info on mount
  useEffect(() => {
    (async () => {
      try {
        const saved = await hasSavedWallet();
        setHasSaved(saved);

        const info = await getWalletInfo();
        if (info.connected) {
          setWalletInfo(info);
          pushLog(`Wallet connected: ${formatAddress(info.address)}`);
        }
      } catch (err) {
        console.error("Failed to check wallet status:", err);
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

  // ============== Wallet Handlers ==============

  const handleImportWallet = async () => {
    if (!privateKeyInput.trim()) {
      setError("Please enter a private key");
      return;
    }

    if (!isValidPrivateKey(privateKeyInput)) {
      setError("Invalid private key format");
      return;
    }

    if (saveToKeyring && !walletPassword) {
      setError("Password required when saving to keyring");
      return;
    }

    try {
      setError(null);
      setLoadingWallet(true);

      const info = await importWallet({
        privateKey: privateKeyInput,
        password: walletPassword,
        saveToKeyring,
      });

      setWalletInfo(info);
      setPrivateKeyInput("");
      setWalletPassword("");

      if (saveToKeyring) {
        setHasSaved(true);
        pushLog(`Wallet imported and saved: ${formatAddress(info.address)}`);
      } else {
        pushLog(`Wallet imported (session only): ${formatAddress(info.address)}`);
      }

      // Fetch balance if RPC is configured
      if (bscRpcUrl && chainInfo) {
        await handleGetBalance();
      }
    } catch (err) {
      handleError(err, "Failed to import wallet");
    } finally {
      setLoadingWallet(false);
    }
  };

  const handleLoadSavedWallet = async () => {
    if (!walletPassword) {
      setError("Password required to load saved wallet");
      return;
    }

    try {
      setError(null);
      setLoadingWallet(true);

      const info = await loadWalletFromKeyring(walletPassword);
      setWalletInfo(info);
      setWalletPassword("");
      pushLog(`Wallet loaded from keyring: ${formatAddress(info.address)}`);

      // Fetch balance if RPC is configured
      if (bscRpcUrl && chainInfo) {
        await handleGetBalance();
      }
    } catch (err) {
      handleError(err, "Failed to load wallet");
    } finally {
      setLoadingWallet(false);
    }
  };

  const handleDisconnectWallet = async () => {
    try {
      await disconnectWallet();
      setWalletInfo(null);
      setWeb3Balance(null);
      pushLog("Wallet disconnected");
    } catch (err) {
      handleError(err, "Failed to disconnect wallet");
    }
  };

  // ============== Web3 Handlers ==============

  const handleTestRpcConnection = async () => {
    if (!bscRpcUrl) {
      setError("RPC URL required");
      return;
    }

    try {
      setError(null);
      setTestingRpc(true);

      const config = await testConnection(bscRpcUrl);
      setChainInfo(config);
      pushLog(`Connected to ${config.name} (Chain ID: ${config.chainId})`);
    } catch (err) {
      handleError(err, "RPC connection failed");
      setChainInfo(null);
    } finally {
      setTestingRpc(false);
    }
  };

  const handleGetBalance = async () => {
    if (!walletInfo?.connected) {
      setError("Wallet not connected");
      return;
    }

    if (!bscRpcUrl) {
      setError("RPC URL required");
      return;
    }

    try {
      setError(null);
      const balance = await getWalletBalance(bscRpcUrl);
      setWeb3Balance(balance);
      pushLog(
        `Balance: ${balance.balanceEth} ${getNativeTokenSymbol(balance.chainId)}`
      );
    } catch (err) {
      handleError(err, "Failed to fetch balance");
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

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "dashboard", label: "Dashboard" },
    { id: "bots", label: "Bots" },
    { id: "trades", label: "Trades" },
    { id: "wallet", label: "Wallet & Settings" },
  ];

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
        <div className="app-header__status">
          <span className={`status-pill ${engineReady ? "" : "neutral"}`}>
            {engineReady ? "Engine Ready" : "Bootstrapping"}
          </span>
          <div className="live-mode-controls">
            <label>
              Mode
              <select
                value={liveMode}
                onChange={(event) => setLiveMode(event.target.value as LiveMode)}
              >
                <option value="backtest">Backtest</option>
                <option value="dry-run">Dry Run</option>
                <option value="live">Live</option>
              </select>
            </label>
            <label>
              Max daily loss (%)
              <input
                type="text"
                value={maxDailyLossPct}
                onChange={(event) => setMaxDailyLossPct(event.target.value)}
              />
            </label>
            <label>
              Max trade (USD)
              <input
                type="text"
                value={maxTradeNotional}
                onChange={(event) => setMaxTradeNotional(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setLiveMode("backtest");
                setMaxDailyLossPct("5");
                setMaxTradeNotional("100");
              }}
            >
              Reset Limits
            </button>
          </div>
        </div>
      </header>

      {error ? (
        <div className="status-pill neutral" style={{ alignSelf: "flex-start" }}>
          {error}
        </div>
      ) : null}

      <nav className="tab-bar">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab ${activeTab === tab.id ? "tab--active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "dashboard" && (
        <>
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
                    onChange={(event) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        side: event.target.value as OrderFormState["side"],
                      }))
                    }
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
                    onChange={(event) =>
                      setOrderForm((prev) => ({ ...prev, qty: event.target.value }))
                    }
                    placeholder="Qty"
                  />
                </label>

                <label>
                  Price
                  <input
                    type="text"
                    value={orderForm.price}
                    onChange={(event) =>
                      setOrderForm((prev) => ({ ...prev, price: event.target.value }))
                    }
                    placeholder="Limit price"
                    disabled={disablePrice}
                  />
                </label>

                <label>
                  Stop Price
                  <input
                    type="text"
                    value={orderForm.stopPrice}
                    onChange={(event) =>
                      setOrderForm((prev) => ({ ...prev, stopPrice: event.target.value }))
                    }
                    placeholder="Trigger"
                    disabled={!requiresStop}
                  />
                </label>

                <label>
                  Slippage (bps)
                  <input
                    type="text"
                    value={orderForm.slippageBps}
                    onChange={(event) =>
                      setOrderForm((prev) => ({ ...prev, slippageBps: event.target.value }))
                    }
                    placeholder="50"
                  />
                </label>

                <label className="order-form__checkbox">
                  <input
                    type="checkbox"
                    checked={orderForm.reduceOnly}
                    onChange={(event) =>
                      setOrderForm((prev) => ({ ...prev, reduceOnly: event.target.checked }))
                    }
                  />
                  Reduce only
                </label>

                <label className="order-form__checkbox">
                  <input
                    type="checkbox"
                    checked={orderForm.postOnly}
                    onChange={(event) =>
                      setOrderForm((prev) => ({ ...prev, postOnly: event.target.checked }))
                    }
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
                Orders route through the Rust engine for validation, risk checks, and stateful
                position management.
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
                ? `Last signal: ${latestSignal.type} @ ${formatDecimal(
                    latestSignal.value,
                    4
                  )} (${formatDecimal(latestSignal.strength, 4)} strength)`
                : "No signals generated yet."}
            </div>
          </Section>

          <Section
            title="Balances & Positions"
            subtitle={`Pulse ${new Date(
              pulse
            ).toLocaleTimeString()} • Simulated wallet snapshot after last market update.`}
          >
            <div className="metrics-grid">
              {balances.map((balance) => (
                <MetricCard
                  key={balance.asset}
                  label={balance.asset}
                  value={formatDecimal(balance.free, 3)}
                  hint={`Locked ${formatDecimal(balance.locked, 3)} • Value ${formatDecimal(
                    balance.value,
                    2
                  )}`}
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
        </>
      )}

      {activeTab === "trades" && (
        <>
          <Section
            title="Backtest Insights"
            subtitle="Evaluate the latest run and inspect PnL curve snapshots."
          >
            {backtestResult ? (
              <>
                <div className="metrics-grid">
                  {metrics.map((metric) => (
                    <MetricCard
                      key={metric.label}
                      label={metric.label}
                      value={metric.value}
                      tone={metric.tone}
                    />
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
                    <pre className="scroll-panel">
                      {JSON.stringify(lastOrder.fills, null, 2)}
                    </pre>
                  </details>
                ) : null}
              </div>
            ) : (
              <p className="muted">Submit an order to view the response payload.</p>
            )}
          </Section>

          <Section title="Activity Stream" subtitle="Recent actions recorded during this session.">
            <div className="log-stream">
              {logs.length === 0 ? (
                <p className="muted">No activity yet.</p>
              ) : (
                logs.map((entry) => <p key={entry}>{entry}</p>)
              )}
            </div>
          </Section>

          <Section
            title="Sample Candle Set"
            subtitle="Raw OHLCV payload sent with the latest market update."
          >
            <pre className="scroll-panel">{JSON.stringify(lastCandles, null, 2)}</pre>
          </Section>
        </>
      )}

      {activeTab === "bots" && (
        <Section
          title="Bots"
          subtitle="Configure algorithmic strategies per pair. Live routing will use these settings once wired to Web3."
        >
          <div className="metrics-grid">
            <MetricCard label="Mode" value={liveMode.toUpperCase()} />
            <MetricCard label="Max Daily Loss" value={`${maxDailyLossPct}%`} />
            <MetricCard label="Max Trade Notional" value={`$${maxTradeNotional}`} />
          </div>
          <table className="positions-table">
            <thead>
              <tr>
                <th>Enabled</th>
                <th>Pair</th>
                <th>Allocation (USD)</th>
                <th>RSI Buy/Sell</th>
                <th>Momentum</th>
                <th>Volatility</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bots.map((bot) => (
                <tr key={bot.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={bot.enabled}
                      onChange={(event) =>
                        setBots((prev) =>
                          prev.map((b) =>
                            b.id === bot.id ? { ...b, enabled: event.target.checked } : b
                          )
                        )
                      }
                    />
                  </td>
                  <td>{bot.pair}</td>
                  <td>
                    <input
                      type="text"
                      value={bot.allocationUsd}
                      onChange={(event) =>
                        setBots((prev) =>
                          prev.map((b) =>
                            b.id === bot.id ? { ...b, allocationUsd: event.target.value } : b
                          )
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={bot.rsiBuy}
                      onChange={(event) =>
                        setBots((prev) =>
                          prev.map((b) =>
                            b.id === bot.id
                              ? { ...b, rsiBuy: Number(event.target.value) }
                              : b
                          )
                        )
                      }
                      style={{ width: 60 }}
                    />
                    {" / "}
                    <input
                      type="number"
                      value={bot.rsiSell}
                      onChange={(event) =>
                        setBots((prev) =>
                          prev.map((b) =>
                            b.id === bot.id
                              ? { ...b, rsiSell: Number(event.target.value) }
                              : b
                          )
                        )
                      }
                      style={{ width: 60 }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      value={bot.momentumThreshold}
                      onChange={(event) =>
                        setBots((prev) =>
                          prev.map((b) =>
                            b.id === bot.id
                              ? { ...b, momentumThreshold: Number(event.target.value) }
                              : b
                          )
                        )
                      }
                      style={{ width: 80 }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.001"
                      value={bot.volThreshold}
                      onChange={(event) =>
                        setBots((prev) =>
                          prev.map((b) =>
                            b.id === bot.id
                              ? { ...b, volThreshold: Number(event.target.value) }
                              : b
                          )
                        )
                      }
                      style={{ width: 80 }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={!bot.enabled}
                      onClick={() =>
                        pushLog(
                          `Bot ${bot.id} (${bot.pair}) would start in ${liveMode.toUpperCase()} mode (mock)`
                        )
                      }
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        pushLog(
                          `Bot ${bot.id} (${bot.pair}) would stop (mock)`
                        )
                      }
                    >
                      Stop
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {activeTab === "wallet" && (
        <Section
          title="Wallet & Settings"
          subtitle="Secure wallet management with encrypted keyring storage and Web3 RPC connection."
        >
          <div className="wallet-grid">
            <div>
              <h3>Wallet Connection</h3>

              {walletInfo?.connected ? (
                <>
                  <div className="metrics-grid">
                    <MetricCard label="Status" value="Connected" />
                    <MetricCard
                      label="Address"
                      value={formatAddress(walletInfo.address)}
                      hint={walletInfo.address}
                    />
                    {web3Balance && (
                      <MetricCard
                        label="Balance"
                        value={`${web3Balance.balanceEth} ${getNativeTokenSymbol(web3Balance.chainId)}`}
                      />
                    )}
                  </div>
                  <div className="button-row">
                    <button type="button" onClick={handleGetBalance} disabled={!chainInfo}>
                      Refresh Balance
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={handleDisconnectWallet}
                    >
                      Disconnect
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="muted">
                    Private keys are encrypted with AES-256-GCM and stored in your system keyring
                    (optional). Never stored in plain text.
                  </p>

                  {hasSaved ? (
                    <>
                      <h4>Load Saved Wallet</h4>
                      <label>
                        Password
                        <input
                          type="password"
                          value={walletPassword}
                          onChange={(e) => setWalletPassword(e.target.value)}
                          placeholder="Enter password"
                          disabled={loadingWallet}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleLoadSavedWallet}
                        disabled={loadingWallet || !walletPassword}
                      >
                        {loadingWallet ? "Loading..." : "Load Saved Wallet"}
                      </button>
                      <hr />
                    </>
                  ) : null}

                  <h4>Import Wallet</h4>
                  <label>
                    Private Key
                    <textarea
                      rows={3}
                      value={privateKeyInput}
                      onChange={(e) => setPrivateKeyInput(e.target.value)}
                      placeholder="0x..."
                      disabled={loadingWallet}
                    />
                  </label>
                  <label>
                    Password (for encryption)
                    <input
                      type="password"
                      value={walletPassword}
                      onChange={(e) => setWalletPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      disabled={loadingWallet || !saveToKeyring}
                    />
                  </label>
                  <label className="order-form__checkbox">
                    <input
                      type="checkbox"
                      checked={saveToKeyring}
                      onChange={(e) => setSaveToKeyring(e.target.checked)}
                      disabled={loadingWallet}
                    />
                    Save to system keyring (recommended)
                  </label>
                  <button
                    type="button"
                    onClick={handleImportWallet}
                    disabled={loadingWallet}
                  >
                    {loadingWallet ? "Importing..." : "Import Wallet"}
                  </button>
                </>
              )}
            </div>

            <div>
              <h3>RPC Connection</h3>
              <label>
                RPC URL
                <input
                  type="text"
                  value={bscRpcUrl}
                  onChange={(e) => setBscRpcUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
              <div className="button-row">
                <button
                  type="button"
                  onClick={handleTestRpcConnection}
                  disabled={testingRpc}
                >
                  {testingRpc ? "Testing..." : "Test Connection"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setBscRpcUrl(DEFAULT_RPC_URLS.BSC_MAINNET)}
                >
                  Reset to BSC Mainnet
                </button>
              </div>

              {chainInfo && (
                <div className="metrics-grid">
                  <MetricCard label="Network" value={chainInfo.name} />
                  <MetricCard label="Chain ID" value={chainInfo.chainId.toString()} />
                </div>
              )}

              <p className="muted">
                Configure your RPC endpoint for blockchain interactions. BSC, Polygon, and Ethereum
                networks are supported.
              </p>
            </div>
          </div>
        </Section>
      )}
    </div>
  );
}
