import { userErrorMessage } from "@startup/contracts";
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import {
  appointmentRecoveryView,
  type ClinicAppointment,
} from "@startup/contracts";
import { AppointmentRecoveryDialog, Button } from "@startup/mobile-ui";
import { Heading, Label, Panel } from "../../../components/DoctorScreen";
import { useAppointmentRecovery } from "../hooks/useAppointmentRecovery";
import type { RecoveryIntent } from "../types/appointment-recovery";
import { appointmentMoney } from "@startup/contracts";

function RecoveryAction({
  item,
  intent,
  onClose,
}: {
  item: ClinicAppointment;
  intent: RecoveryIntent;
  onClose: () => void;
}) {
  const { times, mutation } = useAppointmentRecovery(item, intent, onClose);
  const rescheduling = intent === "reschedule";
  const error = recoveryError(mutation.error, rescheduling && times.isError);
  return (
    <AppointmentRecoveryDialog
      visible
      theme="doctor"
      title={recoveryTitles[intent]}
      actionLabel={rescheduling ? "Confirm new time" : "Confirm decision"}
      description={recoveryDescription(intent)}
      requireReason={intent !== "no_show"}
      busy={mutation.isPending}
      loading={rescheduling && times.isLoading}
      times={
        rescheduling
          ? (times.data ?? []).map((slot) => ({
              value: slot.window_id,
              day: new Date(slot.starts_at).toLocaleDateString("en-CA", {
                timeZone: slot.timezone,
              }),
              dayLabel: new Date(slot.starts_at).toLocaleDateString("en-IN", {
                timeZone: slot.timezone,
                dateStyle: "medium",
              }),
              label: new Date(slot.starts_at).toLocaleTimeString("en-IN", {
                timeZone: slot.timezone,
                hour: "numeric",
                minute: "2-digit",
              }),
              fee: appointmentMoney(Number(slot.fee_minor), slot.currency),
            }))
          : undefined
      }
      error={error}
      onRetry={() => {
        mutation.reset();
        if (rescheduling) void times.refetch();
      }}
      onClose={onClose}
      onSubmit={(value) => mutation.mutate(value)}
    />
  );
}

function recoveryError(error: unknown, timesError: boolean) {
  if (error)
    return userErrorMessage(
      error,
      "Could not update this appointment. Refresh and retry."
    );
  return timesError ? "Could not load available times." : undefined;
}

function recoveryDescription(intent: RecoveryIntent) {
  if (intent === "no_show")
    return "Confirm the patient did not attend. A checked-in patient may still be waiting because the clinic is delayed.";
  if (intent === "reschedule")
    return "The replacement keeps this patient, doctor and visit type. Confirm the new time and fee before continuing.";
  return "Your decision and note will be visible to the patient.";
}

const recoveryTitles: Record<RecoveryIntent, string> = {
  reschedule: "Reschedule appointment",
  no_show: "Mark patient no-show?",
  doctor_unavailable: "Doctor unavailable",
  approve: "Approve request",
  reject: "Decline request",
};

export function AppointmentRecoveryPanel({
  item,
  now = Date.now(),
}: {
  item: ClinicAppointment;
  now?: number;
}) {
  const [intent, setIntent] = useState<RecoveryIntent | null>(null);
  const view = appointmentRecoveryView(item, now);
  const request = item.recovery?.request;
  if (!item.recovery?.can_manage && !item.recovery?.rescheduled_to_id)
    return null;
  return (
    <Panel>
      <Heading>{view.staffStatus}</Heading>
      {view.message ? <Label>{view.message}</Label> : null}
      <AppointmentRecoveryRequest
        request={request}
        item={item}
        setIntent={setIntent}
      />
      {view.canMarkNoShow ? (
        <Button
          theme="doctor"
          variant="outline"
          label="Mark patient no-show"
          onPress={() => setIntent("no_show")}
        />
      ) : null}
      {view.canMarkDoctorUnavailable ? (
        <Button
          theme="doctor"
          variant="outline"
          label="Doctor unavailable"
          onPress={() => setIntent("doctor_unavailable")}
        />
      ) : null}
      {view.canReschedule ? (
        <Button
          theme="doctor"
          label="Reschedule appointment"
          onPress={() => setIntent("reschedule")}
        />
      ) : null}
      {item.recovery?.rescheduled_to_id ? (
        <Button
          theme="doctor"
          label="View replacement booking"
          onPress={() =>
            router.push({
              pathname: "/appointment-details",
              params: { appointmentId: item.recovery!.rescheduled_to_id! },
            })
          }
        />
      ) : null}
      {intent ? (
        <RecoveryAction
          key={`${item.id}-${intent}`}
          item={item}
          intent={intent}
          onClose={() => setIntent(null)}
        />
      ) : null}
    </Panel>
  );
}

function AppointmentRecoveryRequest({
  request,
  item,
  setIntent,
}: {
  request:
    | {
        id: string;
        kind: "reschedule" | "review";
        reason: string;
        status: "pending" | "approved" | "rejected" | "withdrawn";
        row_version: string;
        target_starts_at: string | null;
        decision_note: string | null;
        replacement_id: string | null;
      }
    | null
    | undefined;
  item: import("@startup/contracts").ClinicAppointment;
  setIntent: import("react").Dispatch<
    import("react").SetStateAction<RecoveryIntent | null>
  >;
}) {
  return request ? (
    <View style={{ gap: 8 }}>
      <Label>
        {request.kind === "reschedule" ? "Reschedule" : "Attendance review"}{" "}
        request · {request.status}
      </Label>
      <Label>{request.reason}</Label>
      {request.target_starts_at ? (
        <Label>
          Requested time:{" "}
          {new Date(request.target_starts_at).toLocaleString("en-IN", {
            timeZone: item.timezone,
          })}
        </Label>
      ) : null}
      {request.decision_note ? <Label>{request.decision_note}</Label> : null}
      {request.status === "pending" ? (
        <>
          <Button
            theme="doctor"
            label={
              request.kind === "reschedule"
                ? "Approve reschedule"
                : "Resolve review"
            }
            onPress={() => setIntent("approve")}
          />
          <Button
            theme="doctor"
            variant="outline"
            label="Decline request"
            onPress={() => setIntent("reject")}
          />
        </>
      ) : null}
    </View>
  ) : null;
}
