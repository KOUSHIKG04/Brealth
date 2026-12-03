import { useImperativeHandle, useState } from "react";
import {
  autoBookingHelpItems,
  durationPresets,
  workplaceCopy,
} from "../utils/scheduleConstants";
import {
  appointmentsPerDay,
  clinicTimeSlots,
  normalizeDraft,
} from "../utils/scheduleOverview";
import { ClinicCapacityBar } from "../components/ClinicCapacityBar";
import type { ScheduleScreenProps } from "../types/schedule-screen";
import { Switch, View } from "react-native";
import {
  Accordion,
  AppDialog,
  Button,
  Chip,
  ClockDurationPicker,
  Input,
  Loader,
  Skeleton,
} from "@startup/mobile-ui";
import { Check } from "lucide-react-native";
import {
  formatDisplayDate,
  maxTravelBufferMinutes,
  type ClinicPractice,
} from "@startup/contracts";

import {
  Choice,
  DoctorScreen,
  Heading,
  Label,
  Panel,
} from "../../../components/DoctorScreen";
import { palette, ui } from "../../../components/theme";
import { DatePicker } from "../../../components/DatePicker";
import { ConsultationChargesPanel } from "../components/ConsultationChargesPanel";
import { ScheduleSection } from "../components/ScheduleSection";
import { WorkingDaysPanel } from "../components/WorkingDaysPanel";
import { ClinicHoursPanel } from "../components/ClinicHoursPanel";
import { NumberSetting } from "../components/NumberSetting";
import { useScheduleEditor } from "../hooks/useScheduleEditor";
import { useDiscardChangesPrompt } from "../hooks/useDiscardChangesPrompt";
import { SchedulePublishBar } from "../components/SchedulePublishBar";

import { ScheduleConflictDialog } from "../components/ScheduleConflictDialog";
import { ScheduleAdjustmentNotices } from "../components/ScheduleAdjustmentNotices";
import { ScheduleBusyBlocks } from "../components/ScheduleBusyBlocks";
import { ScheduleRequestDialog } from "../components/ScheduleRequestDialog";

