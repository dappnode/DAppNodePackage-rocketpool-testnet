import { Status } from './Status';
import { Wei } from './Wei';

export interface NetworkRplPrice {
    status: Status;
    error: string;
    rplPrice: Wei;
    rplPriceBlock: number;
}
