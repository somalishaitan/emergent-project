import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, spacing } from "@/src/theme";
import { useStore } from "@/src/store/store";

const LABEL: Record<string, string> = {
  synced: "SYNCED",
  syncing: "SYNCING…",
  offline: "OFFLINE",
  idle: "IDLE",
};

const DOT: Record<string, string> = {
  synced: colors.success,
  syncing: colors.warning,
  offline: colors.muted,
  idle: colors.muted,
};

export function SyncBadge() {
  const { syncStatus } = useStore();
  const label = LABEL[syncStatus] ?? syncStatus;
  const dot = DOT[syncStatus] ?? colors.muted;
  return (
    <View testID="sync-badge" style={styles.wrap}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  dot: {
    width: 8,
    height: 8,
    marginRight: 6,
  },
  text: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "800",
    color: colors.onSurface,
  },
});
