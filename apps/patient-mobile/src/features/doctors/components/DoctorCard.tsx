import type { DoctorCardProps } from "../types/doctor-card";

export type { DoctorCardProps } from "../types/doctor-card";

import { AppText as Text } from "@startup/mobile-ui";
import { useRef, type ReactNode } from "react";
import { type GestureResponderEvent, StyleSheet, View } from "react-native";
import { Briefcase, Star, UserRound } from "lucide-react-native";
import { colors, radius, surfaces } from "@startup/design-tokens";
import { Card } from "@startup/mobile-ui";

function splitQualification(q: string): {
  degree: string;
  department: string | null;
} {
  const match = q.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return { degree: match[1].trim(), department: match[2].trim() };
  }
  return { degree: q.trim(), department: null };
}

export default function DoctorCard({
  name,
  qualification,
  specialty,
  experience,
  rating,
  showRating = false,
  fee = "",
  distanceMeters,
  hideFee = false,
  hideExperience = false,
  onPress,
  contextLabel,
  variant = "default",
  style,
}: DoctorCardProps) {
  const { degree, department } = splitQualification(qualification);

  const touchStartPos = useRef<{ x: number; y: number } | null>(null);
  const isDragOrScroll = useRef(false);

  const handleTouchStart = (e: GestureResponderEvent) => {
    touchStartPos.current = {
      x: e.nativeEvent.pageX,
      y: e.nativeEvent.pageY,
    };
    isDragOrScroll.current = false;
  };

  const handleTouchMove = (e: GestureResponderEvent) => {
    if (!touchStartPos.current) return;
    const dx = Math.abs(e.nativeEvent.pageX - touchStartPos.current.x);
    const dy = Math.abs(e.nativeEvent.pageY - touchStartPos.current.y);
    if (dx > 7 || dy > 7) {
      isDragOrScroll.current = true;
    }
  };

  const handlePress = () => {
    if (isDragOrScroll.current) return;
    onPress?.();
  };

  const interaction = onPress
    ? {
        onPress: handlePress,
        onTouchStart: handleTouchStart,
        onTouchMove: handleTouchMove,
      }
    : undefined;
  const card = {
    name,
    degree,
    department,
    specialty,
    contextLabel,
    displayExperience: hideExperience ? "" : experience,
    displayRating: showRating ? rating : "",
    displayFee: hideFee ? "" : fee,
  };
  const profile = variant === "profile";
  const distanceLabel =
    distanceMeters == null
      ? ""
      : `${(distanceMeters / 1000).toFixed(1)} km away`;
  const sizing = profile
    ? { borderRadius: radius.md, gap: 13, padding: 16 }
    : { borderRadius: radius.lg, gap: 10, padding: 14 };
  const accessibilityLabel = doctorCardAccessibilityLabel(
    card,
    profile,
    distanceLabel
  );
  return (
    <Card
      accessibilityLabel={accessibilityLabel}
      variant="outlined"
      backgroundColor="#E6F4F3"
      {...sizing}
      {...interaction}
      pressRetentionOffset={8}
      style={[styles.cardSurface, style]}
    >
      {profile ? (
        <DoctorProfileCard {...card} />
      ) : (
        <DoctorDirectoryCard
          {...card}
          detail={variant === "detail"}
          distanceLabel={distanceLabel}
        />
      )}
    </Card>
  );
}

type DoctorCardContent = Pick<
  DoctorCardProps,
  "name" | "specialty" | "contextLabel"
> & {
  degree: string;
  department: string | null;
  displayExperience?: string;
  displayRating?: string;
  displayFee: string;
};

function doctorCardAccessibilityLabel(
  card: DoctorCardContent,
  profile: boolean,
  distanceLabel: string
) {
  const parts = [card.name, card.specialty];
  if (!profile && card.displayRating)
    parts.push(`rating ${card.displayRating}`);
  if (card.displayFee) parts.push(`consultation fee ${card.displayFee}`);
  if (!profile && distanceLabel) parts.push(distanceLabel);
  return parts.join(", ");
}

