import { LocationPickerView } from "../components/LocationPickerView";
import { useRegistrationMapPicker } from "../hooks/useRegistrationMapPicker";

export default function DriverLocationScreen() {
  const picker = useRegistrationMapPicker();
  return <LocationPickerView picker={picker} />;
}
