import { LocationPickerView } from "../components/LocationPickerView";
import { useMapPicker } from "../hooks/useMapPicker";

export type { Point, PlaceDetails } from "../types/pick-location-screen";

export default function PickLocationScreen() {
  const picker = useMapPicker();
  return <LocationPickerView picker={picker} statusBarStyle="light" />;
}
