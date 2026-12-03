import type { DevPasswordFormProps } from "../types/devPasswordForm";
import { AppText as Text } from "../primitives/AppText";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { fontFamilies } from "@startup/design-tokens";
import { useMobileTheme } from "../theme/MobileThemeProvider";
import { Button } from "../primitives/Button";
import { Input } from "../primitives/Input";

export function DevPasswordForm({
  title,
  onSignIn,
  onSignUp,
  configurationError,
}: DevPasswordFormProps) {
  const theme = useMobileTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [confirmationNeeded, setConfirmationNeeded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup" && onSignUp) {
        if (password.length < 12 || password !== confirmPassword) {
          throw new Error(
            "Use matching passwords with at least 12 characters."
          );
        }
        const signedIn = await onSignUp(email, password);
        if (!signedIn) setConfirmationNeeded(true);
      } else {
        await onSignIn(email, password);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  const signingUp = mode === "signup";
  const description = confirmationNeeded
    ? "Check your email for a confirmation link, then sign in."
    : devPasswordText[mode].description;
  const formError = configurationError ?? error;
  const canSubmit = email.trim() && password && (!signingUp || confirmPassword);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Text
        variant="cardHeading"
        accessibilityRole="header"
        style={[styles.title, { color: theme.text }]}
      >
        {title}
      </Text>
      <Text variant="body" style={[styles.description, { color: theme.text }]}>
        {description}
      </Text>
      {confirmationNeeded ? (
        <Button
          label="Back to sign in"
          onPress={() => {
            setConfirmationNeeded(false);
            setMode("signin");
            setPassword("");
            setConfirmPassword("");
          }}
        />
      ) : (
        <>
          <Input
            label="Test account email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
            editable={!busy}
          />
          <Input
            label="Password"
            secureTextEntry
            autoComplete={devPasswordText[mode].autoComplete}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
          />
          {signingUp ? (
            <Input
              label="Confirm password"
              secureTextEntry
              autoComplete="new-password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              editable={!busy}
            />
          ) : null}
          {formError ? (
            <Text variant="body" accessibilityRole="alert" style={styles.error}>
              {formError}
            </Text>
          ) : null}
          <Button
            loading={busy}
            label={devPasswordText[mode].submit}
            disabled={busy || !canSubmit || !!configurationError}
            onPress={() => void submit()}
          />
          {onSignUp ? (
            <Button
              variant="ghost"
              label={devPasswordText[mode].switchMode}
              disabled={busy}
              onPress={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError(null);
              }}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

const devPasswordText = {
  signin: {
    description:
      "Development test login. Use a fixture account from the disposable Supabase project.",
    autoComplete: "password",
    submit: "Sign in to test account",
    switchMode: "Create a test account",
  },
  signup: {
    description:
      "Create a development account on the disposable Supabase project.",
    autoComplete: "new-password",
    submit: "Create account",
    switchMode: "Already have an account? Sign in",
  },
} as const;

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", gap: 20, padding: 24 },
  title: { fontFamily: fontFamilies.bold, fontSize: 28 },
  description: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  error: { color: "#B42318", fontFamily: fontFamilies.regular, fontSize: 14 },
});
