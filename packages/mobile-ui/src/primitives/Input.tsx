import { AppText as Text, AppTextInput } from "./AppText";
import { useMobileTheme } from "../theme/MobileThemeProvider";
import { useReadableTypography } from "../theme/MobileTypographyProvider";
import { StyleSheet, View } from "react-native";
import { colors, fontFamilies } from "@startup/design-tokens";
import type { InputProps } from "../types/input";

export type { InputProps } from "../types/input";

export function Input({
  ref,
  variant = "outlined",
  label,
  prefix,
  error,
  invalid = false,
  disabled = false,
  editable = true,
  containerStyle,
  labelStyle,
  errorStyle,
  style,
  placeholderTextColor,
  accessibilityState,
  accessibilityLabel = label,
  ...props
}: InputProps) {
  const theme = useMobileTheme();
  const readable = useReadableTypography();
  const outlined = variant === "outlined";
  const outlinedStyle = outlined && [
    styles.input,
    {
      backgroundColor: theme.surface,
      color: theme.text,
      borderColor: theme.border,
    },
  ];
  const input = (
    <AppTextInput
      {...props}
      ref={ref}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      editable={!disabled && editable}
      placeholderTextColor={
        placeholderTextColor ?? (outlined ? theme.placeholder : undefined)
      }
      style={[
        outlinedStyle,
        disabled ? styles.inputDisabled : undefined,
        style,
        readable && outlined && { minHeight: 52 },
        prefix ? styles.prefixedInput : undefined,
        error || invalid ? styles.inputError : undefined,
      ]}
    />
  );
  // A chat composer, search row or hidden OTP field must remain in its parent's
  // layout; labels and form containers are added only when actually requested.
  const control = prefix ? (
    <View style={styles.prefixContainer}>
      {input}
      <View pointerEvents="none" style={styles.prefixArea}>
        <Text variant="body" style={[styles.prefixText, { color: theme.text }]}>
          {prefix}
        </Text>
        <View
          style={[styles.prefixDivider, { backgroundColor: theme.border }]}
        />
      </View>
    </View>
  ) : (
    input
  );
  if (!outlined && !label && !error) return control;
  return (
    <View style={[styles.container, containerStyle]}>
      <InputLabel label={label} style={labelStyle} color={theme.text} />
      {control}
      <InputError error={error} style={errorStyle} />
    </View>
  );
}

function InputLabel({
  label,
  style,
  color,
}: {
  label: InputProps["label"];
  style: InputProps["labelStyle"];
  color: string;
}) {
  if (!label) return null;
  return (
    <Text variant="label" style={[styles.label, { color }, style]}>
      {label}
    </Text>
  );
}

function InputError({
  error,
  style,
}: {
  error: InputProps["error"];
  style: InputProps["errorStyle"];
}) {
  if (!error) return null;
  return (
    <Text variant="caption" style={[styles.error, style]}>
      {error}
    </Text>
  );
}

const styles = StyleSheet.create({
  prefixContainer: { position: "relative" },
  prefixedInput: { paddingLeft: 70 },
  prefixArea: {
    position: "absolute",
    left: 16,
    top: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  prefixText: { fontFamily: fontFamilies.medium, fontSize: 15 },
  prefixDivider: { width: 1, height: 22 },
  label: {
    marginBottom: 4,
    color: colors.textPrimary,
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  container: {
    width: "100%",
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: 10,
    backgroundColor: colors.white,
    color: colors.textPrimary,
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  inputError: {
    borderColor: colors.danger,
  },
  inputDisabled: {
    backgroundColor: colors.disabledBackground,
    color: colors.disabledText,
  },
  error: {
    marginTop: 6,
    color: colors.danger,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
  },
});
