import type { DoctorProfileScreenProps } from "../types/doctor-profile-screen";
import { AppText as Text } from "@startup/mobile-ui";
import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import * as Crypto from "expo-crypto";
import { FadedScrollView, Header, Loader, Skeleton } from "@startup/mobile-ui";
import DoctorCard from "../components/DoctorCard";
import {
  AboutDoctor,
  BookSlots,
  HomeVisitAddress,
  OnlineConsultation,
  ProfileTabs,
} from "../components/index";
import {
  consultationFlows,
  inPersonVisitLabels,
} from "../../appointments/utils/consultationConstants";
import { formatConsultationFee } from "../utils/doctorDisplay";
import { useDoctorBooking } from "../hooks/useDoctorBooking";
import { styles } from "../components/DoctorProfile.styles";
import { BookingConfirmationDialog } from "../components/BookingConfirmationDialog";
import { BookingProgress } from "../components/BookingProgress";
import { PaymentFailedDialog } from "../components/PaymentFailedDialog";

export function DoctorProfileScreen({
  practiceId: initialPracticeId,
  serviceId,
  consultationType,
}: DoctorProfileScreenProps) {
  const controller = useDoctorBooking({
    practiceId: initialPracticeId,
    serviceId,
    consultationType,
  });
  const {
    bookingStage,
    paymentFailure,
    recoveringPayment,
    retryPayment,
    cancelFailedBooking,
    dismissPaymentFailure,
    bookingOptions,
    acceptedPolicy,
    setAcceptedPolicy,
    refresh,
    setSelectedPracticeId,
    selectedConsultationType,
    isOnline,
    serviceMode,
    setIdempotencyKey,
    confirmation,
    setConfirmation,
    setOpeningConfirmation,
    practiceQuery,
    locations,
    practiceId,
    slots,
    practice,
    book,
  } = controller;
  return (
    <View style={styles.screen}>
      <Header
        title={doctorDetailsTitle[selectedConsultationType]}
        app="patient"
        onBackPress={() => router.back()}
        titleStyle={
          selectedConsultationType === "Clinic Visit"
            ? styles.headerTitle
            : styles.onlineHeaderTitle
        }
      />
      <FadedScrollView
        onRefresh={book.isPending || confirmation ? undefined : refresh}
        refreshTheme="patient"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {practiceQuery.isLoading ? (
          <View style={styles.profileSkeleton}>
            <Skeleton theme="patient" width={56} height={56} radius={28} />
            <View style={{ flex: 1, gap: 10 }}>
              <Skeleton theme="patient" width="70%" height={18} />
              <Skeleton theme="patient" width="48%" height={14} />
            </View>
          </View>
        ) : null}
        {!practice && !practiceQuery.isLoading && !practiceQuery.isError ? (
          <Text variant="body" style={styles.message}>
            This practice is not available.
          </Text>
        ) : null}
        {practice ? (
          <>
            <DoctorCard
              variant="detail"
              name={practice.doctor_name}
              qualification={practice.qualification ?? ""}
              specialty={
                practice.specialties.map((item) => item.name).join(", ") ||
                practice.service_name
              }
              rating={practiceRatingLabel(practice)}
              showRating
              experience={`${practice.experience_years} Years Experience`}
              hideExperience
              hideFee
              distanceMeters={isOnline ? null : practice.distance_meters}
              contextLabel={practiceContextLabel(
                practice,
                selectedConsultationType
              )}
            />
            <DoctorPracticeSelector
              locations={locations}
              isOnline={isOnline}
              practiceId={practiceId}
              book={book}
              setSelectedPracticeId={setSelectedPracticeId}
              setIdempotencyKey={setIdempotencyKey}
            />
            <DoctorPracticeVisitOptions
              controller={controller}
              practice={practice}
            />
            <DoctorProfileTabSection
              controller={controller}
              practice={practice}
            />
          </>
        ) : null}
      </FadedScrollView>
      <BookingConfirmationDialog
        bookingOptions={bookingOptions}
        acceptedPolicy={acceptedPolicy}
        setAcceptedPolicy={setAcceptedPolicy}
        confirmation={confirmation}
        setOpeningConfirmation={setOpeningConfirmation}
        setConfirmation={setConfirmation}
        book={book}
        practiceId={practiceId}
        serviceMode={serviceMode}
        slots={slots}
      />
      <BookingProgress stage={bookingStage} />
      <PaymentFailedDialog
        failure={paymentFailure}
        recovering={recoveringPayment}
        timeZone={practice?.timezone}
        onRetry={() => void retryPayment()}
        onCancel={() => void cancelFailedBooking()}
        onClose={dismissPaymentFailure}
      />
    </View>
  );
}

