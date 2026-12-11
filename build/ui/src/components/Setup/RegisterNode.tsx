import React, { useState, useEffect } from "react";
import {
  Typography,
  Button,
  Chip,
  TextField,
  CircularProgress,
  Tooltip,
  Alert,
} from "@mui/material";
import CopyToClipboardButton from "../Buttons/CopyToClipboardButton";
import { AppService } from "../../services/AppService";
import { RocketpoolData } from "../../types/RocketpoolData";
import { CanRegisterNode } from "../../types/CanRegisterNode";
import { isValidEthAddress, toEther, toEtherString } from "../../utils/Utils";
import { NodeCanSetWithdrawalAddress } from "../../types/NodeCanSetWithdrawalAddress";
import { RocketpoolContext } from "../Providers/Context";
import { TxResponse } from "../../types/TxResponse";
import "./registerNode.css";
import TxsLinksBox from "./TxsLinksBox";

interface RegisterNodeProps {
  data?: RocketpoolData;
  onRefreshRockpoolData: () => void;
}

const RegisterNode: React.FC<RegisterNodeProps> = ({
  data,
  onRefreshRockpoolData,
}): JSX.Element => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [txs, setTxs] = useState<string[]>([]);
  const [actionsEnabled, setActionsEnabled] = useState<boolean>(true);
  const [canRegisterNode, setCanRegisterNode] = useState<CanRegisterNode>();
  const [txResponse, setTxResponse] = useState<TxResponse>();
  const [canSetWithdrawalAddress, setCanSetWithdrawalAddress] =
    useState<NodeCanSetWithdrawalAddress>();
  const [addressEntered, setAddressEntered] = useState<string>("");
  const [addressError, setAddressError] = useState<string>("");
  const { rocketpoolValue, updateRocketpoolValue } =
    React.useContext(RocketpoolContext);

  const ethBalance = data?.nodeStatus?.accountBalances.eth ?? 0;
  const rplBalance = data?.nodeStatus?.accountBalances.rpl ?? 0;
  // One 4 ETH megapool validator plus gas for registration and the deposit.
  const RECOMMENDED_ETH = 4.1;
  const enoughEth = toEther(ethBalance) >= RECOMMENDED_ETH;
  const appService = new AppService();

  async function fetchData() {
    var canRegisterNode = await appService.canRegisterNode();
    setCanRegisterNode(canRegisterNode);
    setActionsEnabled(canRegisterNode.canRegister);
  }

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const addTx = (hash: string) => setTxs((previous) => [...previous, hash]);

  const handleRegisterNodeClick = async () => {
    try {
      setTxs([]);
      setIsLoading(true);
      setActionsEnabled(false);
      var canNodeRegister = await appService.canRegisterNode();
      if (!canNodeRegister.canRegister) {
        return;
      }
      var tx = await appService.nodeRegister();
      console.log(tx);
      setTxResponse(tx);
      if (tx.status !== "success") {
        return;
      }
      addTx(tx.txHash);
      var waitResponse = await appService.wait(tx.txHash);
      if (waitResponse.status !== "success") {
        return;
      }
      var canWithdrawalRegister =
        await appService.getNodeCanSetWithdrawalAddress(addressEntered);
      setCanSetWithdrawalAddress(canWithdrawalRegister);
      if (!canWithdrawalRegister.canSet) {
        return;
      }
      tx = await appService.nodeSetWithdrawalAddress(addressEntered);
      setTxResponse(tx);
      if (tx.status !== "success") {
        return;
      }
      addTx(tx.txHash);
      waitResponse = await appService.wait(tx.txHash);
      var canSetSmoothingPool =
        await appService.getNodeCanSetSmoothingPoolStatus();
      if (canSetSmoothingPool.status !== "success") {
        return;
      }
      tx = await appService.nodeSetSmoothingPoolStatus();
      console.log(tx);
      setTxResponse(tx);
      if (tx.status !== "success") {
        return;
      }
      addTx(tx.txHash);
      waitResponse = await appService.wait(tx.txHash);
    } finally {
      setIsLoading(false);
      setActionsEnabled(true);
      setCanSetWithdrawalAddress(undefined);
      var walletStatus = await appService.getWalletStatus();
      var nodeStatus = await appService.getNodeStatus();
      updateRocketpoolValue(
        new RocketpoolData(
          rocketpoolValue?.network,
          walletStatus,
          nodeStatus,
          rocketpoolValue?.nodeSync,
          rocketpoolValue?.networkRplPrice,
          rocketpoolValue?.config,
        )
      );
    }
  };

  const isValidAddressEntered = (address: string) => {
    return (
      isValidEthAddress(address) &&
      address !== data?.walletStatus?.accountAddress
    );
  };

  const handleAddressChange = (event: any) => {
    const newValue = event.target.value;
    setAddressEntered(newValue);
    if (!isValidAddressEntered(newValue)) {
      setAddressError(`${newValue} is not a valid Ethereum address`);
    } else {
      setAddressError("");
    }
  };

  function ErrorAlertBox(): JSX.Element {
    return (
      <>
        {canRegisterNode?.error && (
          <Alert
            severity="error"
            sx={{ marginTop: 2, marginBottom: 2 }}
            variant="filled"
          >
            {canRegisterNode?.error}
          </Alert>
        )}
        {canSetWithdrawalAddress?.error && (
          <Alert
            severity="error"
            sx={{ marginTop: 2, marginBottom: 2 }}
            variant="filled"
          >
            {canSetWithdrawalAddress?.error}
          </Alert>
        )}
        {txResponse?.error && (
          <Alert
            severity="error"
            sx={{ marginTop: 2, marginBottom: 2 }}
            variant="filled"
          >
            {txResponse?.error}
          </Alert>
        )}
      </>
    );
  }

  return (
    <div className="register-node-container">
      <div className="actions-container">
        <div>
          <Typography variant="h5">
            Configure your withdrawal address
          </Typography>
          <Typography variant="body1">
            This address will be able to perform the withdrawal of your staking
            rewards. You must be sure that you have access to it.
          </Typography>
        </div>
        <div>
          <TextField
            value={addressEntered}
            onChange={handleAddressChange}
            fullWidth
            label="Enter your withdrawal address"
            id="fullWidth"
            error={!!addressError}
            helperText={addressError}
            sx={{ marginTop: 2 }}
          />
        </div>
        <div className="register-button-container">
          <Button
            disabled={
              !canRegisterNode?.canRegister ||
              !isValidAddressEntered(addressEntered) ||
              !actionsEnabled ||
              isLoading
            }
            variant="contained"
            onClick={() => handleRegisterNodeClick()}
          >
            {" "}
            {isLoading ? (
              <CircularProgress size={24} color="primary" />
            ) : (
              "Register node"
            )}
          </Button>
        </div>
        <TxsLinksBox txs={txs} explorerUrl={data?.config?.explorerUrl} />
        <ErrorAlertBox />
      </div>
      <div className="info-container">
        <br />
        <Typography variant="h5">Info</Typography>
        <div className="rpl-eth-chip-container">
          <Tooltip title="Current RPL price in ETH">
            <Chip
              label={`1 RPL = ${toEtherString(
                data?.networkRplPrice?.rplPrice ?? 0
              )} ETH`}
            />
          </Tooltip>
        </div>

        <div>
          <Typography variant="body1">
            Registering costs only gas. Each megapool validator then needs a{" "}
            <b>4 ETH bond</b>, plus a little ETH for gas (we recommend keeping
            at least <b>0.1 ETH</b> extra). Staking RPL is optional.
          </Typography>
        </div>
        <br />
        <Typography variant="body1">
          Transfer tokens to your address:
          <br />
          <strong>{data?.walletStatus?.accountAddress}</strong>
          <CopyToClipboardButton
            value={data?.walletStatus?.accountAddress}
            fontSize="small"
          />
        </Typography>
        <br />
        <div>
          <Typography variant="h6">Balances</Typography>
          <Chip
            label={`${toEtherString(ethBalance)} ETH`}
            color={enoughEth ? "primary" : "warning"}
          />{" "}
          <Chip label={`${toEtherString(rplBalance)} RPL`} />
        </div>
      </div>
    </div>
  );
};

export default RegisterNode;
