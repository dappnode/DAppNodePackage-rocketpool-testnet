import React, { useState, useEffect } from "react";
import { Box, Grid, CircularProgress, Alert, Typography } from "@mui/material";
import { AppService } from "../../services/AppService";
import { RocketpoolData } from "../../types/RocketpoolData";
import { MinipoolStatus } from "../../types/MinipoolStatus";
import { MegapoolStatus } from "../../types/MegapoolStatus";
import MinipoolCard from "./MinipoolCard";
import MegapoolValidatorCard from "./MegapoolValidatorCard";
import ValidatorActions from "./ValidatorActions";
import "./minipool.css";

interface ValidatorDetailsProps {
  data?: RocketpoolData;
  onAddValidatorsClick: () => void;
}

const ValidatorDetails: React.FC<ValidatorDetailsProps> = ({
  data,
  onAddValidatorsClick,
}): JSX.Element => {
  const [megapoolStatus, setMegapoolStatus] = useState<MegapoolStatus>();
  const [minipoolStatus, setMinipoolStatus] = useState<MinipoolStatus>();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const appService = new AppService();
  const hasMinipools = (data?.nodeStatus?.minipoolCounts?.total ?? 0) > 0;

  async function fetchData() {
    setIsLoading(true);
    try {
      const [megapool, minipools] = await Promise.all([
        appService.getMegapoolStatus(),
        hasMinipools ? appService.getNodeMinipoolStatus() : Promise.resolve(undefined),
      ]);
      setMegapoolStatus(megapool);
      setMinipoolStatus(minipools);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
    // Validators move through the queue on their own; keep the view fresh.
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const megapoolValidators = megapoolStatus?.megapoolDetails?.validators ?? [];
  const minipools = minipoolStatus?.minipools ?? [];

  return (
    <div className="minipool-container">
      <div className="validators-container">
        <Box sx={{ width: "100%" }}>
          {isLoading && !megapoolStatus && <CircularProgress sx={{ marginTop: 1 }} />}
          {megapoolValidators.length > 0 && (
            <>
              <Typography variant="h6" sx={{ textAlign: "center", marginTop: 1 }}>
                Megapool validators
              </Typography>
              <Grid container sx={{ display: "flex", justifyContent: "center", width: "100%" }}>
                {megapoolValidators.map((validator) => (
                  <MegapoolValidatorCard
                    key={validator.validatorId}
                    data={validator}
                    beaconchaInUrl={data?.config?.beaconchaInUrl}
                  />
                ))}
              </Grid>
            </>
          )}
          {minipools.length > 0 && (
            <>
              <Typography variant="h6" sx={{ textAlign: "center", marginTop: 2 }}>
                Minipools (legacy)
              </Typography>
              <Grid container sx={{ display: "flex", justifyContent: "center", width: "100%" }}>
                {minipools.map((minipool, index) => (
                  <MinipoolCard
                    key={index}
                    data={minipool}
                    beaconchaInUrl={data?.config?.beaconchaInUrl}
                    rpExplorerUrl={data?.config?.rpExplorerUrl}
                  />
                ))}
              </Grid>
            </>
          )}
          {!isLoading && megapoolStatus && megapoolValidators.length === 0 && minipools.length === 0 && (
            <Typography variant="body1" sx={{ textAlign: "center", marginTop: 2 }}>
              This node has no validators yet.
            </Typography>
          )}
          {megapoolStatus?.error && (
            <Alert variant="filled" severity="error" sx={{ marginTop: 2 }}>
              {megapoolStatus.error}
            </Alert>
          )}
          {minipoolStatus?.error && (
            <Alert variant="filled" severity="error" sx={{ marginTop: 2 }}>
              {minipoolStatus.error}
            </Alert>
          )}
        </Box>
      </div>
      <div className="actions-container">
        <ValidatorActions
          config={data?.config}
          onAddValidatorsClick={onAddValidatorsClick}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
};

export default ValidatorDetails;