export function ScheduleScreen({
  mode,
  embedded = false,
  showHelp = true,
  ref,
  overview,
}: ScheduleScreenProps) {
  const editor = useScheduleEditor({ mode });
  const {
    selectPractice,
    setPracticeId,
    showScheduleHelp,
    hideScheduleHelp,
    zone,
    practices,
    selectedPracticeId,
    selectedPractice,
    associationRequests,
    pendingAssociation,
    rejectedAssociation,
    saved,
    draft,
    busy,
    setEffectiveDate,
    today,
    startsFrom,
    hasChanges,
    suggestion,
    suggestedTimes,
    offerSuggestion,
    applySuggestion,
    update,
    conflict,
    approvalRequired,
    scheduleRequest,
    busyBlocks,
    busyOverlaps,
    batchingHints,
    remoteChanged,
    dismissConflict,
    confirmConflict,
    startFromSuggestedDate,
  } = editor;
  const workplace = workplaceCopy[selectedPractice?.facility_kind ?? "unknown"];
  const captions =
    mode === "clinic"
      ? { title: workplace.schedule, hours: workplace.hours }
      : scheduleCaptions[mode];
  const capacity = scheduleCapacity(draft, mode);
  const {
    duration,
    perDay,
    maxBuffer,
    clinicSplit,
    totalSlots,
    appQuota,
    walkinQuota,
    autoLimitMax,
  } = capacity;
  const presets: readonly number[] = durationPresets[mode];
  // Custom opens for a saved length that is not one of the quick choices.
  const [customChosen, setCustomDuration] = useState(false);
  const customDuration = customChosen || !presets.includes(duration);
  const setDuration = (value: number) =>
    update({ [durationField[mode]]: value });
  const [requestOpen, setRequestOpen] = useState(false);
  // Request the doctor chose to edit; a newer pending request locks again.
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const pendingRequest =
    approvalRequired && scheduleRequest?.status === "pending"
      ? scheduleRequest
      : undefined;
  const locked = Boolean(
    pendingRequest && editingRequestId !== pendingRequest.id
  );
  // Embedded editors share one page; the page asks before discarding them.
  const leavePrompt = useDiscardChangesPrompt(embedded ? false : hasChanges);
  useImperativeHandle(
    ref,
    () => ({ hasUnpublishedChanges: () => hasChanges }),
    [hasChanges]
  );
  const lockedStyle = scheduleFieldAvailability(locked);
  // In-person auto-accept stays within the app booking slots.
  const autoAcceptSettings = (
    <ScheduleAutoAcceptControls
      draft={draft}
      update={update}
      mode={mode}
      busy={busy}
      clinicSplit={clinicSplit}
      autoLimitMax={autoLimitMax}
    />
  );
  const editRequest = () => setEditingRequestId(pendingRequest?.id ?? null);
  const publishBar = (
    <SchedulePublishing
      editor={editor}
      mode={mode}
      locked={locked}
      onEdit={editRequest}
      onShowRequest={() => setRequestOpen(true)}
    />
  );
  const helpPanel =
    showScheduleHelp && showHelp ? (
      <Panel style={{ gap: 8 }}>
        <Label variant="label">How your schedule works</Label>
        <Label variant="caption" muted>
          Choose your days and hours, then the appointment length. Publishing
          creates the next 30 days of appointment times; unavailable time and
          existing appointments are respected.
        </Label>
        <Button
          theme="doctor"
          variant="ghost"
          label="Got it"
          onPress={hideScheduleHelp}
        />
      </Panel>
    ) : null;
  const content = (
    <>
      <ScheduleWorkplaceSelection
        embedded={embedded}
        practices={practices}
        selectedPracticeId={selectedPracticeId}
        selectPractice={selectPractice}
        selectedPractice={selectedPractice}
        helpPanel={helpPanel}
      />
      {remoteChanged ? (
        <View accessibilityLiveRegion="polite">
          <Label muted>
            This schedule was updated in another app. Your edits are kept and
            will be merged with that update when you publish.
          </Label>
        </View>
      ) : null}
      {embedded ? null : (
        <ScheduleAdjustmentNotices onSelectPractice={setPracticeId} />
      )}
      <ScheduleApprovalNotices
        editor={editor}
        requestOpen={requestOpen}
        onClose={() => setRequestOpen(false)}
        onEdit={editRequest}
        editingRequest={Boolean(
          pendingRequest && editingRequestId === pendingRequest.id
        )}
      />
      <ScheduleConflictDialog
        preview={conflict}
        busy={busy}
        onClose={dismissConflict}
        onConfirm={confirmConflict}
        onStartFromSuggestedDate={startFromSuggestedDate}
      />
      {saved.isLoading ? (
        <Skeleton theme="doctor" height={72} radius={12} />
      ) : null}

      {/* 1. When you're available */}
      <View {...lockedStyle}>
        <WorkingDaysPanel
          selectedDays={draft.days}
          onToggleDay={(index) =>
            update({
              days: draft.days.includes(index)
                ? draft.days.filter((d) => d !== index)
                : [...draft.days, index],
            })
          }
        />
      </View>
      <View {...lockedStyle}>
        <ClinicHoursPanel
          title={captions.hours}
          start={draft.start}
          end={draft.end}
          blocks={draft.timeBlocks}
          disabled={busy}
          onUpdate={update}
        />
        <ScheduleBusyBlocks blocks={busyBlocks} overlaps={busyOverlaps} />
        {batchingHints.map((hint) => (
          <Label variant="caption" key={hint} muted>
            Tip: {hint}
          </Label>
        ))}

        {/* 2. Appointments */}
        <ScheduleAppointmentSettings
          mode={mode}
          presets={presets}
          customDuration={customDuration}
          duration={duration}
          busy={busy}
          setCustomDuration={setCustomDuration}
          setDuration={setDuration}
          perDay={perDay}
          draft={draft}
          offerSuggestion={offerSuggestion}
          suggestion={suggestion}
          suggestedTimes={suggestedTimes}
          applySuggestion={applySuggestion}
          update={update}
          totalSlots={totalSlots}
          appQuota={appQuota}
          walkinQuota={walkinQuota}
          autoAcceptSettings={autoAcceptSettings}
        />

        {/* 3. Fee */}
        <ConsultationChargesPanel
          mode={mode}
          inPersonTitle={workplace.visitFee}
          draft={draft}
          onUpdate={update}
        />

        <ScheduleAdvancedSettings
          mode={mode}
          autoAcceptSettings={autoAcceptSettings}
          draft={draft}
          update={update}
          busy={busy}
          maxBuffer={maxBuffer}
          selectedPractice={selectedPractice}
          selectedPracticeId={selectedPracticeId}
          startsFrom={startsFrom}
          setEffectiveDate={setEffectiveDate}
          zone={zone}
          today={today}
        />
      </View>
      {overview}

      <ScheduleAssociationNotice
        embedded={embedded}
        selectedPracticeId={selectedPracticeId}
        associationRequests={associationRequests}
        practices={practices}
        pendingAssociation={pendingAssociation}
        rejectedAssociation={rejectedAssociation}
        leavePrompt={leavePrompt}
      />
    </>
  );
  if (embedded)
    return (
      <View style={{ gap: 16 }}>
        <Heading>{captions.title}</Heading>
        {helpPanel}
        {content}
        <Panel style={{ gap: 8 }}>{publishBar}</Panel>
      </View>
    );
  return (
    <DoctorScreen
      title={captions.title}
      background={palette.subtle}
      bottomNav={false}
      footer={publishBar}
    >
      {content}
    </DoctorScreen>
  );
}

