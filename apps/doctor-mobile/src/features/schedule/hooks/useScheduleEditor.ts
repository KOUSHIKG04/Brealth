import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useToast, useToastFeedback } from "@startup/mobile-ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getMySchedulePreferences,
  getMyDoctorProfile,
  listMyDoctorFacilityRequests,
  listMyPractices,
  listMyScheduleBusyBlocks,
  listMyScheduleChangeRequests,
  publishMyDoctorSchedule,
  scheduleChangeRequiresApproval,
  submitScheduleChangeRequest,
  withdrawScheduleChangeRequest,
  publishPreviewedDoctorSchedule,
  previewMyDoctorSchedule,
  saveMySchedulePreferences,
} from "@startup/data-access";
import {
  preferencesToScheduleSettings,
  rebaseScheduleSettings,
  scheduleBatchingHints,
  scheduleBusyOverlaps,
  scheduleErrorCode,
  scheduleErrorCodes,
  scheduleErrorMessage,
  userErrorMessage,
  scheduleSettingNames,
  scheduleSettingsProblem,
  type ClinicPractice,
  type DoctorScheduleSettings,
  type DoctorSchedulePreferences,
  type ScheduleChangePreview,
  type ScheduleConflictDecision,
} from "@startup/contracts";
import { supabase, useMobileSession } from "../../../services/supabase";
import {
  getSelectedPracticeId,
  setSelectedPracticeId,
} from "../../practices/services/selectedPractice";
import { selectedPracticeQueryKey } from "../../practices/utils/practiceQueryKeys";
import { formatDisplayDate } from "@startup/contracts";
import {
  dismissScheduleHelp,
  isScheduleHelpDismissed,
} from "../services/scheduleHelp";
import {
  draftFromSettings,
  previewTimeBlock,
  scheduleError,
  suggestConsultationDuration,
} from "../utils/schedule";
import {
  draftChanges,
  draftSummary,
  normalizeDraft,
} from "../utils/scheduleOverview";
import type { Schedule } from "../../../types/doctor";
import { initialSchedule } from "../utils/scheduleDefaults";
import { localDateKey } from "@startup/contracts";

import type { ScheduleMode } from "../types/schedule-overview";

