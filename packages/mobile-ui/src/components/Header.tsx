import { AppText as Text } from "../primitives/AppText";
import { ChevronLeft } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, typography } from "@startup/design-tokens";
import { appBackgrounds, type HeaderApp } from "../utils/headerBackground";
import { useReadableTypography } from "../theme/MobileTypographyProvider";
import type { HeaderProps } from "../types/header";

export type { HeaderProps } from "../types/header";

export type { HeaderApp } from "../utils/headerBackground";

export function Header({
  title,
  centered = false,
  centerContent,
  rightAction,
  onBackPress,
  onBack,
  app = "patient",
  backgroundColor,
  foregroundColor = colors.white,
  titleStyle,
  style,
  backAccessibilityLabel = "Go back",
  safeAreaEdges = ["top"],
  ...props
}: HeaderProps) {
  const readable = useReadableTypography();
  const appBackground = appBackgrounds[app];
  const resolvedBackgroundColor =
    backgroundColor ??
    (appBackground.type === "solid"
      ? appBackground.color
      : appBackground.colors[0]);
  const handleBack = onBackPress ?? onBack;

  return (
    <View
      accessibilityRole="header"
      {...props}
      style={[{ backgroundColor: resolvedBackgroundColor }, style]}
    >
      {!backgroundColor && appBackground.type === "gradient" ? (
        <LinearGradient
          pointerEvents="none"
          colors={appBackground.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      <SafeAreaView edges={safeAreaEdges}>
        <View style={[styles.container, readable && { minHeight: 88 }]}>
          {handleBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backAccessibilityLabel}
              hitSlop={12}
              onPress={handleBack}
              style={({ pressed }) => [
                styles.backButton,
                pressed && styles.backButtonPressed,
              ]}
            >
              <ChevronLeft
                color={foregroundColor}
                size={30}
                strokeWidth={2.5}
              />
            </Pressable>
          ) : null}

          <HeaderTitle
            centerContent={centerContent}
            centered={centered}
            title={title}
            readable={readable}
            foregroundColor={foregroundColor}
            titleStyle={titleStyle}
          />

          {rightAction ? (
            <View style={styles.rightAction}>{rightAction}</View>
          ) : centerContent || (centered && handleBack) ? (
            <View style={styles.backButtonPlaceholder} />
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 76,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    transform: [{ translateY: -3 }],
  },
  backButton: {
    width: 32,
    height: 44,
    marginRight: 16,
    marginTop: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  backButtonPlaceholder: {
    width: 32,
    marginLeft: 16,
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  titleContainer: {
    flex: 1,
    justifyContent: "center",
  },
  titleContainerCentered: {
    alignItems: "center",
  },
  centeredText: {
    textAlign: "center",
  },
  rightAction: {
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 16,
  },
  title: {
    ...typography.headerText,
  },
});

function HeaderTitle({
  centerContent,
  centered,
  title,
  readable,
  foregroundColor,
  titleStyle,
}: {
  centerContent: import("react").ReactNode;
  centered: boolean;
  title: string | undefined;
  readable: boolean;
  foregroundColor: string;
  titleStyle: import("react-native").TextStyle | undefined;
}) {
  return centerContent ? (
    <View style={styles.centerContent}>{centerContent}</View>
  ) : (
    <View
      style={[styles.titleContainer, centered && styles.titleContainerCentered]}
    >
      {title ? (
        <Text
          variant="screenTitle"
          numberOfLines={readable ? 2 : 1}
          style={[
            styles.title,
            centered && styles.centeredText,
            { color: foregroundColor },
            titleStyle,
          ]}
        >
          {title}
        </Text>
      ) : null}
    </View>
  );
}
