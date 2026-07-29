import { useRouter } from "expo-router";
import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { BrutalButton } from "@/src/components/BrutalButton";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { SyncBadge } from "@/src/components/SyncBadge";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";

export default function HomeScreen() {
  const router = useRouter();
  const { shifts, signIns, selectedShiftId } = useStore();

  const stats = useMemo(() => {
    const today = new Date();
    const dstr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
      today.getDate(),
    ).padStart(2, "0")}`;
    const active = signIns.filter((r) => r.active);
    const todaySignIns = signIns.filter((r) => r.signInDate === dstr);
    return {
      activeCount: active.length,
      todayCount: todaySignIns.length,
      shiftsCount: shifts.length,
    };
  }, [shifts, signIns]);

  const selectedShift = shifts.find((s) => s.id === selectedShiftId);

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScreenHeader title="FinnSol" subtitle="Attendance Command" right={<SyncBadge />} />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Active shift block */}
        <View style={styles.block} testID="home-active-shift">
          <Text style={styles.blockLabel}>ACTIVE SHIFT</Text>
          <Text
            style={styles.blockValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
          >
            {selectedShift ? selectedShift.name : "NO SHIFT SELECTED"}
          </Text>
          <View style={{ height: spacing.md }} />
          <BrutalButton
            testID={selectedShift ? "home-start-scanning-btn" : "home-select-shift-btn"}
            label={selectedShift ? "Start Scanning" : "Select Shift"}
            onPress={() => router.push("/(tabs)/scan")}
            large
          />
        </View>

        {/* Metrics grid */}
        <View style={styles.grid}>
          <MetricCell
            testID="metric-signed-in"
            label="SIGNED IN"
            value={String(stats.activeCount)}
          />
          <MetricCell
            testID="metric-today"
            label="TODAY"
            value={String(stats.todayCount)}
          />
          <MetricCell
            testID="metric-shifts"
            label="SHIFTS"
            value={String(stats.shiftsCount)}
          />
          <MetricCell
            testID="metric-status"
            label="STATUS"
            value={selectedShift ? "READY" : "IDLE"}
            mono={false}
          />
        </View>

        {/* Quick actions */}
        <Text style={styles.section}>QUICK ACTIONS</Text>
        <QuickRow
          testID="quick-signed-in"
          icon="people-outline"
          label="Currently Signed In"
          onPress={() => router.push("/(tabs)/signed-in")}
        />
        <QuickRow
          testID="quick-records"
          icon="document-text-outline"
          label="Sign-In Records"
          onPress={() => router.push("/(tabs)/records")}
        />
        <QuickRow
          testID="quick-shifts"
          icon="layers-outline"
          label="Manage Shifts"
          onPress={() => router.push("/shifts")}
        />
        <QuickRow
          testID="quick-registration"
          icon="card-outline"
          label="ID Registration"
          onPress={() => router.push("/registration")}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function MetricCell({
  label,
  value,
  testID,
  mono = true,
}: {
  label: string;
  value: string;
  testID?: string;
  mono?: boolean;
}) {
  return (
    <View testID={testID} style={styles.cell}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={[styles.cellValue, mono ? styles.mono : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function QuickRow({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <TouchableOpacity testID={testID} style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <Ionicons name={icon} size={20} color={colors.onSurface} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.onSurface} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.lg, paddingBottom: 48 },
  block: {
    borderWidth: 2,
    borderColor: colors.borderStrong,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
  },
  blockLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  blockValue: {
    fontSize: type.xxxl,
    fontWeight: "900",
    letterSpacing: 1,
    color: colors.onSurface,
    textTransform: "uppercase",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderColor: colors.borderStrong,
    marginBottom: spacing.xl,
  },
  cell: {
    width: "50%",
    padding: spacing.lg,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    minHeight: 100,
  },
  cellLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
  },
  cellValue: {
    marginTop: spacing.sm,
    fontSize: type.xxxl,
    fontWeight: "900",
    color: colors.onSurface,
  },
  mono: { fontVariant: ["tabular-nums"] as any },
  section: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderTopWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  rowLabel: {
    flex: 1,
    marginLeft: spacing.md,
    fontSize: type.lg,
    fontWeight: "700",
    color: colors.onSurface,
  },
});