function DoctorProfileCard({
  name,
  specialty,
  contextLabel,
  degree,
  displayExperience,
  displayRating,
}: DoctorCardContent) {
  return (
    <>
      <View style={styles.headerRow}>
        <View style={styles.avatarSquare}>
          <UserRound color={colors.white} size={25} strokeWidth={2} />
        </View>

        <View style={styles.doctorInfo}>
          <View style={styles.nameRow}>
            <Text
              variant="cardHeading"
              numberOfLines={1}
              style={styles.profileName}
            >
              {name}
            </Text>
            {contextLabel ? (
              <View style={styles.contextBadge}>
                <Text variant="caption" style={styles.contextBadgeText}>
                  {contextLabel}
                </Text>
              </View>
            ) : null}
          </View>

          {degree ? (
            <Text
              variant="label"
              numberOfLines={1}
              style={styles.secondaryText}
            >
              {degree}
            </Text>
          ) : null}

          <Text variant="label" numberOfLines={1} style={styles.specialtyText}>
            {specialty}
          </Text>
        </View>
      </View>

      {displayExperience || displayRating ? (
        <View style={styles.profileGrid}>
          {displayExperience ? (
            <MetricCell
              icon={
                <Briefcase
                  color={colors.patient.primaryDark}
                  size={14}
                  strokeWidth={2}
                />
              }
              label="Experience"
              value={displayExperience}
            />
          ) : null}
          {displayRating ? (
            <MetricCell
              icon={<StarIcon />}
              label="Rating"
              value={displayRating}
            />
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function DoctorDirectoryCard({
  name,
  specialty,
  displayRating,
  displayFee,
  displayExperience,
  detail,
  degree,
  department,
  contextLabel,
  distanceLabel,
}: DoctorCardContent & { detail: boolean; distanceLabel: string }) {
  return (
    <>
      <View style={[styles.headerRow, detail && styles.detailHeaderRow]}>
        <View style={[styles.avatarSquare, detail && styles.detailAvatar]}>
          <UserRound color={colors.white} size={26} strokeWidth={1.8} />
        </View>

        <View style={[styles.doctorInfo, detail && styles.detailDoctorInfo]}>
          <Text variant="cardHeading" numberOfLines={1} style={styles.nameLine}>
            <Text variant="cardHeading" style={styles.nameText}>
              {name}
            </Text>
            {degree ? (
              <Text
                variant="label"
                style={styles.degreeText}
              >{`  ${degree}`}</Text>
            ) : null}
          </Text>

          {department ? (
            <Text
              variant="label"
              numberOfLines={1}
              style={styles.departmentText}
            >
              {department}
            </Text>
          ) : null}

          <View style={styles.specialtyRatingRow}>
            <Text
              variant="label"
              numberOfLines={1}
              style={[styles.specialtyText, styles.specialtyInRow]}
            >
              {specialty}
            </Text>
            {displayRating ? (
              <Text variant="label" numberOfLines={1} style={styles.ratingText}>
                {displayRating}
              </Text>
            ) : null}
          </View>
          {contextLabel || distanceLabel ? (
            <View style={styles.contextDistanceRow}>
              {contextLabel ? (
                <Text variant="label" style={styles.contextInline}>
                  {contextLabel}
                </Text>
              ) : null}
              {distanceLabel ? (
                <Text variant="label" style={styles.distanceText}>
                  {distanceLabel}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>

      <DoctorDirectoryMetrics
        displayExperience={displayExperience}
        displayFee={displayFee}
      />
    </>
  );
}

function DoctorDirectoryMetrics({
  displayExperience,
  displayFee,
}: Pick<DoctorCardContent, "displayExperience" | "displayFee">) {
  if (!displayExperience && !displayFee) return null;
  return (
    <View style={styles.pillRow}>
      {displayExperience ? (
        <Pill balanced={Boolean(displayFee)}>
          <Text variant="label" style={styles.pillText}>
            {displayExperience}
          </Text>
        </Pill>
      ) : null}
      {displayFee ? (
        <Pill balanced={Boolean(displayExperience)}>
          <Text
            variant="label"
            style={styles.pillText}
          >{`Consultation Fee ${displayFee}`}</Text>
        </Pill>
      ) : null}
    </View>
  );
}

function Pill({
  children,
  balanced,
}: {
  children: ReactNode;
  balanced: boolean;
}) {
  return (
    <View style={[styles.pill, balanced && styles.balancedPill]}>
      {children}
    </View>
  );
}

function StarIcon() {
  return (
    <View style={styles.starWrap}>
      <Star
        size={13}
        color={colors.patient.primaryDark}
        fill={colors.patient.primaryDark}
        accessible={false}
      />
    </View>
  );
}

function MetricCell({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.profileCell}>
      <View style={styles.profileIconSurface}>{icon}</View>
      <View style={styles.profileCellText}>
        <Text variant="label" style={styles.profileCellLabel}>
          {label}
        </Text>
        <Text
          variant="bodyEmphasis"
          numberOfLines={1}
          style={styles.profileCellValue}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardSurface: {
    ...surfaces.card,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  detailHeaderRow: { alignItems: "center" },
  detailAvatar: { marginTop: 0 },
  detailDoctorInfo: { minHeight: 55, justifyContent: "center", paddingTop: 0 },
  avatarSquare: {
    width: 55,
    height: 55,
    borderRadius: "50%",
    backgroundColor: colors.patient.accent,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 4,
  },
  doctorInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingTop: 2,
  },
  nameLine: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  nameText: {
    color: colors.patient.primaryDark,
  },
  degreeText: {
    color: colors.patient.textSecondary,
  },
  departmentText: {
    color: "#677e87",
  },
  specialtyRatingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  specialtyInRow: { flexShrink: 1, minWidth: 0 },
  ratingText: {
    color: "#677e87",
    flexShrink: 0,
  },
  specialtyText: {
    color: colors.patient.primaryDark,
  },
  distanceText: {
    color: colors.patient.textSecondary,
  },
  contextDistanceRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  contextInline: {
    color: colors.patient.accent,
  },
  profileName: {
    flex: 1,
    color: colors.patient.text,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  contextBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: "#C8E8E7",
  },
  contextBadgeText: {
    color: colors.patient.primaryDark,
  },
  secondaryText: {
    color: colors.patient.textSecondary,
  },
  pillRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 2,
    alignItems: "stretch",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d9efee",
    backgroundColor: "#d9efee",
  },
  balancedPill: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  pillText: {
    color: colors.patient.primary,
    flexShrink: 1,
    textAlign: "center",
  },
  profileGrid: {
    flexDirection: "row",
    gap: 10,
  },
  profileCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.white,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "#E2EEEC",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  profileIconSurface: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.patient.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  profileCellText: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  profileCellLabel: {
    color: colors.patient.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  profileCellValue: {
    color: colors.patient.text,
  },
  starWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
});
