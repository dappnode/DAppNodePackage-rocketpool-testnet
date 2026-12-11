import { Wei } from "../types/Wei";

// Written as a literal: Babel rewrites `**` to Math.pow, which throws on BigInt.
const WEI_PER_ETHER = 1000000000000000000n;

// Exact conversion of a wei amount (number or decimal string) to a BigInt.
export function toBigIntWei(wei?: Wei | null): bigint {
  if (wei === null || wei === undefined || wei === "") return 0n;
  if (typeof wei === "number") {
    return BigInt(Math.trunc(wei));
  }
  return BigInt(wei);
}

// Wei -> ether as a JS number, for display and rough comparisons only.
export function toEther(wei?: Wei | null): number {
  const value = toBigIntWei(wei);
  const whole = value / WEI_PER_ETHER;
  const fraction = value % WEI_PER_ETHER;
  return Number(whole) + Number(fraction) / 1e18;
}

export function toEtherString(wei?: Wei | null, decimals = 4): string {
  return toEther(wei).toFixed(decimals);
}

export function shortenAddress(address: string, chars = 4): string {
  const prefix = address.slice(0, chars);
  const suffix = address.slice(-chars);
  return `${prefix}...${suffix}`;
}

export function isValidEthAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

export function ethBalanceGreaterThanMinStake(ethBalance: Wei): boolean {
  return toBigIntWei(ethBalance) > 32n * WEI_PER_ETHER;
}

export const escapeNewLine = (text: string) => text.replace(/(\\n)/g, "\n");