function ScheduleWorkplaceSelection({
  embedded,
  practices,
  selectedPracticeId,
  selectPractice,
  selectedPractice,
  helpPanel,
}: {
  embedded: boolean;
  practices: ReturnType<typeof useScheduleEditor>["practices"];
  selectedPracticeId: string | null;
  selectPractice: (practice: ClinicPractice) => void;
  selectedPractice: ReturnType<typeof useScheduleEditor>["selectedPractice"];
  helpPanel: import("react").JSX.Element | null;
}) {
  return embedded ? null : (
    <>
      {practices.isLoading ? (
        <Loader theme="doctor" style={{ minHeight: 40 }} />
      ) : null}
      {practices.data && practices.data.length > 1 ? (
        <ScheduleSection title="Your workplace">
          <Label variant="caption" muted>
            Select your clinic or hospital.
          </Label>
          <View style={ui.wrap}>
            {(practices.data as ClinicPractice[]).map(
              (practice: ClinicPractice) => (
                <Choice
                  key={practice.practice_id}
                  label={practice.facility_name}
                  selected={selectedPracticeId === practice.practice_id}
                  onPress={() => selectPractice(practice)}
                />
              )
            )}
          </View>
        </ScheduleSection>
      ) : null}
      {selectedPractice ? (
        <Label muted>
          {selectedPractice.facility_name}
          {selectedPractice.verified ? "" : " · awaiting verification"}
        </Label>
      ) : null}
      {helpPanel}
    </>
  );
}

function ScheduleAssociationNotice({
  embedded,
  selectedPracticeId,
  associationRequests,
  practices,
  pendingAssociation,
  rejectedAssociation,
  leavePrompt,
}: {
  embedded: boolean;
  selectedPracticeId: string | null;
  associationRequests: ReturnType<
    typeof useScheduleEditor
  >["associationRequests"];
  practices: ReturnType<typeof useScheduleEditor>["practices"];
  pendingAssociation: ReturnType<
    typeof useScheduleEditor
  >["pendingAssociation"];
  rejectedAssociation: ReturnType<
    typeof useScheduleEditor
  >["rejectedAssociation"];
  leavePrompt: {
    visible: boolean;
    keepEditing: () => void;
    discard: () => void;
  };
}) {
  if (embedded) return null;
  const loading = practices.isLoading || associationRequests.isLoading;
  const message = scheduleAssociationMessage(
    pendingAssociation,
    rejectedAssociation,
    practices.isError || associationRequests.isError
  );
  return (
    <>
      {!selectedPracticeId && associationRequests.isLoading ? (
        <Loader theme="doctor" style={{ minHeight: 40 }} />
      ) : null}
      {!loading && !selectedPracticeId ? <Label muted>{message}</Label> : null}
      <AppDialog
        theme="doctor"
        visible={leavePrompt.visible}
        title="Discard changes?"
        description="Your schedule edits are not published. If you leave now, they are lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={leavePrompt.discard}
        onClose={leavePrompt.keepEditing}
      />
    </>
  );
}

