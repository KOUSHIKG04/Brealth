import { userErrorMessage } from "@startup/contracts";
import { useDoctorProfileEditor } from "../hooks/useDoctorProfileEditor";
import { PersonalAddressField } from "../components/PersonalAddressField";
import type { PersonalAddressFieldProps } from "../types/personal-address-field";
import { doctorPersonalAddressInputSchema } from "@startup/contracts";

import { View } from "react-native";

import { Button, Chip, Input, Skeleton } from "@startup/mobile-ui";
import {
  doctorLanguageName,
  doctorQualificationSchema,
} from "@startup/contracts";

import { DoctorScreen, Label, Panel } from "../../../components/DoctorScreen";
import { ui } from "../../../components/theme";

export function EditProfileScreen() {
  const {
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
  } = useDoctorProfileEditor();
  return (
    <DoctorScreen title="Edit profile" bottomNav={false}>
      <Panel>
        {profile.isLoading ? (
          <Skeleton theme="doctor" height={120} radius={12} />
        ) : null}
        {profile.error ? (
          <Label variant="label" style={ui.error}>
            {userErrorMessage(profile.error, "Could not load your profile.")}
          </Label>
        ) : null}
        {!profile.isLoading && !profile.error && !profile.data ? (
          <Label muted>Complete your doctor profile before editing it.</Label>
        ) : null}
        <DoctorProfileFields
          initialized={initialized}
          name={name}
          setName={setName}
          addressQuery={addressQuery}
          addressInitialized={addressInitialized}
          personalAddress={personalAddress}
          setPersonalAddress={setPersonalAddress}
          clinicAddress={clinicAddress}
          sameAsClinic={sameAsClinic}
          setSameAsClinic={setSameAsClinic}
          bio={bio}
          setBio={setBio}
          qualification={qualification}
          setQualification={setQualification}
          profile={profile}
          submitQualification={submitQualification}
          setError={setError}
          languages={languages}
          setLanguages={setLanguages}
          save={save}
          showToast={showToast}
        />
      </Panel>
    </DoctorScreen>
  );
}

function DoctorProfileFields({
  initialized,
  name,
  setName,
  addressQuery,
  addressInitialized,
  personalAddress,
  setPersonalAddress,
  clinicAddress,
  sameAsClinic,
  setSameAsClinic,
  bio,
  setBio,
  qualification,
  setQualification,
  profile,
  submitQualification,
  setError,
  languages,
  setLanguages,
  save,
  showToast,
}: {
  initialized: boolean;
  name: string;
  setName: import("react").Dispatch<import("react").SetStateAction<string>>;
  addressQuery: ReturnType<typeof useDoctorProfileEditor>["addressQuery"];
  addressInitialized: boolean;
  personalAddress: PersonalAddressFieldProps["value"];
  setPersonalAddress: PersonalAddressFieldProps["onChange"];
  clinicAddress: PersonalAddressFieldProps["clinicAddress"];
  sameAsClinic: boolean;
  setSameAsClinic: PersonalAddressFieldProps["setSameAsClinic"];
  bio: string;
  setBio: import("react").Dispatch<import("react").SetStateAction<string>>;
  qualification: string;
  setQualification: import("react").Dispatch<
    import("react").SetStateAction<string>
  >;
  profile: ReturnType<typeof useDoctorProfileEditor>["profile"];
  submitQualification: import("@tanstack/react-query").UseMutationResult<
    boolean,
    Error,
    void,
    unknown
  >;
  setError: import("react").Dispatch<import("react").SetStateAction<string>>;
  languages: string;
  setLanguages: import("react").Dispatch<
    import("react").SetStateAction<string>
  >;
  save: ReturnType<typeof useDoctorProfileEditor>["save"];
  showToast: (input: import("@startup/mobile-ui").ToastInput) => string;
}) {
  if (!initialized) return null;
  const savedQualification =
    profile.data?.qualification_claim ?? profile.data?.qualification ?? "";
  return (
    <>
      <Input label="Full name" value={name} onChangeText={setName} />
      {addressQuery.isError ? (
        <Button
          theme="doctor"
          label="Retry loading address"
          onPress={() => {
            void addressQuery.refetch();
          }}
        />
      ) : addressInitialized ? (
        <PersonalAddressField
          value={personalAddress}
          onChange={setPersonalAddress}
          clinicAddress={clinicAddress}
          sameAsClinic={sameAsClinic}
          setSameAsClinic={setSameAsClinic}
        />
      ) : (
        <Skeleton theme="doctor" height={54} radius={12} />
      )}
      <Input label="About" value={bio} onChangeText={setBio} multiline />
      <Input
        label="Qualifications"
        value={qualification}
        onChangeText={setQualification}
        placeholder="e.g. MBBS, MD"
        maxLength={160}
      />
      <Label muted>
        Approved qualifications:{" "}
        {profile.data?.qualification ?? "Not verified yet"}
      </Label>
      {qualification.trim() !== savedQualification ? (
        <Button
          loading={submitQualification.isPending}
          theme="doctor"
          label={
            submitQualification.isPending
              ? "Submitting…"
              : "Submit qualifications for review"
          }
          disabled={
            submitQualification.isPending ||
            !doctorQualificationSchema.safeParse(qualification).success
          }
          onPress={() => {
            setError("");
            submitQualification.mutate();
          }}
        />
      ) : null}
      <Input
        label="Languages (separated by commas)"
        value={languages}
        onChangeText={setLanguages}
        placeholder="English, Hindi, Kannada"
      />
      <View style={ui.wrap}>
        {Array.from(
          new Set(languages.split(",").map(doctorLanguageName).filter(Boolean))
        ).map((language) => (
          <Chip key={language} label={language} theme="doctor" />
        ))}
      </View>
      <Button
        loading={save.isPending}
        theme="doctor"
        label={save.isPending ? "Saving…" : "Save profile"}
        disabled={save.isPending || !addressInitialized}
        onPress={() => {
          setError("");
          if (
            !doctorPersonalAddressInputSchema.safeParse(personalAddress).success
          ) {
            showToast({
              title: "Complete your personal address",
              message: "Enter the building, locality, city, state and pincode.",
              type: "error",
            });
            return;
          }
          save.mutate();
        }}
      />
    </>
  );
}
