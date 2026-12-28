import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { AppText as Text, Button } from "@startup/mobile-ui";
import { radius, spacing, toastTokens } from "@startup/design-tokens";
import type { getSymptomCareNotice } from "../utils/doctorSearch";

const emergencyCall = { label: "Call 112 in India", number: "112" };

const mentalHealthCall = { label: "Call Tele-MANAS 14416", number: "14416" };

const guidance = {
  crisis: {
    title: "You can talk to someone now",
    message:
      "You don't have to face this alone. Tele-MANAS is India's free mental health helpline, open day and night. If you have hurt yourself, or feel you might, call 112 or ask someone near you to call.",
    calls: [mentalHealthCall, emergencyCall],
  },
  lowMood: {
    title: "Support is available",
    message:
      "You can talk to a trained counsellor on Tele-MANAS, India's free mental health helpline, open day and night. If you feel you might hurt yourself, call 112.",
    calls: [mentalHealthCall],
  },
  emergency: {
    title: "Get emergency help",
    message:
      "If these symptoms are new, recent, or happening now, call emergency services. In India, dial 112.",
    calls: [emergencyCall],
  },
  chestOrBreathing: {
    title: "Get medical advice promptly",
    message:
      "For severe trouble breathing, chest pain that lasts or spreads, or chest pain with sweating, faintness, or breathlessness, call 112 in India.",
    calls: [emergencyCall],
  },
  urgent: {
    title: "Get urgent medical advice",
    message:
      "Contact a local clinician or urgent care service now. If symptoms are severe or you feel faint or very unwell, seek emergency help. In India, dial 112.",
    calls: [],
  },
};

export function SymptomCareNotice({
  kind,
  onShowDoctors,
}: {
  kind: NonNullable<ReturnType<typeof getSymptomCareNotice>>;
  onShowDoctors?: () => void;
}) {
  const [failedNumber, setFailedNumber] = useState("");
  const { title, message, calls } = guidance[kind];
  const emergency = kind === "emergency";
  const palette = toastTokens.light;
  const foreground = emergency ? palette.error : palette.warning;
  return (
    <View
      style={[
        styles.notice,
        {
          backgroundColor: emergency ? palette.errorSoft : palette.warningSoft,
        },
      ]}
    >
      <View accessibilityLiveRegion="polite">
        <Text
          accessibilityRole="header"
          variant="cardHeading"
          style={{ color: foreground }}
        >
          {title}
        </Text>
        <Text variant="body" style={{ color: foreground }}>
          {message}
        </Text>
      </View>
      {calls.map(({ label, number }) => (
        <Button
          key={number}
          label={label}
          variant={emergency ? "danger" : "outline"}
          style={[
            styles.callButton,
            emergency
              ? { backgroundColor: foreground }
              : { borderColor: foreground },
          ]}
          labelStyle={emergency ? undefined : { color: foreground }}
          onPress={() => {
            setFailedNumber("");
            void Linking.openURL(`tel:${number}`).catch(() =>
              setFailedNumber(number)
            );
          }}
        />
      ))}
      {failedNumber !== "" && (
        <Text
          accessibilityLiveRegion="polite"
          variant="body"
          style={{ color: foreground }}
        >
          Open your phone app and dial {failedNumber}.
        </Text>
      )}
      {onShowDoctors && (
        <Button
          label="Show doctors anyway"
          variant="ghost"
          style={styles.callButton}
          labelStyle={{ color: foreground }}
          onPress={onShowDoctors}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  callButton: { minHeight: 48 },
});
