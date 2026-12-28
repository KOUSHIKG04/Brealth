import { Image, StyleSheet, View } from "react-native";
import { AppText as Text } from "@startup/mobile-ui";
import { router } from "expo-router";
import { colors } from "@startup/design-tokens";
import { OnboardingShell } from "../components/OnboardingShell";
import { OnboardingButton } from "../components/OnboardingButton";
import { brealthLockup } from "../utils/onboardingConstants";

export default function WelcomeScreen() {
  return (
    <OnboardingShell>
      <View style={styles.body}>
        <View style={styles.brand}>
          <Image
            source={brealthLockup}
            style={styles.lockup}
            resizeMode="contain"
            accessibilityRole="image"
            accessibilityLabel="Brealth"
          />
          <Text variant="body" style={styles.tagline}>
            Right Care. Right Time.
          </Text>
        </View>
        <View style={styles.action}>
          <OnboardingButton
            label="GET STARTED"
            onPress={() => router.push("/login")}
          />
          <Text variant="bodySmall" style={styles.trust}>
            Care for patients with Brealth
          </Text>
        </View>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", paddingTop: 195 },
  brand: { alignItems: "center" },
  lockup: { width: 236, height: 68 },
  tagline: { color: colors.black, fontStyle: "italic", marginTop: 10 },
  action: { width: "100%", maxWidth: 296, marginTop: 108 },
  trust: { color: "#6B7280", textAlign: "center", marginTop: 16 },
});
