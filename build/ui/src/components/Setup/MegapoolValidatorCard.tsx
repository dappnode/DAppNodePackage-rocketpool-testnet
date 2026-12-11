import React from "react";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Button, Card, CardContent, Chip, Tooltip, Typography } from "@mui/material";
import CopyToClipboardButton from "../Buttons/CopyToClipboardButton";
import { MegapoolValidator } from "../../types/MegapoolStatus";
import { toEtherString } from "../../utils/Utils";
import ImportToSignerDialog from "./ImportToSignerDialog";
import "./minipool.css";

const COLORS = {
  success: "#81C784",
  warning: "#FFC107",
  error: "#E57373",
  info: "#90CAF9",
  neutral: "#E0E0E0",
} as const;

interface StatusInfo {
  label: string;
  color: string;
  help: string;
}

// Lifecycle of a Saturn megapool validator:
// queue -> prestake (1 ETH on the beacon chain) -> staked (remaining 31 ETH) -> exiting -> exited
export function megapoolValidatorStatus(v: MegapoolValidator): StatusInfo {
  if (v.dissolved) {
    return { label: "Dissolved", color: COLORS.error, help: "The validator was dissolved." };
  }
  if (v.exited) {
    return { label: "Exited", color: COLORS.neutral, help: "The validator has exited." };
  }
  if (v.exiting) {
    return { label: "Exiting", color: COLORS.warning, help: "The validator is exiting the beacon chain." };
  }
  if (v.locked) {
    return { label: "Locked", color: COLORS.warning, help: "The validator is locked by the protocol." };
  }
  if (v.inQueue) {
    const position =
      v.queuePosition !== null && v.queuePosition !== undefined
        ? ` #${Number(v.queuePosition) + 1}`
        : "";
    return {
      label: `In queue${position}`,
      color: COLORS.info,
      help: `Waiting in the ${v.expressUsed ? "express" : "standard"} queue for ETH from the staking pool.`,
    };
  }
  if (v.inPrestake) {
    return {
      label: "Prestaked",
      color: COLORS.info,
      help: "1 ETH is on the beacon chain. The node will stake the remaining ETH automatically.",
    };
  }
  if (v.staked && v.activated) {
    return { label: "Active", color: COLORS.success, help: "The validator is active on the beacon chain." };
  }
  if (v.staked) {
    return {
      label: "Pending activation",
      color: COLORS.info,
      help: "Fully staked, waiting for activation on the beacon chain.",
    };
  }
  return { label: "Pending", color: COLORS.neutral, help: "" };
}

function MegapoolValidatorCard({
  data,
  beaconchaInUrl,
}: {
  data: MegapoolValidator;
  beaconchaInUrl?: string;
}): JSX.Element {
  const [importDialogOpen, setImportDialogOpen] = React.useState<boolean>(false);
  const status = megapoolValidatorStatus(data);
  const pubkey = data.pubKey.replace(/^0x/, "");
  const hasIndex = data.beaconStatus?.exists && data.validatorIndex > 0;
  const balance = data.beaconStatus?.exists ? data.beaconStatus.balance : undefined;

  return (
    <Card sx={{ maxWidth: 275, margin: 1, boxShadow: 4, borderRadius: 2 }}>
      <CardContent>
        <div className="chip-container">
          <div className="chip-with-clipboard-container">
            <Tooltip title={hasIndex ? "Validator index" : "Megapool validator ID"}>
              <Chip label={hasIndex ? `#${data.validatorIndex}` : `ID ${data.validatorId}`} />
            </Tooltip>
            <CopyToClipboardButton value={`0x${pubkey}`} fontSize="small" />
          </div>
          <Tooltip title={status.help}>
            <Chip label={status.label} sx={{ backgroundColor: status.color }} />
          </Tooltip>
        </div>

        <Typography color="text.secondary" className="minipool-ether">
          {balance !== undefined
            ? `${toEtherString((BigInt(balance) * 1000000000n).toString())} ETH` // beacon balance is in gwei
            : "Not on the beacon chain yet"}
        </Typography>

        <Typography variant="body2">
          Type: Megapool
          {data.expressUsed && " (express queue)"}
        </Typography>

        <div className="explorer-button-container">
          <Button
            href={`${beaconchaInUrl}/validator/0x${pubkey}`}
            variant="outlined"
            color="primary"
            target="_blank"
            rel="noopener"
            endIcon={<OpenInNewIcon />}
            className="minipool-button"
          >
            View on Beaconcha.in
          </Button>
          <Button
            variant="contained"
            color="primary"
            onClick={() => setImportDialogOpen(true)}
            className="minipool-button"
            sx={{ marginTop: 2 }}
          >
            Import to Web3Signer
          </Button>
        </div>
        <ImportToSignerDialog
          openDialog={importDialogOpen}
          setOpenDialog={setImportDialogOpen}
          pubkey={pubkey}
        />
      </CardContent>
    </Card>
  );
}

export default MegapoolValidatorCard;
