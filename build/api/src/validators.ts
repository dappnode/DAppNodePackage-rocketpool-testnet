import fs from "fs";
import appConfig from "./AppConfig";
import * as smartnode from "./smartnode";

const ONE_ETH = 10n ** 18n;
const MAX_VALIDATORS_PER_DEPOSIT = 35; // same limit as `rocketpool megapool deposit`
const KEYSTORE_DIR = "/rocketpool/data/validators/teku";

const toBigInt = (value: unknown): bigint =>
  value === null || value === undefined || value === "" ? 0n : BigInt(value as any);

function normalizePubkey(pubkey: string): string {
  const hex = pubkey.toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{96}$/.test(hex)) {
    throw new Error(`Invalid validator pubkey: ${pubkey}`);
  }
  return `0x${hex}`;
}

// ---------------------------------------------------------------------------
// Megapool deposit quote: same algorithm as `rocketpool megapool deposit`
// (rocketpool-cli/megapool/deposit.go). The bond requirement is cumulative,
// so the bond for the next N validators depends on what is already bonded.
// ---------------------------------------------------------------------------
export interface DepositQuote {
  status: "success" | "error";
  error: string;
  count: number;
  totalBondWei: string;
  bondsWei: string[];
  expressTicketCount: number;
  expressTicketsToUse: number;
  canDeposit?: smartnode.SmartnodeResponse;
}

export async function quoteDeposit(
  count: number,
  expressTicketsRequested: number
): Promise<DepositQuote> {
  const base: DepositQuote = {
    status: "error",
    error: "",
    count,
    totalBondWei: "0",
    bondsWei: [],
    expressTicketCount: 0,
    expressTicketsToUse: 0,
  };
  if (!Number.isInteger(count) || count < 1 || count > MAX_VALIDATORS_PER_DEPOSIT) {
    return { ...base, error: `Number of validators must be between 1 and ${MAX_VALIDATORS_PER_DEPOSIT}` };
  }

  const [status, tickets] = await Promise.all([
    smartnode.get("megapool/status", { finalizedState: false }),
    smartnode.get("node/get-express-ticket-count"),
  ]);
  if (status.status !== "success") return { ...base, error: status.error };
  if (tickets.status !== "success") return { ...base, error: tickets.error };

  const megapool = status.megapoolDetails ?? {};
  const activeValidatorCount = Number(megapool.activeValidatorCount ?? 0);
  let bonded = toBigInt(megapool.nodeBond) + toBigInt(megapool.nodeQueuedBond);
  let lastBondAdded = 0n;
  let total = 0n;
  const bonds: string[] = [];

  for (let i = 1; i <= count; i++) {
    bonded += lastBondAdded;
    const requirement = await smartnode.get("node/get-bond-requirement", {
      numValidators: i + activeValidatorCount,
    });
    if (requirement.status !== "success") return { ...base, error: requirement.error };
    const diff = toBigInt(requirement.bondRequirement) - bonded;
    lastBondAdded = diff;
    let next = diff;
    if (next < ONE_ETH) next = ONE_ETH;
    else if (next > 32n * ONE_ETH) next = 32n * ONE_ETH;
    bonds.push(next.toString());
    total += next;
  }

  const expressTicketCount = Number(tickets.count ?? 0);
  const expressTicketsToUse = Math.max(
    0,
    Math.min(expressTicketsRequested, expressTicketCount, count)
  );

  const canDeposit = await smartnode.get("node/can-deposit", {
    count,
    amountWei: total.toString(),
    minFee: 0,
    salt: 0,
    expressTickets: expressTicketsToUse,
  });

  return {
    status: canDeposit.status,
    error: canDeposit.error,
    count,
    totalBondWei: total.toString(),
    bondsWei: bonds,
    expressTicketCount,
    expressTicketsToUse,
    canDeposit,
  };
}

