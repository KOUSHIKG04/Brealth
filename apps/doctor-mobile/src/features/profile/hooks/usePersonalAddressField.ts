import type { PersonalAddressFieldProps } from "../types/personal-address-field";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToast } from "@startup/mobile-ui";
import type { ChosenMapLocation } from "../../locations/types/location-draft";
import { useMobileSession } from "../../../services/supabase";
import { useLocationDraft } from "../../locations/stores/locationDraft";

export function usePersonalAddressField({
  value,
  onChange,
}: Pick<PersonalAddressFieldProps, "value" | "onChange">) {
  const { profile } = useMobileSession();
  const [open, setOpen] = useState(false);
  const waitingForMap = useRef(false);
  const clear = useLocationDraft.getState().clear;
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const applyChosenLocation = useEffectEvent((chosen: ChosenMapLocation) => {
    if (!waitingForMap.current) return;
    waitingForMap.current = false;
    onChange({
      ...value,
      latitude: chosen.latitude,
      longitude: chosen.longitude,
      street: chosen.street,
      locality: chosen.locality,
      city: chosen.city,
      state: chosen.state,
      pincode: chosen.pincode,
    });
    clear();
    setOpen(true);
  });
  useEffect(() => {
    let mounted = true;
    const unsubscribe = useLocationDraft.subscribe(({ chosen }) => {
      if (!chosen || !waitingForMap.current) return;
      // Consume the draft after the store finishes notifying listeners.
      queueMicrotask(() => {
        if (mounted && useLocationDraft.getState().chosen === chosen)
          applyChosenLocation(chosen);
      });
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);
  const set = (
    key: "building" | "street" | "locality" | "city" | "state" | "pincode",
    text: string
  ) => onChange({ ...value, [key]: text });
  const summary = [
    value.building,
    value.street,
    value.locality,
    value.city,
    value.state,
    value.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    profile,
    open,
    setOpen,
    waitingForMap,
    clear,
    showToast,
    insets,
    set,
    summary,
  };
}
