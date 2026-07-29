import React, { useEffect } from "react";
import { StyleSheet, Text } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { colors, spacing, type } from "@/src/theme";

type Props = {
  visible: boolean;
  title: string;
  detail?: string;
  variant?: "success" | "error" | "info";
  onDismiss: () => void;
};

const BG: Record<string, string> = {
  success: colors.success,
  error: colors.error,
  info: colors.surfaceInverse,
};

export function Toast({ visible, title, detail, variant = "info", onDismiss }: Props) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-30);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 160 });
      translateY.value = withTiming(0, {
        duration: 200,
        easing: Easing.out(Easing.cubic),
      });
      opacity.value = withDelay(
        1400,
        withTiming(0, { duration: 200 }, (finished) => {
          if (finished) runOnJS(onDismiss)();
        }),
      );
      translateY.value = withDelay(1400, withTiming(-30, { duration: 200 }));
    }
  }, [visible, opacity, translateY, onDismiss]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!visible) return null;
  return (
    <Animated.View
      testID="toast"
      pointerEvents="none"
      style={[styles.wrap, { backgroundColor: BG[variant] }, animated]}
    >
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 8,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 9999,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 2,
    borderColor: colors.borderStrong,
  },
  title: {
    color: "#fff",
    fontSize: type.lg,
    fontWeight: "900",
    letterSpacing: 1,
  },
  detail: {
    color: "#fff",
    fontSize: type.base,
    marginTop: 4,
    opacity: 0.9,
  },
});
