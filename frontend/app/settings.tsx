import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrutalButton } from "@/src/components/BrutalButton";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { SyncBadge } from "@/src/components/SyncBadge";
import { useAuth } from "@/src/store/auth";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";

export default function SettingsScreen() {
  const router = useRouter();
  const { lock } = useAuth();
  const { syncNow, lastSyncedAt, syncStatus, persons, shifts, signIns } = useStore();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
      <ScreenHeader title="Settings" onBack={() => router.back()} right={<SyncBadge />} />
      <View style={styles.content}>
        <Section label="WORKSPACE">
          <Row label="STATUS" value={syncStatus.toUpperCase()} />
          <Row label="LAST SYNC" value={lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : "—"} />
          <Row label="PEOPLE" value={String(persons.length)} />
          <Row label="SHIFTS" value={String(shifts.length)} />
          <Row label="SIGN-IN RECORDS" value={String(signIns.length)} />
        </Section>
        <View style={{ height: spacing.lg }} />
        <BrutalButton testID="settings-sync-btn" label="Sync Now" onPress={() => syncNow()} large />
        <View style={{ height: spacing.sm }} />
        <BrutalButton
          testID="settings-lock-btn"
          label="Lock Application"
          variant="danger"
          onPress={async () => {
            await lock();
            router.replace("/");
          }}
        />
        <View style={{ height: spacing.xl }} />
        <Text style={styles.privacy}>
          Data is stored locally on this device and mirrored to the shared FinnSol workspace over
          a secure connection. Personal numbers are optional and never displayed in the scanner.
        </Text>
      </View>
    </SafeAreaView>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{label}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.lg },
  section: { marginBottom: spacing.lg },
  sectionLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
    marginBottom: spacing.sm,
  },
  card: { borderWidth: 2, borderColor: colors.borderStrong },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: spacing.md,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  rowLabel: { color: colors.muted, letterSpacing: 1, fontSize: type.sm, fontWeight: "700" },
  rowValue: { color: colors.onSurface, fontWeight: "900", letterSpacing: 1 },
  privacy: { color: colors.muted, fontSize: type.sm, lineHeight: 20 },
});
