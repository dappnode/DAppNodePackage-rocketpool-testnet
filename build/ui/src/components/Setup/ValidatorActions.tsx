import { Button } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import AddIcon from "@mui/icons-material/Add";
import { Config } from "../../types/AppConfig";

function ValidatorActions({
  config,
  onAddValidatorsClick,
  isLoading,
}: {
  config?: Config
  onAddValidatorsClick: () => void;
  isLoading: boolean;
}) {
  return (
    <>
      <div className="button-container">
        <Button
          disabled={isLoading}
          variant="contained"
          endIcon={<AddIcon />}
          onClick={onAddValidatorsClick}
        >
          Add validators
        </Button>
      </div>
      <div className="button-container">
        <Button
          href={`${config?.brainUIUrl}`}
          variant="contained"
          color="primary"
          target="_blank"
          rel="noopener"
          endIcon={<OpenInNewIcon />}
        >
          Check validators
        </Button>
      </div>
      <div className="button-container">
        <Button
          href={`http://my.dappnode/packages/my/${config?.package}.eth/backup`}
          variant="contained"
          color="primary"
          target="_blank"
          rel="noopener"
          endIcon={<OpenInNewIcon />}
        >
          Backup
        </Button>
      </div>
    </>
  );
}

export default ValidatorActions;
