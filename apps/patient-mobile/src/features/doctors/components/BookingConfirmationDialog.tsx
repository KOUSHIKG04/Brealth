import type { Props } from "../types/booking-confirmation-dialog";

export type { Props } from "../types/booking-confirmation-dialog";

import { AppText as Text } from "@startup/mobile-ui";
import { ScrollView, View, useWindowDimensions } from "react-native";
import {
  Button,
  Checkbox,
  Loader,
  ModalSurface,
  PaymentDisclosure,
} from "@startup/mobile-ui";

import { styles } from "./DoctorProfile.styles";

export function BookingConfirmationDialog({
  confirmation,
  setOpeningConfirmation,
  setConfirmation,
  book,
  practiceId,
  serviceMode,
  slots,
  bookingOptions,
  acceptedPolicy,
  setAcceptedPolicy,
}: Props) {
  const { height } = useWindowDimensions();
  const options = bookingOptions.data;
  const paying = options?.requires_payment;
  const testPayment = paying && options?.mode === "test";
  return (
    <ModalSurface
      animationType="none"
      visible={Boolean(confirmation)}
      onShow={() => setOpeningConfirmation(false)}
      onClose={() => {
        if (!book.isPending) {
          setOpeningConfirmation(false);
          setConfirmation(null);
        }
      }}
    >
      {confirmation ? (
        <ScrollView
          style={{ maxHeight: Math.max(180, height - 160) }}
          contentContainerStyle={{ gap: 12 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text variant="sectionHeading">Confirm appointment</Text>
          <Text variant="bodyEmphasis">{confirmation.doctor}</Text>
          <Text variant="body">
            {confirmation.mode === "home"
              ? "Home visit"
              : confirmation.facility}
            {confirmation.mode === "online"
              ? " · Online consultation"
              : `\n${confirmation.address}`}
          </Text>
          <Text variant="body">
            {new Date(confirmation.startsAt).toLocaleString("en-IN", {
              timeZone: confirmation.timezone,
            })}
          </Text>
          <Text variant="bodyEmphasis">{confirmation.fee}</Text>
          {testPayment ? <Text variant="label">Test payment</Text> : null}
          <Text variant="label" style={styles.message}>
            {bookingConfirmationMessage(options)}
          </Text>
          {bookingOptions.isPending ? <Loader theme="patient" /> : null}
          {bookingOptions.isError ? (
            <Button
              label="Retry booking options"
              theme="patient"
              variant="outline"
              onPress={() => void bookingOptions.refetch()}
            />
          ) : null}
          <BookingPaymentTerms
            options={options}
            acceptedPolicy={acceptedPolicy}
            setAcceptedPolicy={setAcceptedPolicy}
            disabled={book.isPending}
          />
          {book.isError ? (
            <Text variant="label" accessibilityRole="alert">
              Booking could not be completed. Review availability and try again.
            </Text>
          ) : null}
          <BookingConfirmationActions
            paying={paying}
            options={options}
            book={book}
            bookingOptions={bookingOptions}
            acceptedPolicy={acceptedPolicy}
            confirmation={confirmation}
            practiceId={practiceId}
            serviceMode={serviceMode}
            slots={slots}
            setOpeningConfirmation={setOpeningConfirmation}
            setConfirmation={setConfirmation}
          />
        </ScrollView>
      ) : null}
    </ModalSurface>
  );
}

function BookingConfirmationActions({
  paying,
  options,
  book,
  bookingOptions,
  acceptedPolicy,
  confirmation,
  practiceId,
  serviceMode,
  slots,
  setOpeningConfirmation,
  setConfirmation,
}: {
  paying: boolean | undefined;
  options:
    | {
        auto_accept: boolean;
        requires_payment: boolean;
        can_pay_reception: boolean;
        policy_version: string;
        policy_text: string;
        hold_minutes: number;
        mode: "test" | "live";
      }
    | undefined;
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
  bookingOptions: import("@tanstack/react-query").UseQueryResult<
    {
      auto_accept: boolean;
      requires_payment: boolean;
      can_pay_reception: boolean;
      policy_version: string;
      policy_text: string;
      hold_minutes: number;
      mode: "test" | "live";
    },
    Error
  >;
  acceptedPolicy: string;
  confirmation: NonNullable<Props["confirmation"]>;
  practiceId: string;
  serviceMode: string;
  slots: {
    window_id: string;
    practice_service_id: string;
    practice_id: string;
    doctor_name: string;
    facility_name: string;
    address: string;
    starts_at: string;
    ends_at: string;
    timezone: string;
    fee_minor: string;
    currency: string;
    service_mode?: "online" | "clinic" | "home" | undefined;
    daily_bookings_remaining?: number | null | undefined;
  }[];
  setOpeningConfirmation: import("react").Dispatch<
    import("react").SetStateAction<boolean>
  >;
  setConfirmation: import("react").Dispatch<
    import("react").SetStateAction<{
      patientId: string;
      windowId: string;
      reason: string;
      practiceId: string;
      mode: string;
      doctor: string;
      facility: string;
      address: string;
      startsAt: string;
      timezone: string;
      fee: string;
      locationId?: string;
    } | null>
  >;
}) {
  return (
    <View style={styles.confirmationActions}>
      <Button
        theme="patient"
        variant="primary"
        label={
          paying
            ? "Pay & Book"
            : options?.auto_accept
              ? "Book appointment"
              : "Request appointment"
        }
        loading={book.isPending}
        disabled={
          book.isPending ||
          !options ||
          bookingOptions.isError ||
          (Boolean(paying) && acceptedPolicy !== options?.policy_version) ||
          confirmation.practiceId !== practiceId ||
          confirmation.mode !== serviceMode ||
          !slots.some((slot) => slot.window_id === confirmation.windowId)
        }
        onPress={() =>
          book.mutate({
            patientId: confirmation.patientId,
            windowId: confirmation.windowId,
            reason: confirmation.reason,
          })
        }
        style={styles.confirmationButton}
        labelStyle={styles.confirmationButtonLabel}
      />
      <Button
        theme="patient"
        variant="outline"
        label="Cancel"
        disabled={book.isPending}
        onPress={() => {
          setOpeningConfirmation(false);
          setConfirmation(null);
        }}
        style={styles.confirmationButton}
        labelStyle={styles.confirmationButtonLabel}
      />
    </View>
  );
}

function bookingConfirmationMessage(options: Props["bookingOptions"]["data"]) {
  if (options?.requires_payment)
    return `Your time is reserved for up to ${options.hold_minutes ?? 10} minutes during checkout. Your appointment is confirmed after payment is verified.`;
  if (options?.auto_accept)
    return "Your appointment will be confirmed immediately.";
  return "Send a request to the doctor. After acceptance, complete any required payment in Appointment Details.";
}

function BookingPaymentTerms({
  options,
  acceptedPolicy,
  setAcceptedPolicy,
  disabled,
}: {
  options: Props["bookingOptions"]["data"];
  acceptedPolicy: string;
  setAcceptedPolicy: Props["setAcceptedPolicy"];
  disabled: boolean;
}) {
  if (!options?.requires_payment) return null;
  return (
    <>
      <PaymentDisclosure title="Payment and refund terms">
        <Text variant="body">{options.policy_text}</Text>
      </PaymentDisclosure>
      <Checkbox
        theme="patient"
        label="I agree to these payment and refund terms"
        checked={acceptedPolicy === options.policy_version}
        onCheckedChange={(checked) =>
          setAcceptedPolicy(checked ? options.policy_version : "")
        }
        disabled={disabled}
      />
    </>
  );
}