function ScheduleAppointmentSettings({
  mode,
  presets,
  customDuration,
  duration,
  busy,
  setCustomDuration,
  setDuration,
  perDay,
  draft,
  offerSuggestion,
  suggestion,
  suggestedTimes,
  applySuggestion,
  update,
  totalSlots,
  appQuota,
  walkinQuota,
  autoAcceptSettings,
}: {
  mode: "clinic" | "online" | "home";
  presets: readonly number[];
  customDuration: boolean;
  duration: number;
  busy: boolean;
  setCustomDuration: import("react").Dispatch<
    import("react").SetStateAction<boolean>
  >;
  setDuration: (value: number) => void;
  perDay: number;
  draft: ReturnType<typeof useScheduleEditor>["draft"];
  offerSuggestion: boolean;
  suggestion: number | null;
  suggestedTimes: string[];
  applySuggestion: () => void;
  update: (changes: Partial<import("../../../types/doctor").Schedule>) => void;
  totalSlots: number;
  appQuota: number;
  walkinQuota: number;
  autoAcceptSettings: import("react").JSX.Element;
}) {
  const homeVisit = mode === "home";
  const durationLabel = homeVisit ? "Visit length" : "Appointment length";
  const cadence = duration + (homeVisit ? (draft.homeTravelBuffer ?? 0) : 0);
  return (
    <ScheduleSection title="Appointments">
      <View style={{ gap: 8 }}>
        <Label variant="label">{durationLabel}</Label>
        <View style={ui.wrap}>
          {presets.map((value) => (
            <Chip
              key={value}
              theme="doctor"
              variant="radio"
              label={`${value} min`}
              selected={!customDuration && duration === value}
              disabled={busy}
              onPress={() => {
                setCustomDuration(false);
                setDuration(value);
              }}
            />
          ))}
          <Chip
            theme="doctor"
            variant="radio"
            label="Custom"
            selected={customDuration}
            disabled={busy}
            onPress={() => setCustomDuration(true)}
          />
        </View>
        {customDuration ? (
          <ClockDurationPicker
            label={durationLabel}
            value={duration}
            min={mode === "home" ? 30 : 5}
            max={120}
            theme="doctor"
            disabled={busy}
            onChange={setDuration}
          />
        ) : null}
        <Label variant="caption" muted>
          {perDay} appointment {perDay === 1 ? "time" : "times"} a day, every{" "}
          {cadence} min
        </Label>
      </View>
      {offerSuggestion ? (
        <View style={[ui.between, { flexWrap: "wrap" }]}>
          <Label variant="caption" muted style={{ flex: 1, minWidth: 160 }}>
            {suggestion} minutes fits {suggestedTimes.length} appointment times
            in your hours.
          </Label>
          <Button
            theme="doctor"
            variant="outline"
            label={`Use ${suggestion} min`}
            disabled={busy}
            onPress={applySuggestion}
          />
        </View>
      ) : null}
      {mode === "online" ? (
        <NumberSetting
          title="Daily booking limit"
          stepper
          disabled={busy}
          value={draft.online}
          min={0}
          max={100}
          suffix="bookings"
          onChange={(online) => update({ online })}
        />
      ) : null}
      {mode === "clinic" ? (
        <View style={{ gap: 12 }}>
          <View style={ui.between}>
            <Label variant="label">Time slots a day</Label>
            <Label variant="label">{totalSlots}</Label>
          </View>
          {perDay > totalSlots ? (
            <Label variant="caption" muted>
              Your hours fit {perDay} times; up to {totalSlots} can be booked a
              day.
            </Label>
          ) : null}
          <NumberSetting
            title="App booking slots"
            stepper
            disabled={busy}
            value={appQuota}
            min={0}
            max={totalSlots}
            suffix="slots"
            hint="Patients book these times in the app. When they are all taken, the app shows booking closed for that day."
            onChange={(clinicApp) => update({ clinicApp })}
          />
          <NumberSetting
            title="Walk-in limit"
            stepper
            disabled={busy}
            value={walkinQuota}
            min={0}
            max={totalSlots - appQuota}
            suffix="walk-ins"
            hint="Reception registers walk-ins into the next free time, in order from the start of your hours. App-booked times are kept for those patients."
            onChange={(clinicWalkin) => update({ clinicWalkin })}
          />
          <ClinicCapacityBar app={appQuota} walkin={walkinQuota} />
          {autoAcceptSettings}
        </View>
      ) : null}
      {mode === "home" ? (
        <View style={ui.between}>
          <Label>Accept home visits</Label>
          <Switch
            accessibilityLabel="Home Visit Appointments"
            value={draft.homeVisits}
            onValueChange={(homeVisits) => update({ homeVisits })}
            trackColor={{ false: "#D1D5DB", true: palette.primary }}
          />
        </View>
      ) : null}
      {mode === "online" ? (
        <Label variant="caption" muted>
          Changing the daily limit does not change appointment times.
        </Label>
      ) : null}
    </ScheduleSection>
  );
}

