import React, { useState, useEffect } from "react";
import { RocketpoolData } from "../../types/RocketpoolData";
import CreateValidators from "./CreateValidators";
import ValidatorDetails from "./ValidatorDetails";

interface ValidatorsProps {
  data?: RocketpoolData;
}

const Validators: React.FC<ValidatorsProps> = ({ data }): JSX.Element => {
  const [isCreating, setIsCreating] = useState<boolean>(false);

  const hasValidators =
    (data?.nodeStatus?.megapoolActiveValidatorCount ?? 0) > 0 ||
    Boolean(data?.nodeStatus?.megapoolDeployed) ||
    (data?.nodeStatus?.minipoolCounts?.total ?? 0) > 0;

  useEffect(() => {
    setIsCreating(!hasValidators);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {isCreating ? (
        <CreateValidators
          data={data}
          canCancel={hasValidators}
          onDone={() => setIsCreating(false)}
        />
      ) : (
        <ValidatorDetails data={data} onAddValidatorsClick={() => setIsCreating(true)} />
      )}
    </>
  );
};

export default Validators;
