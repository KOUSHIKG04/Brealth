import { useState } from "react";
import type { DoctorPersonalAddressInput } from "@startup/contracts";
import { emptyPersonalAddress } from "../utils/personalAddressConstants";

export function usePersonalAddress(clinicAddress?: DoctorPersonalAddressInput) {
  const [manualAddress, setManualAddress] = useState(emptyPersonalAddress);
  const [linked, setLinked] = useState(false);

  if (linked && !clinicAddress) setLinked(false);

  return {
    personalAddress: linked && clinicAddress ? clinicAddress : manualAddress,
    setPersonalAddress: setManualAddress,
    sameAsClinic: linked && Boolean(clinicAddress),
    setSameAsClinic: setLinked,
  };
}
