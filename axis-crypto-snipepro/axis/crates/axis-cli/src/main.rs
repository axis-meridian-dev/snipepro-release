use axis_engine::api::dto::{BacktestRequest, BacktestSettings, EngineConfig, MarketDataRequest};
use axis_engine::backtest;
use clap::{Parser, Subcommand};
use std::path::Path;

#[derive(Parser)]
#[command(name = "axis-cli", version, about = "Axis engine CLI")]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    Backtest {
        #[arg(long)]
        config: String,
        #[arg(long)]
        data: String,
        #[arg(long, default_value = "true")]
        headers: bool,
    },
}

fn main() -> anyhow::Result<()> {
    let cli = Cli::parse();
    match cli.command {
        Commands::Backtest {
            config,
            data,
            headers,
        } => {
            let cfg_path = Path::new(&config);
            if !cfg_path.is_file() {
                anyhow::bail!("config file not found: {}", cfg_path.display());
            }

            let data_path = Path::new(&data);
            if !data_path.is_file() {
                anyhow::bail!("data file not found: {}", data_path.display());
            }

            let cfg_str = std::fs::read_to_string(cfg_path).map_err(|e| {
                anyhow::anyhow!("failed to read config {}: {e}", cfg_path.display())
            })?;
            let cfg: EngineConfig = serde_json::from_str(&cfg_str)?;
            let req = BacktestRequest {
                config: cfg.clone(),
                data: MarketDataRequest::Csv {
                    path: data_path
                        .to_str()
                        .ok_or_else(|| anyhow::anyhow!("data path is not valid UTF-8"))?
                        .to_owned(),
                    symbol: cfg.symbol.clone(),
                    has_headers: headers,
                },
                seed: None,
                settings: BacktestSettings::default(),
            };
            let res = backtest(req)?;
            println!("{}", serde_json::to_string_pretty(&res)?);
        }
    }
    Ok(())
}
