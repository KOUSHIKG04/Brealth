import { useClinicalNotes } from "../hooks/useClinicalNotes";

import { View } from "react-native";
import { router } from "expo-router";
import { FileText } from "lucide-react-native";

import { Button, Input, Loader, TextArea } from "@startup/mobile-ui";
import {
  DoctorScreen,
  Heading,
  Label,
  MissingPatient,
  Panel,
} from "../../../components/DoctorScreen";
import { palette, ui } from "../../../components/theme";
import { ConsultationForm } from "../../clinic/components/ConsultationForm";
import { ConsultationRecord } from "../../clinic/components/ConsultationRecord";
import { visitRoute } from "../utils/consultationRoutes";

import { createConsultation } from "../../../data/demo";

export function ClinicalNotesScreen() {
  const notes = useClinicalNotes();
  const {
    isLiveAppointment,
    appointmentsQuery,
    liveAppointment,
    patient,
    appointment,
    visits,
    update,
    complete,
    confirm,
    setConfirm,
  } = notes;
  if (isLiveAppointment && liveAppointment)
    return <LiveClinicalNotes appointment={liveAppointment} notes={notes} />;

  if (isLiveAppointment) {
    return (
      <DoctorScreen title="Consultation details">
        <Panel>
          {appointmentsQuery.isLoading ? (
            <Loader theme="doctor" style={{ minHeight: 72 }} />
          ) : (
            <Label muted>
              {appointmentsQuery.isError
                ? "Could not load this consultation. Try again."
                : "This consultation is unavailable for your account."}
            </Label>
          )}
        </Panel>
      </DoctorScreen>
    );
  }

  if (!patient || !appointment) return <MissingPatient />;
  const visit = visits[appointment.id] ?? createConsultation(patient.id);

  return (
    <DemoClinicalNotes
      patient={patient}
      visit={visit}
      update={update}
      appointment={appointment}
      setConfirm={setConfirm}
      confirm={confirm}
      complete={complete}
    />
  );
}

function DemoClinicalNotes({
  patient,
  visit,
  update,
  appointment,
  setConfirm,
  confirm,
  complete,
}: {
  patient: import("../../../types/doctor").Patient;
  visit: import("../../../types/doctor").Consultation;
  update: (
    id: string,
    patientId: string,
    changes: Partial<import("../../../types/doctor").Consultation>
  ) => void;
  appointment: import("../../../types/doctor").Appointment;
  setConfirm: import("react").Dispatch<import("react").SetStateAction<boolean>>;
  confirm: boolean;
  complete: (id: string, patientId: string) => void;
}) {
  return (
    <DoctorScreen title={patient.name}>
      <Heading variant="label">Recorded Vitals</Heading>
      <View style={ui.row}>
        {[
          [patient.bp, "BP (mmHg)"],
          [patient.pulse, "Pulse (bpm)"],
          [patient.temperature, "Temp (°F)"],
        ].map(([value, label], index) => (
          <View
            key={label}
            style={{
              flex: 1,
              minHeight: 72,
              backgroundColor: palette.subtle,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Heading
              variant="sectionHeading"
              style={{ color: index === 1 ? palette.text : palette.accent }}
            >
              {value}
            </Heading>
            <Label variant="caption" muted>
              {label}
            </Label>
          </View>
        ))}
      </View>
      <View style={{ paddingHorizontal: 10, gap: 12, marginTop: 4 }}>
        <TextArea
          accessibilityLabel="Clinical Notes"
          label="Clinical Notes"
          value={visit.notes}
          onChangeText={(notes) =>
            update(appointment.id, patient.id, { notes })
          }
          editable={!visit.completed}
          containerStyle={ui.field}
          style={{ minHeight: 222 }}
          labelStyle={{ fontSize: 13, color: palette.header }}
          placeholder="Enter clinical notes for this patient..."
        />
        <Button
          theme="doctor"
          label={visit.signed ? "View Prescription" : "Write Prescription"}
          leftIcon={<FileText size={17} color="white" />}
          onPress={() => router.push(visitRoute("prescription", appointment))}
        />
        {visit.completed ? (
          <Label style={ui.success}>
            Consultation completed. Notes are read-only.
          </Label>
        ) : (
          <Button
            theme="doctor"
            variant="secondary"
            label="Complete Consultation"
            onPress={() => setConfirm(true)}
          />
        )}
        {confirm && !visit.completed && (
          <View style={{ gap: 10 }}>
            <Label>
              Complete this demo consultation? Its notes will become read-only.
            </Label>
            <View style={ui.row}>
              <Button
                theme="doctor"
                variant="secondary"
                label="Keep editing"
                onPress={() => setConfirm(false)}
                style={ui.flex}
              />
              <Button
                theme="doctor"
                label="Complete"
                onPress={() => {
                  complete(appointment.id, patient.id);
                  setConfirm(false);
                }}
                style={ui.flex}
              />
            </View>
          </View>
        )}
      </View>
    </DoctorScreen>
  );
}

type ClinicalNotes = ReturnType<typeof useClinicalNotes>;

function LiveClinicalNotes({
  appointment: liveAppointment,
  notes,
}: {
  appointment: NonNullable<ClinicalNotes["liveAppointment"]>;
  notes: ClinicalNotes;
}) {
  const { assessment, setAssessment, completeMessage, completeMutation } =
    notes;
  const completed = liveAppointment.status === "completed";
  if (completed && liveAppointment.can_consult)
    return (
      <ConsultationRecord
        appointmentId={liveAppointment.id}
        patientName={liveAppointment.patient_name}
        timezone={liveAppointment.timezone}
      />
    );
  if (
    liveAppointment.status === "in_consultation" &&
    liveAppointment.can_consult
  ) {
    return (
      <ConsultationForm
        appointmentId={liveAppointment.id}
        patientName={liveAppointment.patient_name}
        timezone={liveAppointment.timezone}
        completing={completeMutation.isPending}
        assessmentStep={
          <>
            <Input
              label="Assessment"
              value={assessment}
              onChangeText={setAssessment}
              multiline
              maxLength={10000}
              disabled={completeMutation.isPending}
            />
            <Button
              loading={completeMutation.isPending}
              theme="doctor"
              label="Sign and complete"
              disabled={completeMutation.isPending || !assessment.trim()}
              onPress={() => completeMutation.mutate()}
            />
            <ConsultationCompleteMessage message={completeMessage} />
          </>
        }
      />
    );
  }
  return (
    <DoctorScreen title={liveAppointment.patient_name}>
      {completed ? (
        <Panel style={{ marginTop: 16 }}>
          <Label style={ui.success}>
            This consultation has been completed and signed.
          </Label>
        </Panel>
      ) : (
        <Label>Start this consultation from the appointment page.</Label>
      )}
      <ConsultationCompleteMessage message={completeMessage} />
    </DoctorScreen>
  );
}

function ConsultationCompleteMessage({
  message,
}: {
  message: ClinicalNotes["completeMessage"];
}) {
  if (!message) return null;
  return (
    <Label
      variant="label"
      style={message.startsWith("Could") ? ui.error : ui.success}
    >
      {message}
    </Label>
  );
}
