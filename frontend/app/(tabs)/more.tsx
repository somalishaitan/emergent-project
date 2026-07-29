import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { ScreenHeader } from "@/src/components/ScreenHeader";
import { SyncBadge } from "@/src/components/SyncBadge";
import { colors, spacing, type } from "@/src/theme";

type Item = { icon: keyof typeof Ionicons.glyphMap; label: string; route: string; testID: string };

const ITEMS: Item[] = [
  { icon: "layers-outline", label: "Manage Shifts", route: "/shifts", testID: "more-shifts" },
  {
    icon: "card-outline",
    label: "ID Registration",
    route: "/registration",
    testID: "more-registration",
  },
  { icon: "settings-outline", label: "Settings", route: "/settings", testID: "more-settings" },
];

export default function MoreScreen() {
  const router = useRouter();
  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScreenHeader title="More" right={<SyncBadge />} />
      <ScrollView>
        {ITEMS.map((it) => (
          <TouchableOpacity
            key={it.route}
            testID={it.testID}
            style={styles.row}
            onPress={() => router.push(it.route as any)}
            activeOpacity={0.7}
          >
            <Ionicons name={it.icon} size={22} color={colors.onSurface} />
            <Text style={styles.label}>{it.label}</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.onSurface} />
          </TouchableOpacity>
        ))}
        <View style={styles.footerBlock}>
          <Text style={styles.footerTitle}>FINNSOL</Text>
          <Text style={styles.footerText}>
            Local-first attendance • Multi-device sync when online.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  label: {
    flex: 1,
    fontSize: type.lg,
    fontWeight: "700",
    color: colors.onSurface,
    letterSpacing: 1,
  },
  footerBlock: {
    padding: spacing.xl,
    borderTopWidth: 2,
    borderColor: colors.borderStrong,
    marginTop: spacing.xl,
    backgroundColor: colors.surfaceSecondary,
  },
  footerTitle: {
    fontSize: type.xl,
    fontWeight: "900",
    letterSpacing: 3,
    color: colors.onSurface,
  },
  footerText: { color: colors.muted, marginTop: spacing.sm },
});
