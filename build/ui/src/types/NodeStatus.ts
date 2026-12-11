import { Status } from './Status';
import { Wei } from './Wei';

export interface NodeStatus {
  status: Status;
  error: string;
  accountAddress: string;
  accountAddressFormatted: string;
  primaryWithdrawalAddress: string;
  primaryWithdrawalAddressFormatted: string;
  pendingPrimaryWithdrawalAddress: string;
  pendingPrimaryWithdrawalAddressFormatted: string;
  registered: boolean;
  trusted: boolean;
  timezoneLocation: string;
  accountBalances: Balances;
  totalRplStake: Wei;
  rplStakeMegapool: Wei;
  rplStakeLegacy: Wei;
  creditBalance: Wei;
  minipoolLimit: number;
  minipoolCounts: MinipoolCounts;
  isFeeDistributorInitialized: boolean;
  feeRecipientInfo: FeeRecipientInfo;
  feeDistributorBalance: Wei;
  penalizedMinipools: PenalizedMinipools;
  snapshotResponse: SnapshotResponse;
  megapoolDeployed: boolean;
  megapoolAddress: string;
  megapoolActiveValidatorCount: number;
  expressTicketCount: number;
}

export interface Balances {
  eth: Wei;
  reth: Wei;
  rpl: Wei;
  fixedSupplyRpl: Wei;
}

export interface FeeRecipientInfo {
  smoothingPoolAddress: string;
  feeDistributorAddress: string;
  isInSmoothingPool: boolean;
  isInOptOutCooldown: boolean;
  optOutEpoch: number;
}

export interface MinipoolCounts {
  total: number;
  initialized: number;
  prelaunch: number;
  staking: number;
  withdrawable: number;
  dissolved: number;
  refundAvailable: number;
  withdrawalAvailable: number;
  closeAvailable: number;
  finalised: number;
}

export interface PenalizedMinipools {}

export interface SnapshotResponse {
  error: string;
  proposalVotes: any[];
  activeSnapshotProposals: any[];
}