// ---------------------------------------------------------------------------
// Deposit: create `count` megapool validators. The validator keys are derived
// from the node wallet by the Smart Node and written to the keystore folders;
// once the transaction is mined they are imported into Web3Signer.
// ---------------------------------------------------------------------------
export async function deposit(count: number, expressTicketsRequested: number) {
  const quote = await quoteDeposit(count, expressTicketsRequested);
  if (quote.status !== "success" || !quote.canDeposit?.canDeposit) {
    return {
      status: "error",
      error: quote.error || "The node cannot make this deposit right now",
      quote,
    };
  }

  const can = quote.canDeposit;
  const useCreditBalance =
    toBigInt(can.creditBalance) > 0n && Boolean(can.canUseCredit);

  const response = await smartnode.post("node/deposit", {
    count,
    amountWei: quote.totalBondWei,
    minFee: 0,
    salt: 0,
    expressTickets: quote.expressTicketsToUse,
    useCreditBalance,
    submit: true,
  });

  if (response.status === "success" && response.txHash) {
    const pubkeys: string[] = response.validatorPubkeys ?? [];
    // Do not block the HTTP response on mining + import; the UI polls status.
    waitAndImport(response.txHash, pubkeys).catch((e) =>
      console.error("[deposit] post-deposit import failed:", e)
    );
  }
  return { ...response, quote };
}

async function waitAndImport(txHash: string, pubkeys: string[]) {
  const wait = await smartnode.get("wait", { txHash });
  if (wait.status !== "success") {
    console.error(`[deposit] transaction ${txHash} failed: ${wait.error}`);
    return;
  }
  for (const pubkey of pubkeys) {
    const result = await importValidatorKey(pubkey);
    console.log(`[deposit] import ${pubkey}:`, JSON.stringify(result));
  }
}

// ---------------------------------------------------------------------------
// Fee recipient: mirror the Smart Node's own rule
// (rocketpool/node/manage-fee-recipient.go):
//  - opted into the smoothing pool (or in the opt-out cooldown) -> smoothing pool
//  - megapool validator -> megapool contract
//  - legacy minipool validator -> node fee distributor
// ---------------------------------------------------------------------------
export async function feeRecipientFor(pubkey: string): Promise<string> {
  const normalized = normalizePubkey(pubkey);
  const nodeStatus = await smartnode.get("node/status");
  if (nodeStatus.status !== "success") {
    throw new Error(`Could not load node status: ${nodeStatus.error}`);
  }
  const info = nodeStatus.feeRecipientInfo ?? {};
  if (info.isInSmoothingPool || info.isInOptOutCooldown) {
    return info.smoothingPoolAddress;
  }

  const megapool = await smartnode.get("megapool/status", { finalizedState: false });
  const megapoolValidators: any[] = megapool.megapoolDetails?.validators ?? [];
  const isMegapoolValidator = megapoolValidators.some(
    (v) => `0x${String(v.pubKey).toLowerCase().replace(/^0x/, "")}` === normalized
  );
  if (isMegapoolValidator) {
    return megapool.megapoolDetails.address ?? nodeStatus.megapoolAddress;
  }
  return info.feeDistributorAddress;
}

export interface ImportKeyResponse {
  status: string;
  message?: string;
}

export async function importValidatorKey(
  pubkey: string
): Promise<{ data: ImportKeyResponse[] }> {
  let normalized: string;
  let keystore: string;
  let password: string;
  let feeRecipient: string;
  try {
    normalized = normalizePubkey(pubkey);
    const keyPath = `${KEYSTORE_DIR}/keys/${normalized}.json`;
    const passwordPath = `${KEYSTORE_DIR}/passwords/${normalized}.txt`;
    if (!fs.existsSync(keyPath) || !fs.existsSync(passwordPath)) {
      throw new Error(
        `No keystore for validator ${normalized} in this node's wallet. ` +
          "If you recovered the wallet, recover it again with validator keys."
      );
    }
    keystore = fs.readFileSync(keyPath, "utf8");
    password = fs.readFileSync(passwordPath, "utf8");
    feeRecipient = await feeRecipientFor(normalized);
  } catch (e) {
    return { data: [{ status: "error", message: (e as Error).message }] };
  }

  try {
    const response = await fetch(
      `${appConfig.getConfig().brainAPIUrl}/eth/v1/keystores`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify({
          keystores: [keystore],
          passwords: [password],
          tags: ["rocketpool"],
          feeRecipients: [feeRecipient],
        }),
      }
    );
    if (!response.ok) {
      return {
        data: [{ status: "error", message: `Web3Signer brain returned HTTP ${response.status}` }],
      };
    }
    const body = (await response.json()) as { data?: ImportKeyResponse[] };
    return { data: body.data ?? [] };
  } catch (e) {
    return {
      data: [{ status: "error", message: `Web3Signer brain is not reachable: ${(e as Error).message}` }],
    };
  }
}
