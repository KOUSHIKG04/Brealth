import { userErrorMessage } from "@startup/contracts";
import { emptyPersonalAddress } from "../utils/personalAddressConstants";
import { usePersonalAddress } from "./usePersonalAddress";
import { getMyDoctorPersonalAddress } from "@startup/data-access";
import { useToastFeedback } from "@startup/mobile-ui";
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@startup/mobile-ui";
import {
  doctorLanguageCode,
  doctorLanguageName,
  doctorQualificationSchema,
} from "@startup/contracts";
import {
  getMyDoctorProfile,
  submitMyDoctorQualification,
  updateMyDoctorProfile,
} from "@startup/data-access";
import {
  mobileSession,
  supabase,
  useMobileSession,
} from "../../../services/supabase";

export function useDoctorProfileEditor() {
  const client = useQueryClient();
  const { showToast } = useToast();
  const { profile: sessionProfile } = useMobileSession();
  const profile = useQuery({
    queryKey: ["my-doctor-profile", sessionProfile?.doctor?.id],
    queryFn: () => getMyDoctorProfile(supabase!),
    enabled: Boolean(supabase && sessionProfile?.doctor?.id),
  });
  const addressQuery = useQuery({
    queryKey: ["my-doctor-personal-address", sessionProfile?.doctor?.id],
    queryFn: () => getMyDoctorPersonalAddress(supabase!),
    enabled: Boolean(supabase && sessionProfile?.doctor?.id),
  });
  const ownedClinics =
    profile.data?.facilities.filter(
      (f) => f.active && f.facility_kind === "clinic" && f.can_edit_clinic
    ) ?? [];
  const clinic = ownedClinics.length === 1 ? ownedClinics[0] : undefined;
  const clinicAddress = clinic
    ? {
        ...emptyPersonalAddress,
        building: clinic.address.slice(0, 160),
        street: clinic.address.slice(160, 360),
        instructions: clinic.address.slice(360),
        locality: clinic.locality ?? "",
        city: clinic.city ?? "",
        state: clinic.state ?? "",
        pincode: clinic.pincode ?? "",
        latitude: clinic.latitude ?? null,
        longitude: clinic.longitude ?? null,
      }
    : undefined;
  const { personalAddress, setPersonalAddress, sameAsClinic, setSameAsClinic } =
    usePersonalAddress(clinicAddress);
  const [addressInitialized, setAddressInitialized] = useState(false);
  useEffect(() => {
    if (!addressQuery.isSuccess || addressInitialized) return;
    const a = addressQuery.data;
    if (a)
      setPersonalAddress({
        ...emptyPersonalAddress,
        building: a.building ?? "",
        street: a.street ?? "",
        locality: a.locality ?? "",
        city: a.city ?? "",
        state: a.state ?? "",
        pincode: a.pincode ?? "",
        latitude: a.latitude,
        longitude: a.longitude,
      });
    setAddressInitialized(true);
  }, [
    addressQuery.isSuccess,
    addressQuery.data,
    addressInitialized,
    setPersonalAddress,
  ]);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [qualification, setQualification] = useState("");
  const [languages, setLanguages] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState("");
  useToastFeedback({ error });

  useEffect(() => {
    if (!profile.data || initialized) return;
    setName(profile.data.full_name);
    setBio(profile.data.bio ?? "");
    setQualification(
      profile.data.qualification_claim ?? profile.data.qualification ?? ""
    );
    setLanguages(profile.data.languages.map(doctorLanguageName).join(", "));
    setInitialized(true);
  }, [profile.data, initialized]);

  const save = useMutation({
    mutationFn: () =>
      updateMyDoctorProfile(supabase!, {
        personalAddress,
        fullName: name.trim(),
        bio: bio.trim(),
        languages: Array.from(
          new Set(languages.split(",").map(doctorLanguageCode).filter(Boolean))
        ),
      }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["my-doctor-profile"] }),
        client.invalidateQueries({ queryKey: ["my-doctor-personal-address"] }),
        client.invalidateQueries({ queryKey: ["my-doctor-locations"] }),
      ]);
      await mobileSession.refresh();
      showToast({ title: "Profile saved", type: "success" });
      if (router.canGoBack()) router.back();
      else router.replace("/profile");
    },
    onError: (cause) =>
      setError(userErrorMessage(cause, "Could not save profile.")),
  });
  const submitQualification = useMutation({
    mutationFn: () =>
      submitMyDoctorQualification(
        supabase!,
        doctorQualificationSchema.parse(qualification)
      ),
    onSuccess: async () => {
      setError("");
      await client.invalidateQueries({ queryKey: ["my-doctor-profile"] });
      showToast({
        title: "Qualifications sent for review",
        message:
          "Company Admin will compare them with your degree certificate.",
        type: "success",
      });
    },
    onError: (cause) =>
      showToast({
        title: "Qualifications not submitted",
        message: userErrorMessage(cause, "Please try again."),
        type: "error",
      }),
  });

  return {
    showToast,
    profile,
    addressQuery,
    personalAddress,
    setPersonalAddress,
    addressInitialized,
    name,
    setName,
    bio,
    setBio,
    qualification,
    setQualification,
    languages,
    setLanguages,
    initialized,
    error,
    setError,
    clinicAddress,
    sameAsClinic,
    setSameAsClinic,
    save,
    submitQualification,
  };
}
