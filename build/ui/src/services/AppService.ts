import axios from "axios";
import { WalletStatus } from "../types/WalletStatus";
import { NodeStatus } from "../types/NodeStatus";
import { CanRegisterNode } from "../types/CanRegisterNode";
import { NodeSync } from "../types/NodeSync";
import { NetworkRplPrice } from "../types/NetworkRplPrice";
import { MinipoolStatus } from "../types/MinipoolStatus";
import { TxResponse } from "../types/TxResponse";
import { WaitResponse } from "../types/WaitResponse";
import { NodeCanSetWithdrawalAddress } from "../types/NodeCanSetWithdrawalAddress";
import { NodeCanSetSmoothingPool } from "../types/NodeCanSetSmoothingPool";
import { NodeFee } from "../types/NodeFee";
import { NodeRewards } from "../types/NodeRewards";
import { GetRewardsInfo } from "../types/GetRewardsInfo";
import { CanClaimRewards } from "../types/CanClaimRewards";
import { MegapoolStatus } from "../types/MegapoolStatus";
import { DepositQuote } from "../types/DepositQuote";
import { DepositResponse } from "../types/DepositResponse";
import apiBaseUrl, { Config } from "../types/AppConfig";
import { ImportKeyResponseData } from "../types/ImportKeyResponse";

type Method = "GET" | "POST";
type Params = Record<string, string | number | boolean>;

const TIMEZONE = "Etc/UTC";

export class AppService {
  public api = axios.create({
    baseURL: apiBaseUrl,
    timeout: 600000,
    headers: {
      "Content-Type": "application/json",
    },
  });

  // Call a Smart Node HTTP API route (e.g. GET node/status) through the
  // package API, which adds the daemon's bearer token.
  private async smartnode<T>(method: Method, path: string, params: Params = {}): Promise<T> {
    try {
      const response = await this.api.post(`/api/v1/smartnode`, { method, path, params });
      return response.data;
    } catch (error) {
      // 4xx from the package API still carries a { status, error } body.
      if (axios.isAxiosError(error) && error.response?.data?.status === "error") {
        return error.response.data as T;
      }
      throw error;
    }
  }

  public async getVersion(): Promise<string> {
    const response = await this.api.get("/api/v1/version");
    return response.data;
  }
  public async getEnvironment(key: string): Promise<string> {
    const response = await this.api.get(`/api/v1/environment/${key}`);
    return response.data.value;
  }
  public async getConfig(): Promise<Config> {
    const response = await this.api.get(`/api/v1/config`);
    return response.data;
  }
  public async getW3sStatus(): Promise<WaitResponse> {
    const response = await this.api.get(`/api/v1/w3s-status`);
    return response.data;
  }

  // Advanced tab: "node status" (GET node/status), or an explicit
  // "POST node/set-smoothing-pool-status status=true".
  public async runCustomCommand(command: string): Promise<string> {
    const parts = command.trim().split(/\s+/).filter(Boolean);
    let method: Method = "GET";
    if (parts[0] && /^(GET|POST)$/i.test(parts[0])) {
      method = parts.shift()!.toUpperCase() as Method;
    }
    let path: string;
    if (parts[0]?.includes("/")) {
      path = parts.shift()!;
    } else {
      path = parts.splice(0, 2).join("/");
    }
    const params: Params = {};
    for (const part of parts) {
      const [key, ...rest] = part.split("=");
      params[key] = rest.join("=");
    }
    const response = await this.smartnode<unknown>(method, path, params);
    return JSON.stringify(response);
  }

  public async wait(txHash: string): Promise<WaitResponse> {
    return this.smartnode("GET", "wait", { txHash });
  }

  // Wallet
  public async getWalletStatus(): Promise<WalletStatus> {
    return this.smartnode("GET", "wallet/status");
  }
  public async walletInit(): Promise<string> {
    const response = await this.smartnode<{ mnemonic: string }>("POST", "wallet/init", {
      derivationPath: "",
    });
    return response.mnemonic;
  }
  public async walletRecover(mnemonic: string): Promise<string> {
    const response = await this.smartnode<{ accountAddress: string }>("POST", "wallet/recover", {
      mnemonic: mnemonic.trim(),
      skipValidatorKeyRecovery: false,
      derivationPath: "",
      walletIndex: 0,
    });
    return response.accountAddress;
  }