function ScheduleAdvancedSettings({
  mode,
  autoAcceptSettings,
  draft,
  update,
  busy,
  maxBuffer,
  selectedPractice,
  selectedPracticeId,
  startsFrom,
  setEffectiveDate,
  zone,
  today,
}: {
  mode: "clinic" | "online" | "home";
  autoAcceptSettings: import("react").JSX.Element;
  draft: ReturnType<typeof useScheduleEditor>["draft"];
  update: (changes: Partial<import("../../../types/doctor").Schedule>) => void;
  busy: boolean;
  maxBuffer: number;
  selectedPractice: ReturnType<typeof useScheduleEditor>["selectedPractice"];
  selectedPracticeId: string | null;
  startsFrom: string;
  setEffectiveDate: (date: string) => void;
  zone: string | undefined;
  today: string;
}) {
  return (
    <Accordion
      title="More options"
      subtitle={
        mode === "home"
          ? "Auto-accept, travel and start date"
          : mode === "clinic"
            ? "Start date"
            : "Auto-accept and start date"
      }
      theme="doctor"
      variant="outlined"
      contentStyle={{ gap: 16 }}
    >
      {mode !== "clinic" ? autoAcceptSettings : null}
      {mode === "home" ? (
        <View style={{ gap: 12 }}>
          {draft.homeVisits ? (
            <Input
              label="Travel radius from practice (km)"
              accessibilityLabel="Home visit travel radius in kilometres"
              value={draft.homeRadius}
              onChangeText={(homeRadius) => update({ homeRadius })}
              keyboardType="decimal-pad"
            />
          ) : null}
          <NumberSetting
            title="Travel buffer before and after each block"
            stepper
            step={5}
            disabled={busy}
            value={draft.homeTravelBuffer ?? 0}
            min={0}
            max={maxBuffer}
            suffix="minutes"
            hint={
              maxBuffer === 0
                ? "No buffer fits: your home-visit hours reach midnight or blocks touch. Leave a gap to add travel time."
                : `Up to ${maxBuffer} min fits your home-visit hours.`
            }
            onChange={(homeTravelBuffer) => update({ homeTravelBuffer })}
          />
        </View>
      ) : null}
      {selectedPractice?.verified ? (
        <View style={{ gap: 8 }}>
          <Heading variant="label">Apply changes from</Heading>
          <Label variant="caption" muted>
            Existing appointments and pending requests keep their times. Daily
            booking limits apply when saved.
          </Label>
          <DatePicker
            key={`${selectedPracticeId}:${mode}`}
            value={startsFrom}
            onChange={setEffectiveDate}
            timeZone={zone}
            minDate={today}
            disabled={busy}
            label="Start date"
          />
        </View>
      ) : null}
    </Accordion>
  );
}

