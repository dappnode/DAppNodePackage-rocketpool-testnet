import React, { useState, useEffect } from "react";
import {
  Typography,
  Button,
  Box,
  CircularProgress,
  Alert,
  TextField,
  Chip,
} from "@mui/material";
import { AppService } from "../../services/AppService";
import { RocketpoolData } from "../../types/RocketpoolData";
import { DepositQuote } from "../../types/DepositQuote";
import { DepositResponse } from "../../types/DepositResponse";
import { WaitResponse } from "../../types/WaitResponse";
import { toBigIntWei, toEtherString } from "../../utils/Utils";
import TxsLinksBox from "./TxsLinksBox";
import "./minipool.css";

const MAX_VALIDATORS = 35;

interface CreateValidatorsProps {
  data?: RocketpoolData;
  canCancel: boolean;
  onDone: () => void;
}

// Reasons returned by `node can-deposit`, in the same order the CLI prints them.
function cannotDepositReasons(quote?: DepositQuote): string[] {
  const can = quote?.canDeposit;
  if (!quote) return [];
  if (!can) return quote.error ? [quote.error] : [];
  const reasons: string[] = [];
  if (can.nodeHasDebt) {
    reasons.push("Your megapool has debt. Repay it before creating new validators.");
  }
  if (can.insufficientBalanceWithoutCredit) {
    reasons.push(
      `The staking pool does not have enough ETH (${toEtherString(can.depositBalance)} ETH available) to use your credit balance, and your node wallet (${toEtherString(can.nodeBalance)} ETH) cannot cover the deposit on its own.`
    );
  }
  if (can.insufficientBalance) {
    reasons.push(
      `Your node wallet (${toEtherString(can.nodeBalance)} ETH) and credit balance (${toEtherString(can.creditBalance)} ETH) are not enough for a ${toEtherString(quote.totalBondWei, 2)} ETH bond.`
    );
  }
  if (can.invalidAmount) reasons.push("The deposit amount is invalid.");
  if (can.depositDisabled) reasons.push("Rocket Pool node deposits are currently disabled.");
  if (reasons.length === 0 && quote.error) reasons.push(quote.error);
  return reasons;
}

