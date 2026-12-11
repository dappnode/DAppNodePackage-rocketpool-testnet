import { Status } from './Status';
import { Wei } from './Wei';

// Smart Node `node can-deposit` (megapool deposits, Smart Node >= v1.19).
export interface CanDeposit {
    status: Status;
    error: string;
    canDeposit: boolean;
    creditBalance: Wei | null;
    usableCreditBalance: Wei | null;
    depositBalance: Wei | null;
    canUseCredit: boolean;
    nodeBalance: Wei | null;
    insufficientBalance: boolean;
    insufficientBalanceWithoutCredit: boolean;
    invalidAmount: boolean;
    depositDisabled: boolean;
    inConsensus: boolean;
    nodeHasDebt: boolean;
    megapoolAddress: string;
}
