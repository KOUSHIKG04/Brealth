import { StatusBar } from "expo-status-bar";
import { Button } from "@startup/mobile-ui";
import { Input } from "@startup/mobile-ui";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  listMyDoctorLocations,
  saveMyDoctorLocation,
  selectMyDoctorLocation,
} from "@startup/data-access";
import type {
  SavedDoctorLocation,
  SavedDoctorLocationInput,
} from "@startup/contracts";
import { colors, fontFamilies } from "@startup/design-tokens";
import {
  AppText as Text,
  Header,
  useToast,
  useToastFeedback,
} from "@startup/mobile-ui";
import { MapPin } from "lucide-react-native";
import { supabase, useMobileSession } from "../../services/supabase";
import { useLocationDraft } from "../../features/locations/stores/locationDraft";

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default function AddressDetailsScreen() {
  const params = useLocalSearchParams();
  const id = first(params.id);
  const { profile } = useMobileSession();
  const client = useQueryClient();
  const { showToast } = useToast();
  const saved = useQuery({
    queryKey: ["my-doctor-locations", profile?.doctor?.id],
    queryFn: () => listMyDoctorLocations(supabase!),
    enabled: Boolean(supabase && profile?.doctor?.id),
  });
  useToastFeedback({
    error: saved.isError
      ? "Could not load this address. Reopen the page to retry."
      : "",
  });
  const existing = saved.data?.find(
    (item: SavedDoctorLocation) => item.id === id
  );
  const chosen = useLocationDraft((state) => state.chosen);
  const clearChosen = useLocationDraft((state) => state.clear);
  const chosenForForm = chosen?.addressId === (id ?? null) ? chosen : null;
  const savedContact = useRef<{
    id: string;
    instructions: string;
    useAccountDetails: boolean;
    receiverName: string;
    receiverPhone: string;
  } | null>(null);
  const [label, setLabel] = useState("");
  const [building, setBuilding] = useState("");
  const [street, setStreet] = useState(() => first(params.street) || "");
  const [locality, setLocality] = useState(() => first(params.locality) || "");
  const [city, setCity] = useState(() => first(params.city) || "");
  const [state, setState] = useState(() => first(params.state) || "");
  const [pincode, setPincode] = useState(() => first(params.pincode) || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!existing || savedContact.current?.id === existing.id) return;
    savedContact.current = {
      id: existing.id,
      instructions: existing.instructions?.trim() ?? "",
      useAccountDetails: existing.use_account_details,
      receiverName: existing.receiver_name?.trim() ?? "",
      receiverPhone: existing.receiver_phone?.trim() ?? "",
    };
    setLabel(existing.label);
    setBuilding(existing.building || "");
    setStreet(chosenForForm?.street || existing.street || "");
    setLocality(chosenForForm?.locality || existing.locality || "");
    setCity(chosenForForm?.city || existing.city || "");
    setState(chosenForForm?.state || existing.state || "");
    setPincode(chosenForForm?.pincode || existing.pincode || "");
  }, [
    existing,
    chosenForForm?.street,
    chosenForForm?.locality,
    chosenForForm?.city,
    chosenForForm?.state,
    chosenForForm?.pincode,
  ]);

  useEffect(() => {
    if (!chosenForForm) return;
    setStreet(chosenForForm.street);
    setLocality(chosenForForm.locality);
    setCity(chosenForForm.city);
    setState(chosenForForm.state);
    setPincode(chosenForForm.pincode);
  }, [chosenForForm]);

  const mapPoint = chosenForForm ?? savedCoordinates(existing);
  const addressLabel = label.trim();

  async function save() {
    if (!supabase) return;
    const requiredFields = [
      building.trim(),
      addressLabel,
      locality.trim(),
      city.trim(),
      state.trim(),
    ];
    if (!requiredFields.every(Boolean)) {
      showToast({
        title: "Complete the address",
        message:
          "Building, locality, city, state and address name are required.",
        type: "error",
      });
      return;
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      showToast({
        title: "Check the pincode",
        message: "Enter six digits, or leave it empty.",
        type: "error",
      });
      return;
    }
    if (!mapPoint) {
      showToast({
        title: "Choose a map location",
        message: "Confirm the place on the map before saving this address.",
        type: "info",
      });
      return;
    }
    setBusy(true);
    try {
      const value: SavedDoctorLocationInput = {
        label: addressLabel,
        kind: "other",
        building: building.trim(),
        street: street.trim(),
        locality: locality.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim() || undefined,
        latitude: mapPoint.latitude,
        longitude: mapPoint.longitude,
        instructions: savedContact.current?.instructions ?? "",
        use_account_details: savedContact.current?.useAccountDetails ?? true,
        receiver_name:
          savedContact.current?.useAccountDetails === false
            ? savedContact.current.receiverName
            : undefined,
        receiver_phone:
          savedContact.current?.useAccountDetails === false
            ? savedContact.current.receiverPhone
            : undefined,
      };
      const savedId = await saveMyDoctorLocation(supabase, value, id);
      if (!id) await selectMyDoctorLocation(supabase, savedId);
      await client.invalidateQueries({ queryKey: ["my-doctor-locations"] });
      clearChosen();
      showToast({
        title: id ? "Address updated" : "Address saved",
        type: "success",
      });
      router.back();
    } catch (cause) {
      const message =
        cause instanceof Error && cause.message.includes("receiver")
          ? "Enter a receiver name and phone number starting with + and country code."
          : "Check the address and try again.";
      showToast({ title: "Could not save address", message, type: "error" });
    } finally {
      setBusy(false);
    }
  }

  const saveDisabled = busy || !mapPoint;
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Header
        title={id ? "Edit Address" : "Add New Address"}
        app="doctor"
        onBackPress={() => {
          clearChosen();
          router.back();
        }}
      />
      <SafeAreaView edges={["bottom"]} style={styles.screen}>
        <KeyboardAvoidingView
          style={styles.screen}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {!mapPoint ? (
              <Text variant="bodySmall" style={styles.muted}>
                Choose and confirm a place on the map before saving this
                address.
              </Text>
            ) : null}
            <AddressFields
              building={building}
              setBuilding={setBuilding}
              street={street}
              setStreet={setStreet}
              locality={locality}
              setLocality={setLocality}
              city={city}
              setCity={setCity}
              state={state}
              setState={setState}
              pincode={pincode}
              setPincode={setPincode}
              label={label}
              setLabel={setLabel}
              id={id}
              mapPoint={mapPoint}
            />
            <Button
              loading={busy}
              label="Save Address"
              variant="primary"
              labelStyle={styles.saveText}
              accessibilityRole="button"
              accessibilityLabel="Save address"
              accessibilityState={{ disabled: saveDisabled }}
              disabled={saveDisabled}
              onPress={() => void save()}
              style={[styles.save, saveDisabled && styles.saveDisabled]}
            >
              <Text variant="cardHeading" style={styles.saveText}>
                {busy ? "Saving address…" : "Save Address"}
              </Text>
            </Button>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function savedCoordinates(location: SavedDoctorLocation | undefined) {
  if (location?.latitude == null || location.longitude == null) return null;
  return { latitude: location.latitude, longitude: location.longitude };
}