const CreateValidators: React.FC<CreateValidatorsProps> = ({
  data,
  canCancel,
  onDone,
}): JSX.Element => {
  const [count, setCount] = useState<number>(1);
  const [expressTickets, setExpressTickets] = useState<number>(0);
  const [quote, setQuote] = useState<DepositQuote>();
  const [nodeFee, setNodeFee] = useState<number>();
  const [isQuoteLoading, setIsQuoteLoading] = useState<boolean>(false);
  const [isDepositing, setIsDepositing] = useState<boolean>(false);
  const [txs, setTxs] = useState<string[]>([]);
  const [depositResponse, setDepositResponse] = useState<DepositResponse>();
  const [w3sStatus, setW3sStatus] = useState<WaitResponse>();
  const [waitResponse, setWaitResponse] = useState<WaitResponse>();
  const appService = new AppService();

  const refreshQuote = async (newCount: number, newExpressTickets: number) => {
    setIsQuoteLoading(true);
    try {
      setQuote(await appService.getDepositQuote(newCount, newExpressTickets));
    } catch (e) {
      setQuote({
        status: "error",
        error: (e as Error).message,
        count: newCount,
        totalBondWei: "0",
        bondsWei: [],
        expressTicketCount: 0,
        expressTicketsToUse: 0,
      });
    } finally {
      setIsQuoteLoading(false);
    }
  };

  useEffect(() => {
    appService
      .getNetworkNodeFee()
      .then((fee) => setNodeFee(fee.nodeFee))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => refreshQuote(count, expressTickets), 300);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, expressTickets]);

  const handleCountChange = (value: string) => {
    const parsed = Math.floor(Number(value));
    if (Number.isNaN(parsed)) return;
    const next = Math.min(Math.max(parsed, 1), MAX_VALIDATORS);
    setCount(next);
    setExpressTickets((tickets) => Math.min(tickets, next));
  };

  const handleExpressTicketsChange = (value: string) => {
    const parsed = Math.floor(Number(value));
    if (Number.isNaN(parsed)) return;
    const max = Math.min(quote?.expressTicketCount ?? 0, count);
    setExpressTickets(Math.min(Math.max(parsed, 0), max));
  };

  const handleDepositClick = async () => {
    setTxs([]);
    setDepositResponse(undefined);
    setWaitResponse(undefined);
    setIsDepositing(true);
    try {
      const w3s = await appService.getW3sStatus();
      setW3sStatus(w3s);
      if (w3s.status !== "success") return;

      const response = await appService.megapoolDeposit(count, expressTickets);
      setDepositResponse(response);
      if (response.status !== "success" || !response.txHash) return;
      setTxs([response.txHash]);

      const wait = await appService.wait(response.txHash);
      setWaitResponse(wait);
      if (wait.status !== "success") return;
      onDone();
    } catch (e) {
      setDepositResponse({ status: "error", error: (e as Error).message });
    } finally {
      setIsDepositing(false);
      refreshQuote(count, expressTickets);
    }
  };

  const can = quote?.canDeposit;
  const reasons = isQuoteLoading ? [] : cannotDepositReasons(quote);
  const totalBond = quote?.totalBondWei ?? "0";
  const usableCredit = can?.canUseCredit ? toBigIntWei(can.usableCreditBalance) : 0n;
  const creditUsed = usableCredit > toBigIntWei(totalBond) ? toBigIntWei(totalBond) : usableCredit;
  const fromWallet = toBigIntWei(totalBond) - creditUsed;
  const canSubmit = Boolean(can?.canDeposit) && !isQuoteLoading && !isDepositing;

  return (
    <div className="create-minipool-container">
      <Typography variant="h5">Create megapool validators</Typography>
      <Typography variant="body1" sx={{ marginTop: 1, maxWidth: 560 }}>
        Each validator needs an ETH bond from your node wallet. Rocket Pool adds
        the rest up to 32 ETH. Staking RPL is optional.
      </Typography>

      <Box sx={{ display: "flex", gap: 2, marginTop: 3, flexWrap: "wrap", justifyContent: "center" }}>
        <TextField
          label="Number of validators"
          type="number"
          value={count}
          onChange={(e) => handleCountChange(e.target.value)}
          inputProps={{ min: 1, max: MAX_VALIDATORS }}
          disabled={isDepositing}
          sx={{ width: 200 }}
        />
        {(quote?.expressTicketCount ?? 0) > 0 && (
          <TextField
            label={`Express queue tickets (you have ${quote?.expressTicketCount})`}
            type="number"
            value={expressTickets}
            onChange={(e) => handleExpressTicketsChange(e.target.value)}
            inputProps={{ min: 0, max: Math.min(quote?.expressTicketCount ?? 0, count) }}
            disabled={isDepositing}
            sx={{ width: 280 }}
          />
        )}
      </Box>

      <Box sx={{ marginTop: 2, minHeight: 72 }}>
        {isQuoteLoading ? (
          <CircularProgress size={24} />
        ) : (
          quote?.status !== undefined && (
            <>
              <Typography variant="body1">
                Total bond: <b>{toEtherString(totalBond, 2)} ETH</b>
                {count > 1 && quote.bondsWei.length > 0 && (
                  <> ({quote.bondsWei.map((b) => toEtherString(b, 2)).join(" + ")} ETH)</>
                )}
              </Typography>
              {creditUsed > 0n && (
                <Typography variant="body2">
                  {toEtherString(creditUsed.toString())} ETH from your credit balance,{" "}
                  {toEtherString(fromWallet.toString())} ETH from your node wallet
                </Typography>
              )}
              <Typography variant="body2">
                Plus gas. Keep at least 0.05 ETH in the node wallet: it also pays
                for the automatic stake transaction later.
              </Typography>
            </>
          )
        )}
      </Box>

      <Box sx={{ display: "flex", gap: 1, justifyContent: "center", marginTop: 1 }}>
        <Chip label={`Node wallet: ${toEtherString(data?.nodeStatus?.accountBalances?.eth)} ETH`} />
        {nodeFee !== undefined && (
          <Chip label={`Node commission: ${(nodeFee * 100).toFixed(1)}%`} />
        )}
      </Box>

      {reasons.map((reason) => (
        <Alert key={reason} severity="warning" sx={{ marginTop: 2, maxWidth: 640 }}>
          {reason}
        </Alert>
      ))}

      <Alert severity="info" sx={{ marginTop: 2, maxWidth: 640, textAlign: "left" }}>
        After the deposit, each validator waits in the Rocket Pool queue. When it
        reaches the front, this node automatically sends the remaining ETH to the
        beacon chain, so keep this Dappnode online. The validator keys are
        imported into Web3Signer automatically.
      </Alert>

      <Box sx={{ marginTop: 2 }}>
        <Button disabled={!canSubmit} variant="contained" onClick={handleDepositClick}>
          {isDepositing ? (
            <CircularProgress size={24} color="primary" />
          ) : (
            `Deposit ${toEtherString(totalBond, 2)} ETH`
          )}
        </Button>
        {canCancel && (
          <Button
            variant="contained"
            color="error"
            onClick={onDone}
            disabled={isDepositing}
            sx={{ marginLeft: 2 }}
          >
            Cancel
          </Button>
        )}
      </Box>

      {w3sStatus?.status === "error" && (
        <Alert severity="error" variant="filled" sx={{ marginTop: 2 }}>
          Web3Signer is not available ({w3sStatus.error}). Install and start the
          Web3Signer package before creating validators.
        </Alert>
      )}
      {depositResponse?.error && (
        <Alert severity="error" variant="filled" sx={{ marginTop: 2 }}>
          {depositResponse.error}
        </Alert>
      )}
      {waitResponse?.error && (
        <Alert severity="error" variant="filled" sx={{ marginTop: 2 }}>
          {waitResponse.error}
        </Alert>
      )}
      <TxsLinksBox txs={txs} explorerUrl={data?.config?.explorerUrl} />
    </div>
  );
};

export default CreateValidators;
