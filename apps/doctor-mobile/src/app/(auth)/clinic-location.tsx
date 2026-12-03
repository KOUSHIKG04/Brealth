import { LocationPickerView } from "../../features/locations/components/LocationPickerView";
import { useClinicMapPicker } from "../../features/locations/hooks/useClinicMapPicker";

export default function ClinicLocationScreen() {
  const picker = useClinicMapPicker();
  return <LocationPickerView picker={picker} statusBarStyle="dark" />;
}
