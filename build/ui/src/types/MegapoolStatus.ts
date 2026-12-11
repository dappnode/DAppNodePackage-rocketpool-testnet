import { Status } from './Status';
import { Wei } from './Wei';

export interface MegapoolStatus {
    status: Status;
    error: string;
    megapoolDetails: MegapoolDetails;
}

export interface MegapoolDetails {
    address: string;
    deployed: boolean;
    validatorCount: number;
    activeValidatorCount: number;
    exitingValidatorCount: number;
    lockedValidatorCount: number;
    nodeDebt: Wei | null;
    refundValue: Wei | null;
    pendingRewards: Wei | null;
    nodeExpressTicketCount: number;
    nodeBond: Wei | null;
    nodeQueuedBond: Wei | null;
    userCapital: Wei | null;
    validators: MegapoolValidator[] | null;
}

export interface MegapoolValidator {
    validatorId: number;
    pubKey: string;
    staked: boolean;
    exited: boolean;
    inQueue: boolean;
    queuePosition: number | string | null;
    inPrestake: boolean;
    expressUsed: boolean;
    dissolved: boolean;
    exiting: boolean;
    locked: boolean;
    validatorIndex: number;
    activated: boolean;
    beaconStatus?: BeaconStatus;
}

export interface BeaconStatus {
    index: string;
    status: string;
    balance: Wei;
    exists: boolean;
}
