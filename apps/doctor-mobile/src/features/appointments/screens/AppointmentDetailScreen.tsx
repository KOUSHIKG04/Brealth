import { View } from "react-native";
import { router } from "expo-router";
import { Button, Input, Loader } from "@startup/mobile-ui";
import {
  DoctorScreen,
  Heading,
  Label,
  Panel,
} from "../../../components/DoctorScreen";
import { ui } from "../../../components/theme";
import { useAppointmentReview } from "../hooks/useAppointmentReview";
import {
  appointmentRecoveryView,
  type ClinicAppointment,
} from "@startup/contracts";
import { AppointmentRecoveryPanel } from "../components/AppointmentRecoveryPanel";
import { AppointmentPaymentPanel } from "../components/AppointmentPaymentPanel";

export function AppointmentDetailScreen() {
  const {
    refresh,
    now,
    notes,
    setNotes,
    appointments,
    item,
    expired,
    transition,
    act,
  } = useAppointmentReview();
  return (
    <DoctorScreen
      title="Appointment details"
      bottomNav={false}
      onRefresh={refresh}
    >
      {appointments.isLoading ? (
        <Loader theme="doctor" />
      ) : appointments.isError ? (
        <Panel>
          <Label>Could not load this appointment.</Label>
          <Button
            theme="doctor"
            label="Retry"
            onPress={() => void appointments.refetch()}
          />
        </Panel>
      ) : !item ? (
        <Label>This appointment is no longer available to your account.</Label>
      ) : (
        <>
          <Heading>{item.patient_name}</Heading>
          <Label muted>
            {item.patient_age_years ?? "Age unavailable"} ·{" "}
            {item.patient_gender ?? "Gender unavailable"} ·{" "}
            {item.patient_public_code}
          </Label>
          <Label>
            {new Date(item.starts_at).toLocaleString("en-IN", {
              timeZone: item.timezone,
            })}
          </Label>
          {expired ? (
            <Panel>
              <Heading>Request expired</Heading>
              <Label>
                The request deadline or appointment time has passed. Ask the
                patient to choose a new available time.
              </Label>
            </Panel>
          ) : null}
          <Panel>
            <Label muted>
              {new Date(item.starts_at).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              · {item.facility_name}
            </Label>
            <Label muted>
              Booking {item.public_code.slice(-8)} ·{" "}
              {appointmentRecoveryView(item, now).staffStatus}
            </Label>
            <AppointmentVisitDetails item={item} />
            <AppointmentRequestActions
              item={item}
              notes={notes}
              setNotes={setNotes}
              expired={expired}
              transition={transition}
              act={act}
            />
            <AppointmentVisitLinks item={item} now={now} />
            <AppointmentQueueActions
              item={item}
              notes={notes}
              transition={transition}
              act={act}
            />
            <AppointmentRecordAction item={item} />
          </Panel>
          <AppointmentRecoveryPanel item={item} now={now} />
          <AppointmentPaymentPanel key={item.id} item={item} />
        </>
      )}
    </DoctorScreen>
  );
}

type AppointmentReview = ReturnType<typeof useAppointmentReview>;

type ReviewControls = Pick<AppointmentReview, "transition" | "act"> & {
  item: ClinicAppointment;
};

function AppointmentRequestActions({
  item,
  notes,
  setNotes,
  expired,
  transition,
  act,
}: ReviewControls & Pick<AppointmentReview, "notes" | "setNotes" | "expired">) {
  const reviewing =
    item.status === "pending" && !item.confirmation_payment_pending;
  const showingNotes =
    reviewing || ["waiting", "called"].includes(item.queue_state ?? "");
  const busyAction = pendingAction(item, transition);
  const note = notes[item.id] ?? "";
  return (
    <>
      {showingNotes ? (
        <Input
          label={
            item.status === "pending"
              ? "Reason for rejection"
              : "Reason for hold"
          }
          value={note}
          onChangeText={(value) =>
            setNotes((current) => ({ ...current, [item.id]: value }))
          }
          multiline
        />
      ) : null}
      {reviewing ? (
        <View style={ui.row}>
          <Button
            loading={busyAction === "approve"}
            theme="doctor"
            label="Accept"
            disabled={transition.isPending || expired}
            onPress={() => act(item, "approve")}
          />
          <Button
            loading={busyAction === "reject"}
            theme="doctor"
            variant="outline"
            label="Reject"
            disabled={transition.isPending || !note.trim()}
            onPress={() => act(item, "reject")}
          />
        </View>
      ) : null}
    </>
  );
}

function AppointmentQueueActions({
  item,
  transition,
  act,
  notes,
}: ReviewControls & Pick<AppointmentReview, "notes">) {
  const busyAction = pendingAction(item, transition);
  const queue = appointmentQueueControls(item);
  const startDisabled =
    transition.isPending || item.clinic_queue?.can_call === false;
  return (
    <>
      {queue.canScan ? (
        <Button
          theme="doctor"
          label="Scan patient check-in QR"
          onPress={() => router.push("/scan-qr")}
        />
      ) : null}
      {queue.canStartWaiting ? (
        <Button
          loading={busyAction === "start"}
          theme="doctor"
          label="Start consultation"
          disabled={startDisabled}
          onPress={() => act(item, "start")}
        />
      ) : null}
      {queue.canHold ? (
        <Button
          loading={busyAction === "hold"}
          theme="doctor"
          variant="outline"
          label="Hold"
          disabled={transition.isPending || !notes[item.id]?.trim()}
          onPress={() => act(item, "hold")}
        />
      ) : null}
      {queue.canResume ? (
        <Button
          loading={busyAction === "resume"}
          theme="doctor"
          variant="outline"
          label={
            item.clinic_queue?.late_review_required
              ? "Admit to next available opening"
              : "Return to queue"
          }
          disabled={transition.isPending}
          onPress={() => act(item, "resume")}
        />
      ) : null}
      {queue.canStartCalled ? (
        <Button
          loading={busyAction === "start"}
          theme="doctor"
          label="Start consultation"
          disabled={transition.isPending}
          onPress={() => act(item, "start")}
        />
      ) : null}
    </>
  );
}

function pendingAction(
  item: ClinicAppointment,
  transition: AppointmentReview["transition"]
) {
  if (transition.isPending && transition.variables?.item.id === item.id)
    return transition.variables.action;
  return null;
}

function AppointmentVisitLinks({
  item,
  now,
}: {
  item: ClinicAppointment;
  now: number;
}) {
  const canJoin =
    item.visit_mode === "online" &&
    item.can_consult &&
    ["confirmed", "in_consultation"].includes(item.status) &&
    appointmentRecoveryView(item, now).canJoin;
  return (
    <>
      {canJoin ? (
        <View style={ui.row}>
          <Button
            theme="doctor"
            label="Join video consultation"
            onPress={() =>
              router.push({
                pathname: "/online-consultation",
                params: {
                  appointmentId: item.id,
                  patientId: item.patient_id,
                  mode: "online",
                },
              })
            }
          />
          <Button
            theme="doctor"
            variant="outline"
            label="Open chat"
            onPress={() =>
              router.push({
                pathname: "/chat",
                params: {
                  appointmentId: item.id,
                  patientId: item.patient_id,
                  mode: "online",
                },
              })
            }
          />
        </View>
      ) : null}
    </>
  );
}

function AppointmentRecordAction({ item }: { item: ClinicAppointment }) {
  const canFinish =
    item.can_consult &&
    item.status === "in_consultation" &&
    item.visit_mode !== "home";
  const canReview = item.can_consult && item.status === "completed";
  const openClinicalNotes = () =>
    router.push({
      pathname: "/clinical-notes",
      params: {
        appointmentId: item.id,
        patientId: item.patient_id,
        mode: item.visit_mode,
      },
    });
  if (canFinish)
    return (
      <Button
        theme="doctor"
        label="Finish consultation"
        onPress={openClinicalNotes}
      />
    );
  if (canReview)
    return (
      <Button
        theme="doctor"
        label="View consultation record"
        onPress={openClinicalNotes}
      />
    );
  return null;
}

function AppointmentVisitDetails({ item }: { item: ClinicAppointment }) {
  return (
    <>
      {item.visit_mode === "clinic" && item.queue_state ? (
        <Label muted>
          Queue: {item.queue_state.replaceAll("_", " ")}
          {item.ticket_number ? ` · #${item.ticket_number}` : ""}
        </Label>
      ) : null}
      {item.clinic_queue ? (
        <>
          <Label muted>
            {item.clinic_queue.late_review_required
              ? "Late arrival: review before admitting to the next available opening."
              : `${item.ahead_count} ready patients ahead · Serving ${item.clinic_queue.currently_serving ?? "—"}`}
          </Label>
          <Label muted>
            {item.clinic_queue.estimated_start
              ? `Estimated consultation: ${new Date(item.clinic_queue.estimated_start).toLocaleTimeString("en-IN", { timeZone: item.timezone, hour: "numeric", minute: "2-digit" })}`
              : "Booked time and token remain reserved. Actual calling order may change."}
          </Label>
        </>
      ) : null}
      {item.reason ? <Label muted>Reason: {item.reason}</Label> : null}
      <HomeVisitDetails details={item.home_visit_details} />
    </>
  );
}

function appointmentQueueControls(item: ClinicAppointment) {
  const confirmed = item.status === "confirmed";
  const canStart = confirmed && item.can_consult;
  const waiting = item.queue_state === "waiting";
  const called = item.queue_state === "called";
  return {
    canStartWaiting: canStart && waiting,
    canStartCalled: canStart && called,
    canHold: confirmed && (waiting || called),
    canScan:
      confirmed &&
      item.visit_mode === "clinic" &&
      item.queue_state === "awaiting_arrival",
    canResume: confirmed && item.queue_state === "held",
  };
}

function HomeVisitDetails({
  details,
}: {
  details: ClinicAppointment["home_visit_details"];
}) {
  if (!details) return null;
  return (
    <View>
      <Label>Home visit: {details.address}</Label>
      {details.instructions ? (
        <Label muted>{details.instructions}</Label>
      ) : null}
      {details.receiver_name ? (
        <Label>
          Contact: {details.receiver_name} · {details.receiver_phone}
        </Label>
      ) : null}
    </View>
  );
}
