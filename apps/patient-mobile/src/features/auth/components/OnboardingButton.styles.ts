import { StyleSheet } from "react-native";
import { colors, fontFamilies } from "@startup/design-tokens";

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    backgroundColor: colors.patient.primaryDark,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 18,
  },
  outline: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: "#D2D2D2",
  },
  buttonText: {
    color: colors.white,
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
    lineHeight: 22,
  },
  outlineText: { color: colors.patient.primaryDark },
});

// Styling overrides preserve the established onboarding design using the shared Button.
export const onboardingButtonStyles = {
  button: styles.button,
  label: styles.buttonText,
  outline: styles.outline,
  outlineLabel: [styles.buttonText, styles.outlineText],
};