function DoctorPracticeSelector({
  locations,
  isOnline,
  practiceId,
  book,
  setSelectedPracticeId,
  setIdempotencyKey,
}: {
  locations: ReturnType<typeof useDoctorBooking>["locations"];
  isOnline: boolean;
  practiceId: string;
  book: import("@tanstack/react-query").UseMutationResult<
    {
      appointment_id: string;
      status:
        | "pending"
        | "rejected"
        | "confirmed"
        | "in_consultation"
        | "completed"
        | "cancelled"
        | "no_show";
      requires_payment: boolean;
      reservation_expires_at: string | null;
      starts_at?: string | undefined;
    },
    Error,
    { patientId: string; windowId: string; reason: string },
    unknown
  >;
  setSelectedPracticeId: import("react").Dispatch<
    import("react").SetStateAction<string>
  >;
  setIdempotencyKey: import("react").Dispatch<
    import("react").SetStateAction<string>
  >;
}) {
  return locations.length > 1 ? (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={
        isOnline ? "Consultation provider" : "Consultation location"
      }
      style={styles.locations}
    >
      <Text variant="sectionHeading">
        {isOnline ? "Consultation provider" : "Choose a location"}
      </Text>
      {locations.map((location) => (
        <Pressable
          key={location.practice_id}
          accessibilityRole="radio"
          accessibilityState={{
            checked: location.practice_id === practiceId,
            disabled: book.isPending,
          }}
          disabled={book.isPending}
          onPress={() => {
            setSelectedPracticeId(location.practice_id);
            setIdempotencyKey(Crypto.randomUUID());
          }}
          style={[
            styles.location,
            location.practice_id === practiceId && styles.selectedLocation,
          ]}
        >
          <View
            style={[
              styles.radio,
              location.practice_id === practiceId && styles.radioSelected,
            ]}
          >
            {location.practice_id === practiceId ? (
              <View style={styles.radioDot} />
            ) : null}
          </View>
          <View style={styles.locationCopy}>
            <Text
              variant="label"
              numberOfLines={1}
              style={[
                styles.locationName,
                location.practice_id === practiceId &&
                  styles.selectedLocationText,
              ]}
            >
              {location.facility_name}
            </Text>
            {!isOnline ? (
              <Text
                variant="caption"
                numberOfLines={1}
                style={[
                  styles.message,
                  location.practice_id === practiceId &&
                    styles.selectedLocationMeta,
                ]}
              >
                {location.address}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  ) : null;
}

type DoctorBooking = ReturnType<typeof useDoctorBooking>;

type DoctorPractice = NonNullable<DoctorBooking["practice"]>;

type DoctorProfileTabProps = {
  controller: DoctorBooking;
  practice: DoctorPractice;
};

function DoctorProfileTabSection({
  controller,
  practice,
}: DoctorProfileTabProps) {
  const {
    requestedTab,
    setActiveTab,
    switchingTab,
    activeTab,
    bioQuery,
    isOnline,
  } = controller;
  return (
    <View style={styles.tabSection}>
      <ProfileTabs activeTab={requestedTab} onTabChange={setActiveTab} />
      <View style={styles.page}>
        {switchingTab ? (
          <Loader theme="patient" style={styles.tabLoader} />
        ) : activeTab === "about" ? (
          <AboutDoctor
            doctorName={practice.doctor_name}
            bio={bioQuery.data ?? practice.bio ?? null}
            facilityName={practice.facility_name}
            facilityAddress={practice.address}
            distanceMeters={isOnline ? null : practice.distance_meters}
            languages={practice.languages}
            onBack={() => router.back()}
            onGoToSlots={() => setActiveTab("slots")}
          />
        ) : (
          <DoctorProfileBookingForm
            controller={controller}
            practice={practice}
          />
        )}
      </View>
    </View>
  );
}

function DoctorProfileBookingForm({
  controller,
  practice,
}: DoctorProfileTabProps) {
  const {
    selectedConsultationType,
    homeLocationReady,
    practiceId,
    serviceMode,
    homeAddress,
    slots,
    unavailableTimes,
    profile,
    familyQuery,
    slotsQuery,
    confirmation,
    openingConfirmation,
    book,
    setOpeningConfirmation,
    setConfirmation,
    selectedLocation,
    setActiveTab,
  } = controller;
  const busy = Boolean(confirmation) || openingConfirmation || book.isPending;
  const patients = bookingPatients(profile?.patient_id, familyQuery.data);
  const homeVisit = serviceMode === "home";
  return (
    <>
      {selectedConsultationType === "Home Visit" ? (
        <Text variant="body" style={styles.message}>
          {homeLocationReady
            ? "Your saved address will be checked against the doctor’s travel radius before booking."
            : "Choose a saved address with a map pin, building and city to book a home visit."}
        </Text>
      ) : null}
      <BookSlots
        homeLocationReady={homeLocationReady}
        key={`${practiceId}:${serviceMode}`}
        timeZone={practice.timezone}
        address={
          consultationFlows[selectedConsultationType].requiresAddress
            ? homeAddress
            : undefined
        }
        consultationType={selectedConsultationType}
        slots={slots}
        unavailableTimes={unavailableTimes}
        patientOptions={patients}
        loading={slotsQuery.isLoading}
        error={slotsQuery.isError ? "Could not load available slots." : null}
        busy={busy}
        openingConfirmation={openingConfirmation}
        onGoToAbout={() => setActiveTab("about")}
        onBookAppointment={(selection) => {
          const slot = slots.find((item) => item.window_id === selection.time);
          if (!slot || book.isPending) return;
          setOpeningConfirmation(true);
          setConfirmation({
            patientId: selection.patientId,
            windowId: selection.time,
            reason: selection.reason,
            practiceId,
            mode: serviceMode,
            doctor: practice.doctor_name,
            facility: practice.facility_name,
            address: homeVisit ? homeAddress : practice.address,
            ...(homeVisit ? { locationId: selectedLocation?.id } : {}),
            startsAt: slot.starts_at,
            timezone: slot.timezone,
            fee: formatConsultationFee(slot.fee_minor, slot.currency),
          });
        }}
      />
    </>
  );
}

function bookingPatients(
  patientId: string | null | undefined,
  family: DoctorBooking["familyQuery"]["data"]
) {
  const patients = (family ?? []).map((member) => ({
    id: member.id,
    label: member.full_name,
    verified: member.verified,
  }));
  if (patientId)
    patients.unshift({ id: patientId, label: "Self", verified: true });
  return patients;
}

const doctorDetailsTitle: Record<
  DoctorBooking["selectedConsultationType"],
  string
> = {
  Online: "Doctor Details (Online Consultation)",
  "Home Visit": "Doctor Details (Home Consultation)",
  "Clinic Visit": "Doctor Details",
};

function practiceContextLabel(
  practice: DoctorPractice,
  mode: DoctorBooking["selectedConsultationType"]
) {
  if (mode === "Online") return undefined;
  if (mode === "Clinic Visit")
    return inPersonVisitLabels[practice.facility_kind];
  return consultationFlows[mode].profileContext;
}

function onlinePracticeFee(practice: DoctorPractice) {
  if (practice.online_fee_minor === null) return "Fee not published";
  return formatConsultationFee(practice.online_fee_minor, practice.currency);
}

function practiceRatingLabel(practice: DoctorPractice) {
  return practice.rating === null
    ? "No ratings yet"
    : `${practice.rating} (${practice.review_count} reviews)`;
}

function DoctorPracticeVisitOptions({
  controller,
  practice,
}: DoctorProfileTabProps) {
  const {
    selectedConsultationType,
    setActiveTab,
    setOverrideConsultationType,
    homeAddress,
  } = controller;
  const canOfferOnline =
    selectedConsultationType === "Clinic Visit" && practice.online_enabled;
  return (
    <>
      {canOfferOnline ? (
        <OnlineConsultation
          fee={onlinePracticeFee(practice)}
          onBookPress={() => {
            setOverrideConsultationType("Online");
            setActiveTab("slots");
          }}
        />
      ) : null}
      {consultationFlows[selectedConsultationType].requiresAddress ? (
        <HomeVisitAddress
          onConfirm={() => router.push("/(app)/select-location" as Href)}
          verifiedAddress={homeAddress}
        />
      ) : null}
    </>
  );
}