  // Node
  public async getNodeStatus(): Promise<NodeStatus> {
    return this.smartnode("GET", "node/status");
  }
  public async getNodeSync(): Promise<NodeSync> {
    return this.smartnode("GET", "node/sync");
  }
  public async canRegisterNode(): Promise<CanRegisterNode> {
    return this.smartnode("GET", "node/can-register", { timezoneLocation: TIMEZONE });
  }
  public async nodeRegister(): Promise<TxResponse> {
    return this.smartnode("POST", "node/register", { timezoneLocation: TIMEZONE });
  }
  public async getNodeCanSetWithdrawalAddress(address: string): Promise<NodeCanSetWithdrawalAddress> {
    return this.smartnode("GET", "node/can-set-primary-withdrawal-address", {
      address,
      confirm: true,
    });
  }
  public async nodeSetWithdrawalAddress(address: string): Promise<TxResponse> {
    return this.smartnode("POST", "node/set-primary-withdrawal-address", {
      address,
      confirm: true,
    });
  }
  public async getNodeCanSetSmoothingPoolStatus(): Promise<NodeCanSetSmoothingPool> {
    return this.smartnode("GET", "node/can-set-smoothing-pool-status", { status: true });
  }
  public async nodeSetSmoothingPoolStatus(): Promise<TxResponse> {
    return this.smartnode("POST", "node/set-smoothing-pool-status", { status: true });
  }

  // Network
  public async getNetworkNodeFee(): Promise<NodeFee> {
    return this.smartnode("GET", "network/node-fee");
  }
  public async getNetworkRplPrice(): Promise<NetworkRplPrice> {
    return this.smartnode("GET", "network/rpl-price");
  }

  // Validators
  public async getMegapoolStatus(): Promise<MegapoolStatus> {
    return this.smartnode("GET", "megapool/status", { finalizedState: false });
  }
  public async getNodeMinipoolStatus(): Promise<MinipoolStatus> {
    return this.smartnode("GET", "minipool/status");
  }
  public async getDepositQuote(count: number, expressTickets: number): Promise<DepositQuote> {
    const response = await this.api.get(`/api/v1/megapool/deposit-quote`, {
      params: { count, expressTickets },
    });
    return response.data;
  }
  public async megapoolDeposit(count: number, expressTickets: number): Promise<DepositResponse> {
    const response = await this.api.post(`/api/v1/megapool/deposit`, { count, expressTickets });
    return response.data;
  }
  public async importKey(pubkey: string): Promise<ImportKeyResponseData> {
    const hex = pubkey.replace(/^0x/, "");
    const response = await this.api.post(`/api/v1/validator/import`, { pubkey: `0x${hex}` });
    return response.data;
  }

  // Rewards
  public async getNodeRewards(): Promise<NodeRewards> {
    return this.smartnode("GET", "node/rewards");
  }
  public async getRewardsInfo(): Promise<GetRewardsInfo> {
    return this.smartnode("GET", "node/get-rewards-info");
  }
  public async getNodeCanClaimRewards(indexes: string): Promise<CanClaimRewards> {
    return this.smartnode("GET", "node/can-claim-rewards", { indices: indexes });
  }
  public async getNodeCanClaimAndRestakeRewards(indexes: string, amount: string): Promise<CanClaimRewards> {
    return this.smartnode("GET", "node/can-claim-and-stake-rewards", {
      indices: indexes,
      stakeAmount: amount,
    });
  }
  public async nodeClaimRewards(indexes: string): Promise<TxResponse> {
    return this.smartnode("POST", "node/claim-rewards", { indices: indexes });
  }
  public async nodeClaimAndRestakeRewards(indexes: string, amount: string): Promise<TxResponse> {
    return this.smartnode("POST", "node/claim-and-stake-rewards", {
      indices: indexes,
      stakeAmount: amount,
    });
  }
}