function AddressFields({
  building,
  setBuilding,
  street,
  setStreet,
  locality,
  setLocality,
  city,
  setCity,
  state,
  setState,
  pincode,
  setPincode,
  label,
  setLabel,
  id,
  mapPoint,
}: {
  building: string;
  setBuilding: (value: string) => void;
  street: string;
  setStreet: (value: string) => void;
  locality: string;
  setLocality: (value: string) => void;
  city: string;
  setCity: (value: string) => void;
  state: string;
  setState: (value: string) => void;
  pincode: string;
  setPincode: (value: string) => void;
  label: string;
  setLabel: (value: string) => void;
  id: string | undefined;
  mapPoint: { latitude: number; longitude: number } | null;
}) {
  return (
    <View style={styles.card}>
      <Input
        variant="unstyled"
        accessibilityLabel="Building or floor"
        label="Building / Floor *"
        labelStyle={styles.fieldLabel}
        placeholderTextColor="#9CA3AF"
        placeholder="Enter building and floor"
        value={building}
        onChangeText={setBuilding}
        style={styles.input}
      />
      <Input
        variant="unstyled"
        accessibilityLabel="Street"
        label="Street"
        labelStyle={styles.fieldLabel}
        placeholderTextColor="#9CA3AF"
        placeholder="Enter street name"
        value={street}
        onChangeText={setStreet}
        style={styles.input}
      />
      <View style={styles.localityRow}>
        <Input
          variant="unstyled"
          accessibilityLabel="Area or locality"
          label="Area / Locality *"
          labelStyle={styles.fieldLabel}
          placeholderTextColor="#9CA3AF"
          placeholder="Enter area or locality"
          value={locality}
          onChangeText={setLocality}
          containerStyle={styles.localityInput}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change map location"
          onPress={() =>
            router.push({
              pathname: "/pick-location",
              params: {
                from: "address",
                id: id ?? "",
                latitude: mapPoint ? String(mapPoint.latitude) : "",
                longitude: mapPoint ? String(mapPoint.longitude) : "",
              },
            })
          }
          style={styles.change}
        >
          <ImageBackground
            source={require("../../../assets/figma/address-map.png")}
            style={styles.changeMap}
            imageStyle={styles.changeMapImage}
            resizeMode="cover"
          >
            <View style={styles.changeContent}>
              <MapPin size={18} color={colors.doctor.primary} />
              <Text variant="labelSmall" style={styles.changeText}>
                Change
              </Text>
            </View>
          </ImageBackground>
        </Pressable>
      </View>
      <View style={styles.split}>
        <Input
          variant="unstyled"
          accessibilityLabel="City"
          label="City *"
          labelStyle={styles.fieldLabel}
          placeholderTextColor="#9CA3AF"
          placeholder="Enter city"
          value={city}
          onChangeText={setCity}
          containerStyle={styles.half}
          style={styles.input}
        />
        <Input
          variant="unstyled"
          accessibilityLabel="State"
          label="State *"
          labelStyle={styles.fieldLabel}
          placeholderTextColor="#9CA3AF"
          placeholder="Enter state"
          value={state}
          onChangeText={setState}
          containerStyle={styles.half}
          style={styles.input}
        />
      </View>
      <View style={styles.split}>
        <Input
          variant="unstyled"
          accessibilityLabel="Pincode"
          label="Pincode"
          labelStyle={styles.fieldLabel}
          placeholderTextColor="#9CA3AF"
          placeholder="Six-digit pincode"
          keyboardType="number-pad"
          maxLength={6}
          value={pincode}
          onChangeText={setPincode}
          containerStyle={styles.half}
          style={styles.input}
        />
        <Input
          variant="unstyled"
          accessibilityLabel="Save address as"
          label="Save address as *"
          labelStyle={styles.fieldLabel}
          placeholderTextColor="#9CA3AF"
          placeholder="e.g. Home"
          value={label}
          onChangeText={setLabel}
          containerStyle={styles.half}
          style={styles.input}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { padding: 16, gap: 16, paddingBottom: 56 },
  sectionTitle: {
    color: colors.doctor.text,
    fontFamily: fontFamilies.bold,
    fontSize: 20,
  },
  recommended: {
    color: colors.textSecondary,
    fontFamily: fontFamilies.regular,
    fontSize: 16,
  },
  receiver: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.white,
  },
  check: {
    width: 22,
    height: 22,
    overflow: "hidden",
    textAlign: "center",
    textAlignVertical: "center",
    borderRadius: 5,
    color: colors.white,
    backgroundColor: colors.doctor.primary,
    fontFamily: fontFamilies.bold,
  },
  strong: {
    color: colors.doctor.text,
    fontFamily: fontFamilies.semibold,
    fontSize: 16,
  },
  muted: { color: colors.textSecondary, marginTop: 3 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 17,
    gap: 13,
    padding: 1,
    marginTop: 8,
  },
  fieldLabel: {
    color: colors.doctor.text,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    height: 52,
    minHeight: 52,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: "#D9DDE0",
    borderRadius: 12,
    paddingHorizontal: 13,
    backgroundColor: colors.white,
    color: colors.doctor.text,
    fontFamily: fontFamilies.regular,
    fontSize: 15,
  },
  localityRow: { flexDirection: "row", gap: 8 },
  localityInput: { flex: 1, minWidth: 0 },
  change: {
    height: 52,
    alignSelf: "flex-end",
    width: 96,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D9DDE0",
    overflow: "hidden",
  },
  changeMap: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  changeMapImage: { opacity: 0.5 },
  changeContent: {
    alignItems: "center",
    gap: 2,
    backgroundColor: "#FFFFFFD9",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  changeText: { color: colors.doctor.primary },
  split: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
  instructions: {
    minHeight: 78,
    paddingVertical: 12,
    textAlignVertical: "top",
  },
  save: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.doctor.primary,
    marginTop: 8,
  },
  saveDisabled: { opacity: 0.65 },
  saveText: {
    color: colors.white,
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
});