export function useScheduleEditor({
  mode,
}: {
  mode: "clinic" | "online" | "home";
}) {
  const queryClient = useQueryClient();
  // Inline tip until dismissed once; no pop-up on every visit.
  const [showScheduleHelp, setShowScheduleHelp] = useState(false);
  useEffect(() => {
    let active = true;
    void isScheduleHelpDismissed().then((dismissed) => {
      if (active) setShowScheduleHelp(!dismissed);
    });
    return () => {
      active = false;
    };
  }, []);
  const hideScheduleHelp = () => {
    setShowScheduleHelp(false);
    void dismissScheduleHelp();
  };
  useFocusEffect(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ["my-doctor-schedule"] });
    }, [queryClient])
  );
  const { showToast } = useToast();
  const {
    doctorId,
    doctorProfile,
    zone,
    practices,
    selectedPracticeId,
    selectedPractice,
    associationRequests,
    pendingAssociation,
    rejectedAssociation,
    setPracticeId,
  } = useSchedulePractice();
  const saved = useQuery({
    queryKey: ["my-doctor-schedule", selectedPracticeId],
    queryFn: () => getMySchedulePreferences(supabase!, selectedPracticeId!),
    enabled: Boolean(supabase && selectedPracticeId),
  });
  useToastFeedback({
    error: practices.isError
      ? "Could not load your workplaces."
      : saved.isError
        ? "Could not load saved schedule."
        : "",
  });
  const {
    draft,
    pendingEdits,
    baseline,
    version: draftVersion,
    updateDraft,
    replaceDraft,
  } = useScheduleDraft(mode, selectedPracticeId, saved.data);
  const [busy, setBusy] = useState(false);
  // Synchronous guard: state updates are too late to stop a fast double tap.
  const inFlight = useRef(false);
  const [conflict, setConflict] = useState<ScheduleChangePreview | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const { today, startsFrom, setEffectiveDate } = useScheduleStartDate(
    selectedPracticeId,
    mode,
    zone
  );
  const { dailyLimit, suggestion, suggestedTimes, offerSuggestion } =
    scheduleDurationOptions(draft, mode, saved.data);
  const applySuggestion = () => {
    if (suggestion === null) return;
    update(
      mode === "online"
        ? { onlineDuration: suggestion }
        : { duration: suggestion }
    );
  };
  const {
    busyBlocks,
    busyOverlaps,
    batchingHints,
    approvalRequired,
    approvalChecking,
    scheduleRequest,
  } = useScheduleAvailability({
    selectedPracticeId,
    selectedPractice,
    mode,
    startsFrom,
    draft,
  });
  async function withdrawRequest(requestId: string) {
    if (!supabase || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await withdrawScheduleChangeRequest(supabase, requestId);
      await queryClient.invalidateQueries({
        queryKey: ["schedule-change-requests"],
      });
      showToast({
        title: "Request withdrawn",
        message: "Your current schedule stays as it is.",
        type: "success",
      });
    } catch (cause) {
      showToast({
        title: "Could not withdraw request",
        message: userErrorMessage(cause, "Try again."),
        type: "error",
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const remoteChanged =
    hasNewerSchedule(saved.data, selectedPracticeId, draftVersion) &&
    pendingEdits;
  const update = (changes: Partial<Schedule>) => {
    setConflict(null);
    updateDraft(changes);
  };
  // Older schedules may predate the derived clinic split; publish it normalized.
  const editorDraft = normalizeDraft(draft, mode);
  const scheduleSettings = () => ({
    clinicTimeBlocks:
      mode === "clinic"
        ? (draft.timeBlocks ?? [{ start: draft.start, end: draft.end }])
        : saved.data?.clinic_time_blocks,
    onlineTimeBlocks:
      mode === "online"
        ? (draft.timeBlocks ?? [{ start: draft.start, end: draft.end }])
        : saved.data?.online_time_blocks,
    homeTimeBlocks:
      mode === "home"
        ? (draft.timeBlocks ?? [{ start: draft.start, end: draft.end }])
        : saved.data?.home_time_blocks,
    homeTravelBufferMinutes:
      draft.homeTravelBuffer ?? saved.data?.home_travel_buffer_minutes ?? 0,
    workingDays:
      mode === "clinic"
        ? draft.days.map((day) => day + 1)
        : (saved.data?.working_days ?? [1, 2, 3, 4, 5]),
    onlineWorkingDays:
      mode === "online"
        ? draft.days.map((day) => day + 1)
        : (saved.data?.online_working_days ?? [1, 2, 3, 4, 5]),
    homeWorkingDays:
      mode === "home"
        ? draft.days.map((day) => day + 1)
        : (saved.data?.home_working_days ?? [1, 2, 3, 4, 5]),
    clinicStart:
      mode === "clinic"
        ? draft.start
        : (saved.data?.clinic_start.slice(0, 5) ?? "09:00"),
    clinicEnd:
      mode === "clinic"
        ? draft.end
        : (saved.data?.clinic_end.slice(0, 5) ?? "17:00"),
    onlineStart:
      mode === "online"
        ? draft.start
        : (saved.data?.online_start?.slice(0, 5) ?? "13:00"),
    onlineEnd:
      mode === "online"
        ? draft.end
        : (saved.data?.online_end?.slice(0, 5) ?? "15:00"),
    homeStart:
      mode === "home"
        ? draft.start
        : (saved.data?.home_start?.slice(0, 5) ?? "16:00"),
    homeEnd:
      mode === "home"
        ? draft.end
        : (saved.data?.home_end?.slice(0, 5) ?? "17:00"),
    slotMinutes: draft.duration,
    onlineSlotMinutes: draft.onlineDuration,
    homeSlotMinutes: draft.homeDuration,
    onlineDailyLimit: draft.online,
    walkinDailyLimit: editorDraft.walkIn,
    clinicAppDailyLimit: editorDraft.clinicApp ?? editorDraft.walkIn,
    clinicWalkinDailyLimit: editorDraft.clinicWalkin ?? 0,
    autoAccept: draft.autoAccept,
    autoAcceptLimit: draft.autoAccept ? editorDraft.autoLimit : 0,
    homeVisits: draft.homeVisits,
    homeRadiusKm: draft.homeRadius ? Number(draft.homeRadius) : null,
    onlineFeeMinor: Math.round(Number(draft.onlineFee) * 100),
    clinicFeeMinor: Math.round(Number(draft.clinicFee) * 100),
    homeFeeMinor: Math.round(Number(draft.homeFee) * 100),
  });
  /**
   * Merges this draft onto a newer saved copy. Fields changed only elsewhere
   * are adopted, fields changed only here are kept. Returns null when both
   * sides changed the same setting; the draft keeps the doctor's values.
   */
  function rebaseOnto(
    latest: DoctorSchedulePreferences,
    mine: DoctorScheduleSettings
  ) {
    const theirs = preferencesToScheduleSettings(latest);
    const { settings, conflicts } = rebaseScheduleSettings(
      baseline ?? theirs,
      mine,
      theirs
    );
    const version = Number(latest.row_version);
    replaceDraft(draftFromSettings(settings, mode), theirs, version, "edited");
    if (!conflicts.length) return { settings, version, baseline: theirs };
    showToast({
      title: "Changed in another app too",
      message: `${scheduleSettingNames(conflicts).join(", ")} also changed elsewhere. Your values are kept; review them and publish again.`,
      type: "error",
    });
    return null;
  }

  /** Local checks first, then the shared rules the backend applies. */
  function validate() {
    const problem =
      scheduleError(editorDraft, mode) ??
      scheduleSettingsProblem(scheduleSettings());
    if (!problem) return true;
    showToast({ title: "Schedule error", message: problem, type: "error" });
    return false;
  }

  async function persist(
    options: {
      previewToken?: string;
      decision?: ScheduleConflictDecision;
      effectiveFrom?: string;
    } = {}
  ) {
    if (!validate()) return;
    if (!supabase || !selectedPracticeId || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setPendingAction("save");
    const from = options.effectiveFrom ?? startsFrom;
    let { previewToken, decision } = options;
    let settings: DoctorScheduleSettings | null = scheduleSettings();
    let version = draftVersion;
    let requestBaseline = baseline;
    try {
      // A newer copy already arrived (live update or focus refetch): merge first.
      const known = saved.data;
      if (hasNewerSchedule(known, selectedPracticeId, version)) {
        const rebased = rebaseOnto(known, settings);
        if (!rebased) return;
        ({ settings, version, baseline: requestBaseline } = rebased);
        previewToken = undefined;
        decision = undefined;
      }
      let publication = null;
      let submitted = false;
      for (let attempt = 0; ; attempt++) {
        try {
          if (approvalRequired) {
            // The facility reviews conflicts and bookings when it decides.
            await submitScheduleChangeRequest(supabase, {
              practiceId: selectedPracticeId,
              kind: "schedule",
              settings,
              serviceMode: mode,
              effectiveFrom: from,
              expectedVersion: version,
            });
            submitted = true;
          } else if (selectedPractice?.verified && !previewToken) {
            const preview = await previewMyDoctorSchedule(
              supabase,
              selectedPracticeId,
              mode,
              settings,
              version,
              from
            );
            if (preview.conflicts.length) {
              setConflict(preview);
              return;
            }
            publication = await publishPreviewedDoctorSchedule(
              supabase,
              selectedPracticeId,
              mode,
              settings,
              version,
              from,
              preview.token
            );
          } else if (selectedPractice?.verified)
            publication = await publishMyDoctorSchedule(
              supabase,
              selectedPracticeId,
              mode,
              settings,
              version,
              from,
              previewToken,
              decision
            );
          break;
        } catch (cause) {
          const code = scheduleErrorCode(cause);
          if (attempt > 0) throw cause;
          if (code === scheduleErrorCodes.changedElsewhere) {
            const latest = (await saved.refetch()).data;
            if (!latest) throw cause;
            const rebased = rebaseOnto(latest, settings);
            if (!rebased) return;
            ({ settings, version, baseline: requestBaseline } = rebased);
          } else if (code !== scheduleErrorCodes.newConflict) throw cause;
          // Re-preview: new overlaps reopen the conflict dialog with a fresh token.
          previewToken = undefined;
          decision = undefined;
        }
      }
      if (submitted) {
        // The request holds these edits; leaving the editor loses nothing.
        replaceDraft(
          draftFromSettings(settings, mode),
          requestBaseline,
          version,
          "submitted"
        );
        await queryClient.invalidateQueries({
          queryKey: ["schedule-change-requests"],
        });
        showToast({
          title: "Sent for approval",
          message: `${selectedPractice?.facility_name ?? "The facility"} will review this change. Your current schedule stays live until it is approved.`,
          type: "success",
        });
        return;
      }
      const result =
        publication?.settings ??
        (await saveMySchedulePreferences(
          supabase,
          selectedPracticeId,
          settings,
          version
        ));
      const resultSettings = preferencesToScheduleSettings(result);
      replaceDraft(
        draftFromSettings(resultSettings, mode),
        resultSettings,
        Number(result.row_version),
        "published"
      );
      setConflict(null);
      await queryClient.invalidateQueries({ queryKey: ["my-doctor-schedule"] });
      await queryClient.invalidateQueries({
        queryKey: ["schedule-adjustments"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["schedule-busy-blocks"],
      });
      queryClient.setQueryData(
        ["my-doctor-schedule", selectedPracticeId],
        result
      );
      const active = publication?.settings.published_modes?.includes(mode);
      showToast({
        title: publication
          ? active
            ? "Schedule published"
            : "Schedule paused"
          : "Schedule saved",
        message: options.previewToken
          ? "Schedule saved. Conflicting availability was adjusted. Review the affected service schedules below."
          : publication
            ? active
              ? `Schedule published from ${formatDisplayDate(from)} for this practice and visit type. Existing appointments keep their times.`
              : "Future unbooked slots are withdrawn. Existing appointments keep their times."
            : "Publish after your practice is verified.",
        type: "success",
      });
    } catch (cause) {
      setConflict(null);
      // The facility now approves changes: refresh so the editor submits a request.
      if (scheduleErrorCode(cause) === "PT403")
        void queryClient.invalidateQueries({ queryKey: ["schedule-approval"] });
      showToast({
        title: "Could not publish schedule",
        message: scheduleErrorMessage(cause, "Try again."),
        type: "error",
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
      setPendingAction(null);
    }
  }

  async function save() {
    await persist();
  }
  function selectPractice(practice: ClinicPractice) {
    setConflict(null);
    setPracticeId(practice.practice_id);
    if (doctorId && practice.is_clinician && practice.verified)
      void setSelectedPracticeId(doctorId, practice.practice_id)
        .then(() =>
          queryClient.setQueryData(
            selectedPracticeQueryKey(doctorId),
            practice.practice_id
          )
        )
        .catch(() =>
          showToast({
            title: "Could not remember practice",
            type: "error",
          })
        );
  }
  return {
    selectPractice,
    queryClient,
    showScheduleHelp,
    hideScheduleHelp,
    showToast,
    doctorId,
    doctorProfile,
    zone,
    practices,
    setPracticeId,
    selectedPracticeId,
    selectedPractice,
    associationRequests,
    pendingAssociation,
    rejectedAssociation,
    saved,
    draft,
    busy,
    pendingAction,
    setEffectiveDate,
    today,
    startsFrom,
    dailyLimit,
    suggestion,
    suggestedTimes,
    offerSuggestion,
    applySuggestion,
    hasChanges: pendingEdits,
    validate,
    // Null for a first schedule, which has no saved copy to compare with.
    changes: baseline
      ? draftChanges(draftFromSettings(baseline, mode), editorDraft)
      : null,
    summary: draftSummary(editorDraft, mode),
    startsFromLabel:
      startsFrom === today ? "today" : formatDisplayDate(startsFrom),
    update,
    save,
    conflict,
    approvalRequired,
    approvalChecking,
    scheduleRequest,
    withdrawRequest,
    busyBlocks: busyBlocks.data ?? [],
    busyOverlaps,
    batchingHints,
    remoteChanged,
    dismissConflict: () => setConflict(null),
    confirmConflict: (decision?: ScheduleConflictDecision) =>
      conflict?.can_replace || (decision && conflict?.can_request)
        ? persist({
            previewToken: conflict!.token,
            decision,
            effectiveFrom: conflict!.effective_from,
          })
        : Promise.resolve(),
    startFromSuggestedDate: (date: string) => {
      setConflict(null);
      setEffectiveDate(date);
      return persist({ effectiveFrom: date });
    },
  };
}

type DraftStatus = "edited" | "submitted" | "published";

type DraftSnapshot = {
  practiceId: string | null | undefined;
  mode: ScheduleMode;
  status: DraftStatus;
  draft: Schedule;
  baseline: DoctorScheduleSettings | null;
  version: number;
};

function hasNewerSchedule(
  saved: DoctorSchedulePreferences | null | undefined,
  practiceId: string | null | undefined,
  version: number
): saved is DoctorSchedulePreferences {
  return Boolean(
    saved &&
    saved.practice_id === practiceId &&
    Number(saved.row_version) > version
  );
}

function useScheduleDraft(
  mode: ScheduleMode,
  practiceId: string | null | undefined,
  saved?: DoctorSchedulePreferences | null
) {
  const [snapshot, setSnapshot] = useState<DraftSnapshot | null>(null);
  const matchingDraft =
    snapshot?.practiceId === practiceId && snapshot?.mode === mode
      ? snapshot
      : null;
  if (snapshot && !matchingDraft) setSnapshot(null);

  const snapshotApplies =
    matchingDraft &&
    (matchingDraft.status === "edited" ||
      !hasNewerSchedule(saved, practiceId, matchingDraft.version));
  const activeSnapshot = snapshotApplies ? matchingDraft : null;
  const savedSettings = saved ? preferencesToScheduleSettings(saved) : null;
  const baseline = activeSnapshot ? activeSnapshot.baseline : savedSettings;
  const version = activeSnapshot?.version ?? Number(saved?.row_version ?? 0);
  const draft =
    activeSnapshot?.draft ??
    (baseline ? draftFromSettings(baseline, mode) : initialSchedule(mode));

  function replaceDraft(
    next: Schedule,
    base: DoctorScheduleSettings | null,
    nextVersion: number,
    status: DraftStatus
  ) {
    setSnapshot({
      practiceId,
      mode,
      draft: next,
      baseline: base,
      version: nextVersion,
      status,
    });
  }

  function updateDraft(changes: Partial<Schedule>) {
    setSnapshot((current) => {
      const sameContext =
        current?.practiceId === practiceId && current?.mode === mode;
      const previous =
        sameContext &&
        (current.status === "edited" ||
          !hasNewerSchedule(saved, practiceId, current.version))
          ? current
          : null;
      return {
        practiceId,
        mode,
        status: "edited",
        draft: normalizeDraft(
          { ...(previous?.draft ?? draft), ...changes },
          mode
        ),
        baseline: previous ? previous.baseline : baseline,
        version: previous?.version ?? version,
      };
    });
  }

  return {
    draft,
    baseline,
    version,
    pendingEdits: activeSnapshot?.status === "edited",
    updateDraft,
    replaceDraft,
  };
}

function useSchedulePractice() {
  const { profile } = useMobileSession();
  const doctorId = profile?.doctor?.id;
  const doctorProfile = useQuery({
    queryKey: ["my-doctor-profile"],
    queryFn: () => getMyDoctorProfile(supabase!),
    enabled: Boolean(supabase),
  });
  const zone = doctorProfile.data?.booking_timezone;
  const practices = useQuery({
    queryKey: ["my-practices"],
    queryFn: () => listMyPractices(supabase!),
    enabled: Boolean(supabase),
  });
  const preferredPractice = useQuery({
    queryKey: selectedPracticeQueryKey(doctorId),
    queryFn: () => getSelectedPracticeId(doctorId!),
    enabled: Boolean(doctorId),
  });
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const availablePractices = practices.data as ClinicPractice[] | undefined;
  const selectedPractice = pickSchedulePractice(
    availablePractices,
    practiceId,
    preferredPractice.data
  );
  const selectedPracticeId = selectedPractice?.practice_id ?? null;
  const associationRequests = useQuery({
    queryKey: ["my-doctor-facility-requests"],
    queryFn: () => listMyDoctorFacilityRequests(supabase!),
    enabled: Boolean(supabase && availablePractices && !selectedPracticeId),
  });
  const requests = associationRequests.data as
    Awaited<ReturnType<typeof listMyDoctorFacilityRequests>> | undefined;
  const pendingAssociation = requests?.find(
    (item) => item.status === "pending"
  );
  const rejectedAssociation = requests?.find(
    (item) => item.status === "rejected"
  );

  return {
    doctorId,
    doctorProfile,
    zone,
    practices,
    selectedPracticeId,
    selectedPractice,
    associationRequests,
    pendingAssociation,
    rejectedAssociation,
    setPracticeId,
  };
}

function pickSchedulePractice(
  practices: ClinicPractice[] | undefined,
  localId: string | null,
  preferredId: string | null | undefined
) {
  if (!practices) return undefined;
  return (
    practices.find((item) => item.practice_id === localId) ??
    practices.find((item) => item.practice_id === preferredId) ??
    practices[0]
  );
}

function useScheduleStartDate(
  selectedPracticeId: string | null,
  mode: ScheduleMode,
  zone: string | null | undefined
) {
  const dateContext = { practiceId: selectedPracticeId, mode, date: "" };
  const [effectiveStart, setEffectiveStart] = useState(dateContext);
  const sameEditor =
    effectiveStart.practiceId === selectedPracticeId &&
    effectiveStart.mode === mode;
  if (!sameEditor) setEffectiveStart(dateContext);
  const effectiveDate = sameEditor ? effectiveStart.date : "";
  const setEffectiveDate = (date: string) =>
    setEffectiveStart({ ...dateContext, date });
  const today = localDateKey(new Date(), zone || "Asia/Kolkata");
  const startsFrom =
    effectiveDate && effectiveDate >= today ? effectiveDate : today;

  return { today, startsFrom, setEffectiveDate };
}

function scheduleDurationOptions(
  draft: Schedule,
  mode: ScheduleMode,
  saved: DoctorSchedulePreferences | null | undefined
) {
  const dailyLimit = mode === "online" ? draft.online : draft.walkIn;
  const suggestion = suggestConsultationDuration(
    draft.start,
    draft.end,
    dailyLimit,
    draft.timeBlocks
  );
  // Appointment times the suggested duration would create within the hours.
  const suggestedTimes = suggestion
    ? (draft.timeBlocks ?? [{ start: draft.start, end: draft.end }]).flatMap(
        (block) => previewTimeBlock(block.start, block.end, suggestion)
      )
    : [];
  const currentDuration =
    mode === "online"
      ? draft.onlineDuration
      : mode === "home"
        ? draft.homeDuration
        : draft.duration;
  // Offered inline during setup only; a published duration is never recalculated.
  const offerSuggestion =
    mode !== "home" &&
    suggestion !== null &&
    suggestion !== currentDuration &&
    !saved?.published_modes?.includes(mode);

  return { dailyLimit, suggestion, suggestedTimes, offerSuggestion };
}

function useScheduleAvailability({
  selectedPracticeId,
  selectedPractice,
  mode,
  startsFrom,
  draft,
}: {
  selectedPracticeId: string | null;
  selectedPractice?: ClinicPractice;
  mode: ScheduleMode;
  startsFrom: string;
  draft: Schedule;
}) {
  const verified = Boolean(
    supabase && selectedPracticeId && selectedPractice?.verified
  );
  const workdays = draft.days.map((day) => day + 1);
  const blocks = draft.timeBlocks ?? [{ start: draft.start, end: draft.end }];
  const busyBuffer = mode === "home" ? (draft.homeTravelBuffer ?? 0) : 0;
  const busyBlocks = useQuery({
    queryKey: ["schedule-busy-blocks", selectedPracticeId, mode, startsFrom],
    queryFn: () =>
      listMyScheduleBusyBlocks(
        supabase!,
        selectedPracticeId!,
        mode,
        startsFrom
      ),
    enabled: verified,
    retry: false,
  });
  const rows = busyBlocks.data ?? [];
  const busyOverlaps = scheduleBusyOverlaps(rows, workdays, blocks, busyBuffer);
  // Advisory only: online hours are kept on time best when batched before
  // or after clinic hours, in blocks of at least an hour.
  const batchingHints = scheduleBatchingHints(mode, workdays, blocks, rows);
  // Hospitals and clinics the doctor does not run approve schedule changes;
  // the doctor's own clinic publishes directly. The backend enforces this.
  const approval = useQuery({
    queryKey: ["schedule-approval", selectedPracticeId],
    queryFn: () =>
      scheduleChangeRequiresApproval(supabase!, selectedPracticeId!),
    enabled: verified,
  });
  const approvalRequired = approval.data === true;
  // Until this is known, publishing could bypass a facility that approves changes.
  const approvalChecking = approval.isLoading;
  const changeRequests = useQuery({
    queryKey: ["schedule-change-requests", selectedPracticeId],
    queryFn: () => listMyScheduleChangeRequests(supabase!, selectedPracticeId!),
    enabled: Boolean(supabase && selectedPracticeId && approvalRequired),
  });
  // Newest request for this service: pending, or the latest decision.
  const scheduleRequest = changeRequests.data?.find(
    (request) => request.kind === "schedule" && request.service_mode === mode
  );

  return {
    busyBlocks,
    busyOverlaps,
    batchingHints,
    approvalRequired,
    approvalChecking,
    scheduleRequest,
  };
}