function ScheduleAutoAcceptControls({
  draft,
  update,
  mode,
  busy,
  clinicSplit,
  autoLimitMax,
}: {
  draft: ReturnType<typeof useScheduleEditor>["draft"];
  update: (changes: Partial<import("../../../types/doctor").Schedule>) => void;
  mode: "clinic" | "online" | "home";
  busy: boolean;
  clinicSplit: ReturnType<typeof normalizeDraft>;
  autoLimitMax: number;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={ui.between}>
        <Label>Auto-accept bookings</Label>
        <Switch
          accessibilityLabel="Auto Accept Bookings"
          value={draft.autoAccept}
          onValueChange={(autoAccept) => update({ autoAccept })}
          trackColor={{ false: "#D1D5DB", true: palette.primary }}
        />
      </View>
      <Label variant="caption" muted>
        {mode === "clinic"
          ? "Accepts app bookings automatically, up to your app booking slots. The limit is shared with Online and Home visits."
          : "One daily limit shared across Clinic, Online and Home visits."}
      </Label>
      {draft.autoAccept ? (
        <>
          <NumberSetting
            title="Shared daily auto-accept limit"
            stepper
            disabled={busy}
            value={mode === "clinic" ? clinicSplit.autoLimit : draft.autoLimit}
            min={1}
            max={autoLimitMax}
            suffix="bookings"
            onChange={(autoLimit) => update({ autoLimit })}
          />
          {autoBookingHelpItems.map((text) => (
            <View key={text} style={ui.row}>
              <Check size={14} color={palette.primary} />
              <Label variant="caption" muted style={{ flex: 1 }}>
                {text}
              </Label>
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

type Editor = ReturnType<typeof useScheduleEditor>;

const scheduleCaptions = {
  online: { title: "Online Schedule", hours: "Online hours" },
  home: { title: "Home Visit Schedule", hours: "Home-visit hours" },
};

const durationField = {
  clinic: "duration",
  online: "onlineDuration",
  home: "homeDuration",
} as const;

function scheduleCapacity(
  draft: Editor["draft"],
  mode: ScheduleScreenProps["mode"]
) {
  const duration = draft[durationField[mode]];
  const blocks = draft.timeBlocks ?? [{ start: draft.start, end: draft.end }];
  const homeVisit = mode === "home";
  const perDay = appointmentsPerDay(
    blocks,
    duration,
    homeVisit ? (draft.homeTravelBuffer ?? 0) : 0
  );
  const maxBuffer = homeVisit ? maxTravelBufferMinutes(blocks) : 180;
  const clinicSplit = normalizeDraft(draft, "clinic");
  const totalSlots = clinicTimeSlots(draft);
  const appQuota = clinicSplit.clinicApp ?? totalSlots;
  const walkinQuota = clinicSplit.clinicWalkin ?? 0;
  const autoLimitMax = mode === "clinic" ? Math.max(1, appQuota) : 100;
  return {
    duration,
    perDay,
    maxBuffer,
    clinicSplit,
    totalSlots,
    appQuota,
    walkinQuota,
    autoLimitMax,
  };
}

function schedulePublishBlocked(editor: Editor) {
  const {
    busy,
    approvalChecking,
    practices,
    saved,
    zone,
    doctorProfile,
    selectedPracticeId,
  } = editor;
  return (
    busy ||
    approvalChecking ||
    practices.isFetching ||
    saved.isFetching ||
    saved.isError ||
    !zone ||
    doctorProfile.isError ||
    !selectedPracticeId
  );
}

function SchedulePublishing({
  editor,
  mode,
  locked,
  onEdit,
  onShowRequest,
}: {
  editor: Editor;
  mode: ScheduleScreenProps["mode"];
  locked: boolean;
  onEdit: () => void;
  onShowRequest: () => void;
}) {
  const {
    selectedPracticeId,
    selectedPractice,
    approvalRequired,
    scheduleRequest,
    startsFromLabel,
    hasChanges,
    changes,
    summary,
    draft,
    pendingAction,
    validate,
    save,
  } = editor;
  const publishLabel = approvalRequired
    ? "Submit for approval"
    : selectedPractice?.verified
      ? "Publish Schedule"
      : "Save Schedule";
  return (
    <SchedulePublishBar
      key={`${selectedPracticeId}:${mode}`}
      publishLabel={publishLabel}
      approvalFacility={
        approvalRequired
          ? (selectedPractice?.facility_name ?? "Your facility")
          : undefined
      }
      startsFromLabel={startsFromLabel}
      hasChanges={hasChanges}
      changes={changes}
      summary={summary}
      pausesService={mode === "home" && !draft.homeVisits}
      loading={pendingAction === "save"}
      disabled={schedulePublishBlocked(editor)}
      validate={validate}
      onPublish={save}
      pending={locked}
      approvedLabel={
        approvalRequired && scheduleRequest?.status === "approved"
          ? `${selectedPractice?.facility_name ?? "Your facility"} approved this schedule on ${formatDisplayDate(scheduleRequest.decided_at ?? scheduleRequest.created_at)}.`
          : undefined
      }
      onShowRequest={onShowRequest}
      onEdit={onEdit}
    />
  );
}

function ScheduleApprovalNotices({
  editor,
  requestOpen,
  editingRequest,
  onClose,
  onEdit,
}: {
  editor: Editor;
  requestOpen: boolean;
  editingRequest: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const {
    selectedPractice,
    approvalRequired,
    scheduleRequest,
    busy,
    withdrawRequest,
  } = editor;
  if (!approvalRequired) return null;
  return (
    <>
      {selectedPractice ? (
        <ScheduleRequestDialog
          visible={requestOpen}
          request={scheduleRequest}
          facilityName={selectedPractice.facility_name}
          busy={busy}
          onClose={onClose}
          onWithdraw={(requestId) => void withdrawRequest(requestId)}
          onEdit={onEdit}
        />
      ) : null}
      {scheduleRequest?.status === "rejected" ? (
        <Label style={{ color: palette.danger }}>
          {selectedPractice?.facility_name ?? "Your facility"} declined your
          last request
          {scheduleRequest.decision_reason
            ? `: ${scheduleRequest.decision_reason}`
            : "."}
        </Label>
      ) : null}
      {scheduleRequest?.status === "stale" ? (
        <Label style={{ color: palette.danger }}>
          {selectedPractice?.facility_name ?? "Your facility"} changed this
          schedule after your request. Review the current hours and submit
          again.
        </Label>
      ) : null}
      {editingRequest ? (
        <Label variant="caption" muted>
          Editing your pending request. Submitting again replaces it.
        </Label>
      ) : null}
    </>
  );
}

function scheduleAssociationMessage(
  pending: Editor["pendingAssociation"],
  rejected: Editor["rejectedAssociation"],
  failed: boolean
) {
  if (pending)
    return `${pending.facility_name} must accept your doctor association in its Doctor Management portal before you can save a schedule.`;
  if (rejected)
    return `Your association with ${rejected.facility_name} was declined. Update your facility request before saving a schedule.`;
  if (failed)
    return "Could not load your practice status. Reopen this screen and try again.";
  return "An active clinic or hospital association is required before you can save a schedule.";
}

function scheduleFieldAvailability(locked: boolean) {
  return {
    pointerEvents: locked ? ("none" as const) : ("auto" as const),
    accessibilityState: { disabled: locked },
    style: { gap: 16, opacity: locked ? 0.6 : 1 },
  };
}
