import { OPTION_HEIGHT } from "../utils/dropdownConstants";
import { calculateMenuPosition } from "../utils/dropdownPosition";
import type { TriggerPosition } from "../types/dropdown";
import { AppText as Text } from "./AppText";
import { useMobileTheme } from "../theme/MobileThemeProvider";
import { useReadableTypography } from "../theme/MobileTypographyProvider";
import { memo, useCallback, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Check, ChevronDown } from "lucide-react-native";
import { colors, fontFamilies } from "@startup/design-tokens";
import { ModalSurface } from "./ModalSurface";
import type { DropdownOption, DropdownProps } from "../types/dropdown";

export type { DropdownOption, DropdownProps } from "../types/dropdown";

const DropdownOptionRow = memo(function DropdownOptionRow({
  option,
  isSelected,
  softColor,
  textColor,
  primaryTextColor,
  primaryColor,
  onSelect,
}: {
  option: DropdownOption;
  isSelected: boolean;
  softColor: string;
  textColor: string;
  primaryTextColor: string;
  primaryColor: string;
  onSelect: (option: DropdownOption) => void;
}) {
  const handlePress = () => onSelect(option);
  return (
    <Pressable
      accessibilityLabel={option.label}
      accessibilityRole="radio"
      accessibilityState={{
        selected: isSelected,
        disabled: option.disabled === true,
      }}
      disabled={option.disabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.option,
        isSelected && { backgroundColor: softColor },
        pressed && !option.disabled && styles.optionPressed,
        option.disabled && styles.optionDisabled,
      ]}
    >
      <Text
        variant="body"
        numberOfLines={1}
        style={[
          styles.optionLabel,
          { color: textColor },
          isSelected && [
            styles.optionLabelSelected,
            { color: primaryTextColor },
          ],
          option.disabled && styles.disabledText,
        ]}
      >
        {option.label}
      </Text>
      {isSelected ? (
        <Check color={primaryColor} size={16} strokeWidth={2.4} />
      ) : null}
    </Pressable>
  );
});

export function Dropdown({
  options,
  value,
  onValueChange,
  label,
  placeholder = "Select an option",
  triggerLabel,
  prefix,
  theme,
  disabled = false,
  error,
  maxVisibleOptions = 5,
  containerStyle,
  triggerStyle,
  valueStyle,
  compact = false,
  accessibilityLabel,
  leftIcon,
  rightIcon,
  chevronSize = 14,
  chevronColor,
  menuWidth,
  menuStyle,
  backdropColor,
  selectedOptionBackgroundColor,
}: DropdownProps) {
  const triggerRef = useRef<View>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [triggerPosition, setTriggerPosition] = useState<TriggerPosition>();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const themeColors = useMobileTheme(theme);
  const readable = useReadableTypography();
  const selectedOption = options.find((option) => option.value === value);
  const menuHeight =
    Math.min(options.length, maxVisibleOptions) * OPTION_HEIGHT + 12;

  const openMenu = () => {
    if (disabled) return;

    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setTriggerPosition({ x, y, width, height });
      setIsOpen(true);
    });
  };

  const closeMenu = () => setIsOpen(false);

  const selectOption = useCallback(
    (option: DropdownOption) => {
      if (option.disabled) return;
      onValueChange(option.value);
      closeMenu();
    },
    [onValueChange]
  );

  const { menuTop, menuLeft, targetWidth } = calculateMenuPosition({
    triggerPosition,
    menuHeight,
    menuWidth,
    windowWidth,
    windowHeight,
  });

  const renderOption = useCallback(
    ({ item }: { item: DropdownOption }) => (
      <DropdownOptionRow
        option={item}
        isSelected={item.value === value}
        softColor={selectedOptionBackgroundColor ?? themeColors.soft}
        textColor={themeColors.text}
        primaryTextColor={themeColors.primaryText}
        primaryColor={themeColors.primary}
        onSelect={selectOption}
      />
    ),
    [
      value,
      themeColors.soft,
      selectedOptionBackgroundColor,
      themeColors.text,
      themeColors.primaryText,
      themeColors.primary,
      selectOption,
    ]
  );

  const displayValue =
    triggerLabel ?? `${prefix ?? ""}${selectedOption?.label ?? placeholder}`;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <Text variant="label" style={styles.label}>
          {label}
        </Text>
      ) : null}

      <Pressable
        ref={triggerRef}
        accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
        accessibilityRole="button"
        accessibilityState={{ disabled, expanded: isOpen }}
        disabled={disabled}
        hitSlop={compact ? 6 : undefined}
        onPress={openMenu}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: themeColors.surface,
            borderColor: themeColors.border,
          },
          isOpen ? { borderColor: themeColors.primary } : undefined,
          error ? styles.triggerError : undefined,
          disabled ? styles.triggerDisabled : undefined,
          pressed && !disabled ? styles.triggerPressed : undefined,
          triggerStyle,
          readable && !compact && { minHeight: 52 },
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <Text
          variant={compact ? "label" : "body"}
          numberOfLines={1}
          style={[
            styles.value,
            { color: themeColors.text },
            !selectedOption && !triggerLabel ? styles.placeholder : undefined,
            disabled ? styles.disabledText : undefined,
            valueStyle,
          ]}
        >
          {displayValue}
        </Text>
        {rightIcon ?? (
          <DropdownChevron
            disabled={disabled}
            isOpen={isOpen}
            color={chevronColor}
            size={chevronSize}
            activeColor={themeColors.primary}
          />
        )}
      </Pressable>

      {error ? (
        <Text variant="label" style={styles.error}>
          {error}
        </Text>
      ) : null}

      <DropdownMenu
        closeMenu={closeMenu}
        isOpen={isOpen}
        triggerPosition={triggerPosition}
        backdropColor={backdropColor}
        themeColors={themeColors}
        menuTop={menuTop}
        menuLeft={menuLeft}
        targetWidth={targetWidth}
        menuHeight={menuHeight}
        menuStyle={menuStyle}
        options={options}
        renderOption={renderOption}
      />
    </View>
  );
}

