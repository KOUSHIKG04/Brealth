import { useAppointments } from "../hooks/useAppointments";
import { appointmentRecoveryView } from "@startup/contracts";
import { AppointmentRecoveryActions } from "../components/AppointmentRecoveryActions";
import { AppointmentRecovery } from "../components/AppointmentRecovery";
import { bookAgainRoute } from "../utils/bookAgain";
import {
  bookingFilterLabels,
  bookingFilters,
} from "../utils/appointmentsConstants";
import { AppText as Text } from "@startup/mobile-ui";
import { useCallback, useState } from "react";

import { FlatList, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";

import { colors, fontFamilies, spacing } from "@startup/design-tokens";
import {
  Button,
  Chip,
  FadedScrollView,
  Header,
  ModalSurface,
  Skeleton,
} from "@startup/mobile-ui";
import BookingCard from "../components/BookingCard";
import type {
  AppointmentsScreenProps,
  BookingFilter,
} from "../types/appointments";
import { clinicAppointmentCard } from "../utils/clinicAppointmentCard";
import { clinicVisitRoute } from "../utils/clinicVisit";

export function AppointmentsScreen({ onBackPress }: AppointmentsScreenProps) {
  const { filter, setFilter, appointments, cancel, visible, now } =
    useAppointments({
      onBackPress,
    });
  const [menuAppointmentId, setMenuAppointmentId] = useState<string | null>(
    null
  );
  const [recoveryTarget, setRecoveryTarget] = useState<{
    id: string;
    intent: "reschedule" | "review";
  } | null>(null);
  // Optional actions live behind the card's ⋮ menu. A doctor's rescheduling
  // request stays on the card itself because the patient must respond.
  const menuActions = (item: (typeof visible)[number]) => {
    const view = appointmentRecoveryView(item, now);
    return {
      reschedule:
        view.canReschedule && !item.recovery?.schedule_change?.pending,
      rescheduleLabel: view.requiresApproval
        ? "Request reschedule"
        : "Reschedule",
      review: view.canReview,
      bookAgain: view.bookAgain,
      cancel: view.canCancel,
    };
  };
  const hasMenuActions = (actions: ReturnType<typeof menuActions>) =>
    actions.reschedule || actions.review || actions.bookAgain || actions.cancel;
  const menuAppointment = visible.find((item) => item.id === menuAppointmentId);
  const menu = menuAppointment ? menuActions(menuAppointment) : null;
  const recoveryAppointment = visible.find(
    (item) => item.id === recoveryTarget?.id
  );
  const renderFilter = useCallback(
    ({ item }: { item: BookingFilter }) => (
      <Chip
        variant="radio"
        selected={filter === item}
        theme="patient"
        label={bookingFilterLabels[item]}
        onPress={() => setFilter(item)}
      />
    ),
    [filter, setFilter]
  );

  return (
    <View style={styles.screen}>
      <Header title="My Bookings" app="patient" onBackPress={onBackPress} />
      <FadedScrollView
        onRefresh={() => appointments.refetch({ throwOnError: true })}
        refreshTheme="patient"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <FlatList
          horizontal
          contentContainerStyle={styles.filters}
          showsHorizontalScrollIndicator={false}
          data={bookingFilters}
          keyExtractor={(option) => option}
          renderItem={renderFilter}
        />
        {appointments.isLoading ? (
          <View style={styles.loadingList}>
            <Skeleton theme="patient" height={144} radius={16} />
            <Skeleton theme="patient" height={144} radius={16} />
          </View>
        ) : null}
        {!appointments.isLoading &&
        !appointments.isError &&
        visible.length === 0 ? (
          <View style={styles.emptyState}>
            <Text variant="cardHeading" style={styles.emptyTitle}>
              No {filter === "All" ? "" : `${filter.toLowerCase()} `}bookings
              yet
            </Text>
            <Text variant="body" style={styles.emptyDescription}>
              {filter === "Medicine and test"
                ? "This booking type is not connected yet."
                : "Find a verified doctor and choose an available slot."}
            </Text>
            {filter !== "Medicine and test" ? (
              <Button
                label="Find a doctor"
                onPress={() => router.push("/find-doctor" as Href)}
              />
            ) : null}
          </View>
        ) : null}
        {visible.map((item) => {
          const recovery = appointmentRecoveryView(item, now);
          const canShowQr = recovery.canShowQr;
          const canJoin = recovery.canJoin;
          const showQueue = recovery.canShowQueue;
          const actions = menuActions(item);
          const doctorRequested =
            recovery.canReschedule &&
            Boolean(item.recovery?.schedule_change?.pending);
          const paymentDue =
            item.confirmation_payment_pending &&
            item.status === "pending" &&
            Date.parse(item.request_expires_at ?? "") > now;
          const hasFooter =
            paymentDue ||
            canShowQr ||
            canJoin ||
            showQueue ||
            item.status === "completed" ||
            doctorRequested ||
            Boolean(recovery.message) ||
            Boolean(item.recovery?.request) ||
            Boolean(item.recovery?.rescheduled_to_id);
          return (
            <BookingCard
              key={item.id}
              appointment={clinicAppointmentCard(item)}
              statusLabel={recovery.patientStatus}
              onMorePress={
                hasMenuActions(actions)
                  ? () => setMenuAppointmentId(item.id)
                  : undefined
              }
              moreDisabled={cancel.isPending}
              moreLoading={cancel.isPending && cancel.variables?.id === item.id}
              onPress={() =>
                router.push({
                  pathname: "/appointment-details/[id]",
                  params: { id: item.id },
                } as Href)
              }
              footer={
                hasFooter ? (
                  <View style={styles.cardActions}>
                    {paymentDue ? (
                      <Button
                        label="Complete payment"
                        onPress={() =>
                          router.push({
                            pathname: "/appointment-details/[id]",
                            params: { id: item.id },
                          } as Href)
                        }
                        style={styles.actionButton}
                        labelStyle={styles.actionLabel}
                      />
                    ) : null}
                    <AppointmentRecoveryActions
                      item={item}
                      now={now}
                      placement="card"
                      buttonStyle={styles.actionButton}
                      labelStyle={styles.actionLabel}
                    />
                    {canShowQr || showQueue ? (
                      <Button
                        label={
                          canShowQr ? "Show check-in QR" : "View clinic queue"
                        }
                        onPress={() =>
                          router.push(clinicVisitRoute(item) as unknown as Href)
                        }
                        style={styles.actionButton}
                        labelStyle={styles.actionLabel}
                      />
                    ) : null}
                    {canJoin ? (
                      <Button
                        label="Join consultation"
                        onPress={() =>
                          router.push({
                            pathname: "/visit-session",
                            params: {
                              ...clinicAppointmentCard(item),
                              mode: "online-video",
                            },
                          } as unknown as Href)
                        }
                        style={styles.actionButton}
                        labelStyle={styles.actionLabel}
                      />
                    ) : null}
                    {item.status === "completed" ? (
                      <View style={styles.ratingRow}>
                        <Text variant="inherit" style={styles.thankYou}>
                          Thank you
                        </Text>
                        <Button
                          label="Rate doctor"
                          variant="outline"
                          style={styles.actionButton}
                          labelStyle={styles.actionLabel}
                          onPress={() =>
                            router.push({
                              pathname: "/rate-doctor/[id]",
                              params: { id: item.id },
                            } as Href)
                          }
                        />
                      </View>
                    ) : null}
                  </View>
                ) : undefined
              }
            />
          );
        })}
      </FadedScrollView>
      <BookingActionsMenu
        menuAppointment={menuAppointment}
        menu={menu}
        hasMenuActions={hasMenuActions}
        setMenuAppointmentId={setMenuAppointmentId}
        setRecoveryTarget={setRecoveryTarget}
        cancel={cancel}
        menuAppointmentId={menuAppointmentId}
      />
      {recoveryAppointment && recoveryTarget ? (
        <AppointmentRecovery
          key={`${recoveryAppointment.id}-${recoveryTarget.intent}`}
          item={recoveryAppointment}
          intent={recoveryTarget.intent}
          onClose={() => setRecoveryTarget(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.patient.background },
  content: {
    gap: 16,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 126,
  },
  filters: { gap: 8 },
  loadingList: { gap: 12 },
  cardActions: { gap: 12 },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  thankYou: {
    color: colors.white,
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  actionButton: {
    alignSelf: "stretch",
    minWidth: 0,
    borderColor: "#FFFFFF99",
    borderWidth: 1,
  },
  actionLabel: { fontSize: 14, color: colors.white },
  menuTitle: {
    color: colors.patient.text,
    fontFamily: fontFamilies.semibold,
    fontSize: 18,
    lineHeight: 24,
  },
  description: {
    color: colors.patient.textSecondary,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyState: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 56,
  },
  emptyTitle: {
    color: colors.patient.text,
    fontFamily: fontFamilies.semibold,
    fontSize: 16,
    fontWeight: "600",
  },
  emptyDescription: {
    color: colors.patient.textSecondary,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    textAlign: "center",
  },
  error: { color: colors.patient.text, fontFamily: fontFamilies.medium },
});

function BookingActionsMenu({
  menuAppointment,
  menu,
  hasMenuActions,
  setMenuAppointmentId,
  setRecoveryTarget,
  cancel,
  menuAppointmentId,
}: {
  menuAppointment:
    ReturnType<typeof useAppointments>["visible"][number] | undefined;
  menu: {
    reschedule: boolean;
    rescheduleLabel: string;
    review: boolean;
    bookAgain: boolean;
    cancel: boolean;
  } | null;
  hasMenuActions: (
    actions: ReturnType<
      (item: {
        id: string;
        visit_mode: "online" | "clinic" | "home";
        public_code: string;
        status:
          | "pending"
          | "rejected"
          | "confirmed"
          | "in_consultation"
          | "completed"
          | "cancelled"
          | "no_show";
        row_version: string;
        patient_id: string;
        patient_name: string;
        patient_public_code: string;
        patient_gender: string | null;
        patient_age_years: number | null;
        patient_blood_group: string | null;
        service_name: string;
        doctor_name: string;
        facility_name: string;
        reason: string | null;
        fee_minor: string;
        currency: string;
        starts_at: string;
        ends_at: string;
        timezone: string;
        request_expires_at: string | null;
        decision_reason: string | null;
        queue_state:
          | "completed"
          | "cancelled"
          | "no_show"
          | "awaiting_arrival"
          | "waiting"
          | "called"
          | "in_service"
          | "held"
          | null;
        ticket_number: number | null;
        ahead_count: number;
        can_consult: boolean;
        assessment: string | null;
        clinic_queue?:
          | {
              planned_number: number | null;
              position: number | null;
              patients_ahead: number;
              currently_serving: number | null;
              late_review_required: boolean | null;
              grace_minutes: number;
              can_call: boolean | null;
              estimated_start: string | null;
              estimated_end: string | null;
              updated_at: string;
            }
          | null
          | undefined;
        home_visit_details?:
          | {
              address: string;
              latitude: number;
              longitude: number;
              instructions: string | null;
              receiver_name: string | null;
              receiver_phone: string | null;
            }
          | null
          | undefined;
        confirmation_payment_pending?: boolean | undefined;
        payment_summary?:
          | {
              appointment_id: string;
              enabled: boolean;
              mode: "test" | "live";
              amount_minor: number;
              captured_minor: number;
              due_minor: number;
            }
          | undefined;
        booking_payment_method?: "online" | "reception" | undefined;
        recovery?:
          | {
              outcome: "rescheduled" | "doctor_unavailable" | null;
              rescheduled_from_id: string | null;
              rescheduled_to_id: string | null;
              reschedule_count: number;
              online_grace_minutes: number;
              reschedule_cutoff_minutes: number;
              max_self_reschedules: number;
              attendance_deadline: string;
              can_manage: boolean;
              request: {
                id: string;
                kind: "reschedule" | "review";
                reason: string;
                status: "pending" | "approved" | "rejected" | "withdrawn";
                row_version: string;
                target_starts_at: string | null;
                decision_note: string | null;
                replacement_id: string | null;
              } | null;
              schedule_change?:
                | { reason: string; requested_at: string; pending: boolean }
                | null
                | undefined;
            }
          | undefined;
        practice_id?: string | null | undefined;
        practice_service_id?: string | null | undefined;
        patient_phone?: string | null | undefined;
        source?:
          | "patient_online"
          | "reception_walk_in"
          | "staff_booking"
          | "offline_sync"
          | undefined;
      }) => {
        reschedule: boolean;
        rescheduleLabel: string;
        review: boolean;
        bookAgain: boolean;
        cancel: boolean;
      }
    >
  ) => boolean;
  setMenuAppointmentId: import("react").Dispatch<
    import("react").SetStateAction<string | null>
  >;
  setRecoveryTarget: import("react").Dispatch<
    import("react").SetStateAction<{
      id: string;
      intent: "reschedule" | "review";
    } | null>
  >;
  cancel: ReturnType<typeof useAppointments>["cancel"];
  menuAppointmentId: string | null;
}) {
  return (
    <ModalSurface
      visible={Boolean(menuAppointment && menu && hasMenuActions(menu))}
      onClose={() => setMenuAppointmentId(null)}
      dismissOnBackdrop
    >
      <Text variant="inherit" style={styles.menuTitle}>
        Booking actions
      </Text>
      <Text variant="inherit" style={styles.description}>
        {menuAppointment?.doctor_name}
        {menuAppointment ? ` · ${menuAppointment.public_code.slice(-8)}` : ""}
      </Text>
      {menu?.reschedule ? (
        <Button
          theme="patient"
          label={menu.rescheduleLabel}
          variant="outline"
          onPress={() => {
            if (!menuAppointment) return;
            setMenuAppointmentId(null);
            setRecoveryTarget({
              id: menuAppointment.id,
              intent: "reschedule",
            });
          }}
        />
      ) : null}
      {menu?.review ? (
        <Button
          theme="patient"
          label="Report a problem"
          variant="outline"
          onPress={() => {
            if (!menuAppointment) return;
            setMenuAppointmentId(null);
            setRecoveryTarget({ id: menuAppointment.id, intent: "review" });
          }}
        />
      ) : null}
      {menu?.bookAgain ? (
        <Button
          theme="patient"
          label="Book again"
          variant="outline"
          onPress={() => {
            if (!menuAppointment) return;
            setMenuAppointmentId(null);
            router.push(bookAgainRoute(menuAppointment));
          }}
        />
      ) : null}
      {menu?.cancel ? (
        <Button
          theme="patient"
          label="Cancel booking"
          variant="danger"
          disabled={cancel.isPending || !menuAppointment}
          loading={
            cancel.isPending && cancel.variables?.id === menuAppointmentId
          }
          onPress={() => {
            if (!menuAppointment || cancel.isPending) return;
            setMenuAppointmentId(null);
            cancel.mutate(menuAppointment);
          }}
        />
      ) : null}
      <Button
        theme="patient"
        label="Close"
        variant="ghost"
        onPress={() => setMenuAppointmentId(null)}
      />
    </ModalSurface>
  );
}
