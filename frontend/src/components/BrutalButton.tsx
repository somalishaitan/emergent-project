import React from "react";
import { Pressable, StyleSheet, Text, ViewStyle, StyleProp } from "react-native";
import * as Haptics from "expo-haptics";

import { colors, spacing, type } from "@/src/theme";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  large?: boolean;
};

export function BrutalButton({
  label,
  onPress,
  variant = "primary",
  disabled,
  testID,
  style,
  large,
}: Props) {
  const bg =
    variant === "primary"
      ? colors.brand
      : variant === "secondary"
      ? colors.surfaceInverse
      : variant === "danger"
      ? colors.error
      : colors.surface;
  const fg =
    variant === "ghost" ? colors.onSurface : variant === "primary" ? colors.onBrand : "#fff";
  const borderColor = colors.borderStrong;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bg,
          borderColor,
          opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
          paddingVertical: large ? spacing.lg : spacing.md,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: fg, fontSize: large ? type.lg : type.base },
        ]}
      >
        {label.toUpperCase()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 2,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  label: {
    fontWeight: "900",
    letterSpacing: 1.5,
  },
});
