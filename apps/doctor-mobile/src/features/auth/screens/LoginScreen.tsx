import { loginScreenItems } from "../utils/loginConstants";
import { useLogin } from "../hooks/useLogin";
import { doctor } from "../utils/loginConstants";
import { AppText as Text, Input } from "@startup/mobile-ui";

import { Image, Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { colors, fontFamilies } from "@startup/design-tokens";

import { devPasswordLoginEnabled } from "../../../services/supabase";
import { OnboardingShell } from "../components/OnboardingShell";
import { OnboardingButton } from "../components/OnboardingButton";

export default function LoginScreen() {
  const {
    mode,
    setMode,
    emailOpen,
    emailMode,
    setEmailMode,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    confirmationPending,
    setConfirmationPending,
    busy,
    setError,
    signIn,
    signUp,
    switchEmailMode,
  } = useLogin();
  return (
    <OnboardingShell onBack={() => router.back()} scroll={emailOpen}>
      <View style={styles.body}>
        {devPasswordLoginEnabled ? (
          <View style={styles.switchContainer}>
            {loginScreenItems.map((loginMode) => (
              <Pressable
                key={loginMode}
                accessibilityRole="tab"
                accessibilityState={{
                  selected: mode === loginMode,
                  disabled: busy,
                }}
                accessibilityLabel={
                  loginMode === "dev"
                    ? "Switch to Development mode"
                    : "Switch to Production mode"
                }
                disabled={busy}
                onPress={() => {
                  setMode(loginMode);
                  setError("");
                }}
                style={[
                  styles.modeButton,
                  mode === loginMode && styles.modeButtonActive,
                ]}
              >
                <Text
                  variant="label"
                  style={[
                    styles.modeText,
                    mode === loginMode && styles.modeTextActive,
                  ]}
                >
                  {loginMode === "dev" ? "Dev (Email)" : "Prod (Figma)"}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Text variant="screenTitle" style={styles.heading}>
          Welcome to{" "}
          <Text variant="inherit" style={styles.brand}>
            Clinzo
            <Text variant="body" style={styles.plus}>
              +
            </Text>
          </Text>
        </Text>
        <Text variant="bodySmall" style={styles.tagline}>
          Right Care. Right Time.
        </Text>
        <DoctorEmailLoginForm
          emailOpen={emailOpen}
          confirmationPending={confirmationPending}
          emailMode={emailMode}
          email={email}
          setConfirmationPending={setConfirmationPending}
          setEmailMode={setEmailMode}
          setPassword={setPassword}
          setConfirmPassword={setConfirmPassword}
          setEmail={setEmail}
          busy={busy}
          password={password}
          confirmPassword={confirmPassword}
          signUp={signUp}
          signIn={signIn}
          switchEmailMode={switchEmailMode}
        />
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", paddingTop: 24 },
  switchContainer: {
    flexDirection: "row",
    backgroundColor: "#F0F4F5",
    borderRadius: 22,
    padding: 3,
    borderWidth: 1,
    borderColor: "#E1E7E8",
    marginBottom: 16,
  },
  modeButton: { paddingVertical: 7, paddingHorizontal: 16, borderRadius: 18 },
  modeButtonActive: { backgroundColor: colors.patient.primaryDark },
  modeText: { color: "#64748B" },
  modeTextActive: { color: colors.white },
  heading: { color: colors.black },
  brand: { color: colors.patient.primaryDark },
  plus: { fontSize: 16 },
  tagline: { marginTop: 4, fontStyle: "italic", color: colors.black },
  doctor: { width: 268, height: 194, marginTop: 28 },
  choices: { width: "100%", maxWidth: 296, marginTop: 36, gap: 14 },
  terms: { marginTop: 44, textAlign: "center", color: colors.black },
  link: { color: colors.patient.primaryDark },
  form: {
    width: "100%",
    maxWidth: 330,
    gap: 14,
    marginTop: 32,
    paddingBottom: 24,
  },
  formHeading: { textAlign: "center", marginBottom: 8 },
  input: {
    height: 54,
    borderWidth: 1,
    borderColor: "#CFCFCF",
    borderRadius: 12,
    paddingHorizontal: 16,
    fontFamily: fontFamilies.regular,
    fontSize: 17,
  },
  error: {
    color: colors.danger,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  info: { color: colors.patient.textSecondary, textAlign: "center" },
  switchText: {
    color: colors.patient.primaryDark,
    textAlign: "center",
    padding: 8,
  },
});

function DoctorEmailLoginForm({
  emailOpen,
  confirmationPending,
  emailMode,
  email,
  setConfirmationPending,
  setEmailMode,
  setPassword,
  setConfirmPassword,
  setEmail,
  busy,
  password,
  confirmPassword,
  signUp,
  signIn,
  switchEmailMode,
}: {
  emailOpen: boolean;
  confirmationPending: boolean;
  emailMode: "signin" | "signup";
  email: string;
  setConfirmationPending: import("react").Dispatch<
    import("react").SetStateAction<boolean>
  >;
  setEmailMode: import("react").Dispatch<
    import("react").SetStateAction<"signin" | "signup">
  >;
  setPassword: import("react").Dispatch<import("react").SetStateAction<string>>;
  setConfirmPassword: import("react").Dispatch<
    import("react").SetStateAction<string>
  >;
  setEmail: import("react").Dispatch<import("react").SetStateAction<string>>;
  busy: boolean;
  password: string;
  confirmPassword: string;
  signUp: () => Promise<void>;
  signIn: () => Promise<void>;
  switchEmailMode: () => void;
}) {
  if (!emailOpen)
    return (
      <>
        <Image source={doctor} style={styles.doctor} resizeMode="contain" />
        <View style={styles.choices}>
          <OnboardingButton
            variant="outline"
            label="Continue with Phone"
            onPress={() => router.push("/phone")}
          />
        </View>
        <Text variant="bodySmall" style={styles.terms}>
          By continuing, you agree to our{"\n"}
          <Text variant="inherit" style={styles.link}>
            Terms of Services
          </Text>{" "}
          and{" "}
          <Text variant="inherit" style={styles.link}>
            Privacy Policy
          </Text>
        </Text>
      </>
    );
  if (confirmationPending)
    return (
      <View style={styles.form}>
        <Text variant="screenTitle" style={styles.formHeading}>
          Check your email
        </Text>
        <>
          <Text variant="bodySmall" style={styles.info}>
            Open the confirmation link sent to {email.trim()}, then return and
            sign in to complete your doctor profile.
          </Text>
          <OnboardingButton
            label="Back to sign in"
            onPress={() => {
              setConfirmationPending(false);
              setEmailMode("signin");
              setPassword("");
              setConfirmPassword("");
            }}
          />
        </>
      </View>
    );

  const signingUp = emailMode === "signup";
  const copy = emailFormCopy[emailMode];
  const submit = signingUp ? signUp : signIn;
  const disabled =
    busy || !email || !password || (signingUp && !confirmPassword);

  return (
    <View style={styles.form}>
      <Text variant="screenTitle" style={styles.formHeading}>
        {copy.heading}
      </Text>
      <>
        <Input
          variant="unstyled"
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="your@email.com"
          placeholderTextColor={colors.ui.cardDescription}
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          editable={!busy}
        />
        <Input
          variant="unstyled"
          accessibilityLabel="Password"
          autoComplete={copy.autoComplete}
          secureTextEntry
          placeholder="Password"
          placeholderTextColor={colors.ui.cardDescription}
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          editable={!busy}
        />
        {signingUp ? (
          <Input
            variant="unstyled"
            accessibilityLabel="Confirm password"
            autoComplete="new-password"
            secureTextEntry
            placeholder="Confirm password"
            placeholderTextColor={colors.ui.cardDescription}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            style={styles.input}
            editable={!busy}
          />
        ) : null}
        <OnboardingButton
          loading={busy}
          label={busy ? "Please wait…" : copy.submit}
          disabled={disabled}
          onPress={() => void submit()}
        />
        {devPasswordLoginEnabled ? (
          <Pressable
            accessibilityRole="button"
            onPress={switchEmailMode}
            disabled={busy}
          >
            <Text variant="label" style={styles.switchText}>
              {copy.switchMode}
            </Text>
          </Pressable>
        ) : null}
      </>
    </View>
  );
}

const emailFormCopy = {
  signin: {
    heading: "Sign in with email",
    submit: "Sign in",
    autoComplete: "password",
    switchMode: "New here? Create an account",
  },
  signup: {
    heading: "Create your account",
    submit: "Create account",
    autoComplete: "new-password",
    switchMode: "Already have an account? Sign in",
  },
} as const;