function DropdownChevron({
  disabled,
  isOpen,
  color,
  size,
  activeColor,
}: {
  disabled: boolean;
  isOpen: boolean;
  color: DropdownProps["chevronColor"];
  size: number;
  activeColor: string;
}) {
  const defaultColor = isOpen ? activeColor : colors.textSecondary;
  return (
    <ChevronDown
      color={color ?? (disabled ? colors.disabledText : defaultColor)}
      size={size}
      strokeWidth={2.2}
      style={isOpen ? styles.chevronOpen : undefined}
    />
  );
}

const styles = StyleSheet.create({
  container: {},
  label: {
    marginBottom: 4,
    color: colors.textPrimary,
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 14,
  },
  trigger: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: 12,
    backgroundColor: colors.white,
  },
  leftIcon: {
    alignItems: "center",
    justifyContent: "center",
  },
  triggerError: {
    borderColor: colors.danger,
  },
  triggerDisabled: {
    backgroundColor: colors.disabledBackground,
  },
  triggerPressed: {
    opacity: 0.82,
  },
  value: {
    minWidth: 0,
    flexShrink: 1,
    color: colors.textPrimary,
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  placeholder: {
    color: colors.textSecondary,
  },
  disabledText: {
    color: colors.disabledText,
  },
  chevronOpen: {
    transform: [{ rotate: "180deg" }],
  },
  error: {
    marginTop: 6,
    color: colors.danger,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  modal: {
    flex: 1,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.ui.overlay,
  },
  menu: {
    position: "absolute",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.ui.menuBorder,
    borderRadius: 14,
    backgroundColor: colors.white,
    boxShadow: "0px 6px 16px rgba(5, 91, 86, 0.12)",
  },
  menuContent: {
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 2,
  },
  option: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  optionPressed: {
    opacity: 0.7,
    backgroundColor: colors.ui.pressedOverlay,
  },
  optionDisabled: {
    opacity: 0.45,
  },
  optionLabel: {
    minWidth: 0,
    flex: 1,
    color: colors.textPrimary,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  optionLabelSelected: {
    fontFamily: fontFamilies.semibold,
    fontWeight: "600",
  },
});

function DropdownMenu({
  closeMenu,
  isOpen,
  triggerPosition,
  backdropColor,
  themeColors,
  menuTop,
  menuLeft,
  targetWidth,
  menuHeight,
  menuStyle,
  options,
  renderOption,
}: {
  closeMenu: () => void;
  isOpen: boolean;
  triggerPosition: TriggerPosition | undefined;
  backdropColor: string | undefined;
  themeColors: ReturnType<typeof useMobileTheme>;
  menuTop: number;
  menuLeft: number;
  targetWidth: number;
  menuHeight: number;
  menuStyle: import("react-native").StyleProp<import("react-native").ViewStyle>;
  options: readonly DropdownOption[];
  renderOption: ({
    item,
  }: {
    item: DropdownOption;
  }) => import("react").JSX.Element;
}) {
  return (
    <ModalSurface
      layout="custom"
      animationType="fade"
      onClose={closeMenu}
      statusBarTranslucent
      transparent
      visible={isOpen && Boolean(triggerPosition)}
    >
      <View style={styles.modal}>
        <Pressable
          accessibilityLabel="Close options"
          onPress={closeMenu}
          style={[
            styles.backdrop,
            backdropColor ? { backgroundColor: backdropColor } : undefined,
          ]}
        />

        {triggerPosition ? (
          <View
            style={[
              styles.menu,
              { backgroundColor: themeColors.surface },
              {
                top: menuTop,
                left: menuLeft,
                width: targetWidth,
                maxHeight: menuHeight,
              },
              menuStyle,
            ]}
          >
            <FlatList
              data={options as DropdownOption[]}
              keyExtractor={(item) => item.value}
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.menuContent}
              renderItem={renderOption}
            />
          </View>
        ) : null}
      </View>
    </ModalSurface>
  );
}
