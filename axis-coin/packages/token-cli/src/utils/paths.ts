import path from "path";

const RECEIPT_ENV_KEY = "AXIS_TOKEN_RECEIPT_PATH";

export function receiptPath(): string {
  const override = process.env[RECEIPT_ENV_KEY];
  if (override && override.trim().length > 0) {
    return path.resolve(override);
  }
  return path.resolve(process.cwd(), "receipts", "last_action.json");
}

export function ensurePosixPath(value: string): string {
  return value.replace(/\\/g, "/");
}
