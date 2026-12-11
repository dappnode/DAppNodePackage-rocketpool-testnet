import { Status } from './Status';
import { CanDeposit } from './CanDeposit';

// Response of GET /api/v1/megapool/deposit-quote.
export interface DepositQuote {
    status: Status;
    error: string;
    count: number;
    totalBondWei: string;
    bondsWei: string[];
    expressTicketCount: number;
    expressTicketsToUse: number;
    canDeposit?: CanDeposit;
}
