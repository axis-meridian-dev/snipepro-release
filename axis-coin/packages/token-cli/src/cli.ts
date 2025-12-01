import { Command } from "commander";
import pkg from "../package.json";
import { resolveCommonFlags } from "./utils/options";
import { writeReceipt } from "./utils/receipt";
import type { CommandContext } from "./types";
import { initCommand } from "./commands/init";
import { mintCommand } from "./commands/mint";
import { metadataCommand } from "./commands/metadata";
import { createAtaCommand } from "./commands/createAta";
import { mintToCommand } from "./commands/mintTo";
import { freezeAccountCommand } from "./commands/freeze";
import { thawAccountCommand } from "./commands/thaw";
import { setTransferFeeCommand } from "./commands/setTransferFee";
import { setAuthoritiesCommand } from "./commands/setAuthorities";
import { promoteMainnetCommand } from "./commands/promoteMainnet";

const program = new Command();

export async function runCli(argv = process.argv): Promise<void> {
  program
    .name("axis-token")
    .description("Axis Token administration CLI")
    .version(pkg.version)
    .option("--cluster <cluster>", "Solana cluster (devnet|testnet|mainnet-beta)", "devnet")
    .option("--rpc <url>", "Custom RPC URL")
    .option("--keypair <path>", "Path to signer keypair", "~/.config/solana/id.json")
    .option("--fee-payer <path>", "Optional separate fee payer keypair path")
    .option("--dry-run", "Output plan without executing", false)
    .option("--json", "Emit machine readable stdout where supported", false)
    .option("--mainnet-yes", "Acknowledge mainnet execution prompts", false);

  registerInit(program);
  registerMint(program);
  registerMetadata(program);
  registerCreateAta(program);
  registerMintTo(program);
  registerFreeze(program);
  registerThaw(program);
  registerSetTransferFee(program);
  registerSetAuthorities(program);
  registerPromoteMainnet(program);

  await program.parseAsync(argv);
}

function buildContext(command: Command): CommandContext {
  const opts = command.optsWithGlobals();
  const common = resolveCommonFlags({
    cluster: opts.cluster,
    rpcUrl: opts.rpc,
    keypair: opts.keypair,
    feePayer: opts.feePayer,
    dryRun: Boolean(opts.dryRun),
    json: Boolean(opts.json),
    mainnetYes: Boolean(opts.mainnetYes),
  });

  return {
    common,
    writeReceipt: (receipt) => writeReceipt(receipt),
  };
}

function registerInit(root: Command) {
  root
    .command("init")
    .description("Generate signer keypair and update .env")
    .option("--env-file <path>", "Path to .env file", ".env")
    .option("--force", "Regenerate keypair even if one exists", false)
    .option("--skip-env", "Do not edit the .env file", false)
    .action(async (opts, command: Command) => {
      const ctx = buildContext(command);
      await initCommand(opts, ctx);
    });
}

function registerMint(root: Command) {
  root
    .command("mint-create")
    .description("Create Token-2022 mint with optional metadata")
    .option("--decimals <decimals>", "Decimals (default 9)")
    .option("--mint-authority <pubkey>", "Override mint authority")
    .option("--freeze-authority <pubkey>", "Override freeze authority")
    .option("--name <name>", "Token display name")
    .option("--symbol <symbol>", "Token symbol")
    .option("--uri <uri>", "Token metadata URI")
    .option(
      "--transfer-fee-bps <bps>",
      "Transfer fee basis points (default 0)")
    .option(
      "--transfer-fee-max <lamports>",
      "Transfer fee max amount (default 0)"
    )
    .action(async (opts, command: Command) => {
      const ctx = buildContext(command);
      await mintCommand(
        {
          decimals: opts.decimals,
          mintAuthority: opts.mintAuthority,
          freezeAuthority: opts.freezeAuthority,
          name: opts.name,
          symbol: opts.symbol,
          uri: opts.uri,
          transferFeeBasisPoints: opts.transferFeeBps,
          transferFeeMax: opts.transferFeeMax,
        },
        ctx
      );
    });
}
function registerMetadata(root: Command) {
  root
    .command("metadata-set")
    .description("Update token metadata fields")
    .argument("<mint>", "Mint public key")
    .option("--name <name>", "Token display name")
    .option("--symbol <symbol>", "Token symbol")
    .option("--uri <uri>", "Token metadata URI")
    .action(async (mint: string, opts, command: Command) => {
      const ctx = buildContext(command);
      await metadataCommand(
        {
          mint,
          name: opts.name,
          symbol: opts.symbol,
          uri: opts.uri,
        },
        ctx
      );
    });
}


