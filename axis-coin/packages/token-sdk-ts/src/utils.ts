import BN from "bn.js";

export function parseAmount(amount: string, decimals: number): bigint {
  if (!/^\d+(\.\d+)?$/.test(amount)) {
    throw new Error(`Invalid amount: ${amount}`);
  }
  const [whole, fractional = ""] = amount.split(".");
  const fractionalPadded = fractional.padEnd(decimals, "0");
  const wholeBn = new BN(whole);
  const fracBn = new BN(fractionalPadded.slice(0, decimals) || "0");
  const scale = new BN(10).pow(new BN(decimals));
  return BigInt(wholeBn.mul(scale).add(fracBn).toString());
}
