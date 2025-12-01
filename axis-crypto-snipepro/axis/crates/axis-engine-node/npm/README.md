# @axis/engine Node addon

This package exposes the Axis engine to Node via napi-rs.

## Build

From the `axis-crypto-snipepro/` workspace root:

```bash
pnpm --filter @axis/engine run build
```

This runs `napi build --platform --release` to produce `index.node` plus TypeScript bindings in `dist/`.

## Test

```bash
pnpm --filter @axis/engine test
```

Vitest tests run a backtest via both the Rust CLI (`axis-cli`) and this addon and assert matching results.

## Publish

Once artifacts look good:

```bash
pnpm --filter @axis/engine run publish:npm
```

This builds the addon and publishes `@axis/engine` to npm for use in the web admin and other Node services.