function registerCreateAta(root: Command) {
  root
    .command("create-ata")
    .description("Create an associated token account for a wallet")
    .argument("<mint>", "Mint public key")
    .option("--owner <pubkey>", "Owner wallet (defaults to signer)")
    .action(async (mint: string, opts, command: Command) => {
      const ctx = buildContext(command);
      await createAtaCommand({ mint, owner: opts.owner }, ctx);
    });
}

function registerMintTo(root: Command) {
  root
    .command("mint-to")
    .description("Mint tokens into an account")
    .argument("<mint>", "Mint public key")
    .argument("<destination>", "Destination token account")
    .argument("<amount>", "Amount of tokens (in UI units)")
    .option("--decimals <decimals>", "Override mint decimals")
    .action(async (mint: string, destination: string, amount: string, opts, command: Command) => {
      const ctx = buildContext(command);
      await mintToCommand({
        mint,
        destination,
        amount,
        decimals: opts.decimals,
      }, ctx);
    });
}

function registerFreeze(root: Command) {
  root
    .command("freeze")
    .description("Freeze a token account")
    .argument("<mint>", "Mint public key")
    .argument("<account>", "Token account")
    .action(async (mint: string, account: string, command: Command) => {
      const ctx = buildContext(command);
      await freezeAccountCommand({ mint, account }, ctx);
    });
}

function registerThaw(root: Command) {
  root
    .command("thaw")
    .description("Thaw a token account")
    .argument("<mint>", "Mint public key")
    .argument("<account>", "Token account")
    .action(async (mint: string, account: string, command: Command) => {
      const ctx = buildContext(command);
      await thawAccountCommand({ mint, account }, ctx);
    });
}

function registerSetTransferFee(root: Command) {
  root
    .command("set-transfer-fee")
    .description("Update transfer-fee configuration for a mint")
    .argument("<mint>", "Mint public key")
    .requiredOption("--basis-points <bps>", "New fee basis points")
    .requiredOption("--max-fee <lamports>", "New fee cap in lamports")
    .action(async (mint: string, opts, command: Command) => {
      const ctx = buildContext(command);
      await setTransferFeeCommand({
        mint,
        basisPoints: opts.basisPoints,
        maxFee: opts.maxFee,
      }, ctx);
    });
}

function registerSetAuthorities(root: Command) {
  root
    .command("set-authorities")
    .description("Update mint authorities")
    .argument("<mint>", "Mint public key")
    .option("--mint-authority <pubkey|none>", "New mint authority or 'none' to clear")
    .option("--freeze-authority <pubkey|none>", "New freeze authority or 'none'")
    .option("--transfer-fee-authority <pubkey|none>", "New transfer-fee authority or 'none'")
    .action(async (mint: string, opts, command: Command) => {
      const ctx = buildContext(command);
      await setAuthoritiesCommand({
        mint,
        mintAuthority: opts.mintAuthority,
        freezeAuthority: opts.freezeAuthority,
        transferFeeAuthority: opts.transferFeeAuthority,
      }, ctx);
    });
}

function registerPromoteMainnet(root: Command) {
  root
    .command("promote-mainnet")
    .description("Update configuration to target mainnet-beta (destructive)")
    .option("--env-file <path>", "Path to .env file", ".env")
    .requiredOption("--confirm <string>", "Type PROMOTE_MAINNET to confirm")
    .action(async (opts, command: Command) => {
      const ctx = buildContext(command);
      await promoteMainnetCommand({ envFile: opts.envFile, confirm: opts.confirm }, ctx);
    });
}
