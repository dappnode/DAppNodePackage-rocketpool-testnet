import { Status } from './Status';
import { DepositQuote } from './DepositQuote';

// Response of POST /api/v1/megapool/deposit (Smart Node `node deposit`).
export interface DepositResponse {
    status: Status;
    error: string;
    txHash?: string;
    validatorPubkeys?: string[];
    quote?: DepositQuote;
}
