import { useProfileSettings } from "../hooks/useProfileSettings";
import type { SettingsViewProps } from "../types/settings-view";
import { AppText as Text } from "@startup/mobile-ui";

import { Pressable, StyleSheet, Switch, View } from "react-native";
import {
  ChevronRight,
  LogOut,
  MessageCircle,
  Moon,
  ShieldCheck,
} from "lucide-react-native";
import {
  colors,
  fontFamilies,
  radius,
  spacing,
  surfaces,
} from "@startup/design-tokens";
import { Card, FadedScrollView, Header } from "@startup/mobile-ui";
import { HelpModal } from "./HelpModal";
import { LogoutModal } from "./LogoutModal";
import { PrivacyModal } from "./PrivacyModal";

export function SettingsView({ onBack }: SettingsViewProps) {
  const {
    helpOpen,
    setHelpOpen,
    privacyOpen,
    setPrivacyOpen,
    logoutOpen,
    setLogoutOpen,
  } = useProfileSettings({ onBack });
  return (
    <View style={styles.screen}>
      <Header title="Settings" app="patient" onBackPress={onBack} />
      <FadedScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Option 1: Theme Toggle (DISABLED) */}
        <Card
          variant="outlined"
          borderRadius={radius.md}
          backgroundColor={colors.white}
          padding={16}
          style={styles.cardSurface}
        >
          <View style={[styles.settingItemRow, styles.disabledRow]}>
            <View style={styles.iconCircle}>
              <Moon color="#64748B" size={18} />
            </View>
            <View style={styles.copyCol}>
              <Text
                variant="cardHeading"
                style={[styles.rowTitle, styles.disabledTitle]}
              >
                Dark Mode
              </Text>
              <Text variant="cardHeading" style={styles.rowSubtitle}>
                System default • Dark mode coming soon
              </Text>
            </View>
            <View style={styles.themeToggleArea}>
              <Switch
                accessibilityLabel="Dark Mode"
                accessibilityHint="Dark mode is not available yet."
                disabled={true}
                value={false}
                trackColor={{ false: "#E2E8F0", true: "#087F78" }}
                thumbColor="#CBD5E1"
              />
            </View>
          </View>
        </Card>

        {/* Option 2: Help and Support */}
        <Card
          variant="outlined"
          borderRadius={radius.md}
          backgroundColor={colors.white}
          padding={16}
          style={styles.cardSurface}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Help and Support"
            onPress={() => setHelpOpen(true)}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.iconCircle}>
              <MessageCircle color={colors.patient.primaryDark} size={18} />
            </View>
            <View style={styles.copyCol}>
              <Text variant="cardHeading" style={styles.rowTitle}>
                Help and Support
              </Text>
              <Text variant="cardHeading" style={styles.rowSubtitle}>
                FAQs, 24/7 helpline & contact care
              </Text>
            </View>
            <ChevronRight color="#8EA0B4" size={18} />
          </Pressable>
        </Card>

        {/* Option 3: Privacy Policy */}
        <Card
          variant="outlined"
          borderRadius={radius.md}
          backgroundColor={colors.white}
          padding={16}
          style={styles.cardSurface}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Privacy Policy"
            onPress={() => setPrivacyOpen(true)}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.iconCircle}>
              <ShieldCheck color={colors.patient.primaryDark} size={18} />
            </View>
            <View style={styles.copyCol}>
              <Text variant="cardHeading" style={styles.rowTitle}>
                Privacy Policy
              </Text>
              <Text variant="cardHeading" style={styles.rowSubtitle}>
                Data protection, HIPAA & security terms
              </Text>
            </View>
            <ChevronRight color="#8EA0B4" size={18} />
          </Pressable>
        </Card>

        {/* Option 4: Log Out */}
        <Card
          variant="outlined"
          borderRadius={radius.md}
          backgroundColor={colors.white}
          padding={16}
          style={styles.cardSurface}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log Out"
            onPress={() => setLogoutOpen(true)}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.logoutIconCircle}>
              <LogOut color="#DC2626" size={18} />
            </View>
            <View style={styles.copyCol}>
              <Text variant="cardHeading" style={styles.logoutItemTitle}>
                Log Out
              </Text>
              <Text variant="cardHeading" style={styles.rowSubtitle}>
                Sign out of your Brealth patient account
              </Text>
            </View>
            <ChevronRight color="#DC2626" size={18} />
          </Pressable>
        </Card>
      </FadedScrollView>

      <HelpModal visible={helpOpen} onClose={() => setHelpOpen(false)} />
      <PrivacyModal
        visible={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
      />
      <LogoutModal visible={logoutOpen} onClose={() => setLogoutOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.patient.background },
  content: {
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
    paddingBottom: 60,
  },
  cardSurface: {
    ...surfaces.card,
    overflow: "hidden",
  },
  actionRow: {
    borderRadius: 12,
    overflow: "hidden",
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingItemRow: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconCircle: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#EDF9F7",
  },
  logoutIconCircle: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#FEE2E2",
  },
  copyCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: colors.patient.text,
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    fontWeight: "500",
  },
  logoutItemTitle: {
    color: "#DC2626",
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    fontWeight: "500",
  },
  rowSubtitle: {
    color: colors.patient.textSecondary,
    fontFamily: fontFamilies.regular,
    fontSize: 11,
  },
  themeToggleArea: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  disabledRow: { opacity: 0.55 },
  disabledTitle: { color: "#64748B" },
  pressed: { opacity: 0.72 },
});
