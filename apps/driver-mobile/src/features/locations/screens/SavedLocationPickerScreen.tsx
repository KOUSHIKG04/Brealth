import { LocationPickerView } from "../components/LocationPickerView";
import { useSavedLocationPicker } from "../hooks/useSavedLocationPicker";

export default function PickLocationScreen() {
  const picker = useSavedLocationPicker();
  return <LocationPickerView picker={picker} />;
}
