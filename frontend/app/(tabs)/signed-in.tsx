import { useMemo, useState } from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { ScreenHeader } from "@/src/components/ScreenHeader";
import { SyncBadge } from "@/src/components/SyncBadge";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";

export default function SignedInScreen() {
  const { signIns, shifts, signOut } = useStore();
  const [query, setQuery] = useState("");
  const [filterShift, setFilterShift] = useState<string | "all">("all");

  const active = useMemo(() => signIns.filter((r) => r.active), [signIns]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active
      .filter((r) => (filterShift === "all" ? true : r.shiftId === filterShift))
      .filter((r) => {
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          (r.personalNumber ?? "").toLowerCase().includes(q) ||
          r.barcode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.signedInAt < b.signedInAt ? 1 : -1));
  }, [active, filterShift, query]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    active.forEach((r) => {
      map[r.shiftId] = (map[r.shiftId] ?? 0) + 1;
    });
    return map;
  }, [active]);

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScreenHeader
        title="Currently Signed In"
        subtitle={`${active.length} PEOPLE ON DECK`}
        right={<SyncBadge />}
      />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          testID="signed-in-search"
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, personal number, barcode"
          placeholderTextColor={colors.muted}
          style={styles.search}
          autoCapitalize="none"
        />
        {query.length > 0 ? (
          <TouchableOpacity onPress={() => setQuery("")} testID="signed-in-clear">
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.chipRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRowContent}
        >
          <FilterChip
            label={`ALL · ${active.length}`}
            active={filterShift === "all"}
            onPress={() => setFilterShift("all")}
            testID="chip-all"
          />
          {shifts.map((s) => (
            <FilterChip
              key={s.id}
              label={`${s.name.toUpperCase()} · ${counts[s.id] ?? 0}`}
              active={filterShift === s.id}
              onPress={() => setFilterShift(s.id)}
              testID={`chip-${s.id}`}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        renderItem={({ item }) => (
          <View style={styles.row} testID={`signed-in-row-${item.id}`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaMono}>{item.signInTime}</Text>
                <Text style={styles.metaDot}> · </Text>
                <Text style={styles.meta}>{item.shiftName.toUpperCase()}</Text>
                {item.personalNumber ? (
                  <>
                    <Text style={styles.metaDot}> · </Text>
                    <Text style={styles.meta}>{item.personalNumber}</Text>
                  </>
                ) : null}
              </View>
            </View>
            <TouchableOpacity
              testID={`sign-out-btn-${item.id}`}
              style={styles.signOutBtn}
              onPress={() => signOut(item.id)}
            >
              <Text style={styles.signOutTxt}>SIGN OUT</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={48} color={colors.muted} />
            <Text style={styles.emptyTitle}>NO ONE SIGNED IN</Text>
            <Text style={styles.emptyHint}>Scan an ID card to sign someone in.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function FilterChip({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      activeOpacity={0.7}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  search: {
    flex: 1,
    fontSize: type.base,
    color: colors.onSurface,
    paddingVertical: spacing.sm,
  },
  chipRow: {
    height: 56,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSecondary,
    justifyContent: "center",
  },
  chipRowContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    alignItems: "center",
  },
  chip: {
    height: 36,
    paddingHorizontal: spacing.md,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    justifyContent: "center",
    flexShrink: 0,
  },
  chipActive: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  chipText: {
    fontSize: 12,
    letterSpacing: 1.5,
    fontWeight: "800",
    color: colors.onSurface,
  },
  chipTextActive: { color: colors.onBrand },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  name: { fontSize: type.lg, fontWeight: "800", color: colors.onSurface },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    flexWrap: "wrap",
  },
  meta: { fontSize: type.sm, color: colors.muted, letterSpacing: 1 },
  metaMono: {
    fontSize: type.sm,
    fontVariant: ["tabular-nums"] as any,
    color: colors.brand,
    fontWeight: "800",
  },
  metaDot: { fontSize: type.sm, color: colors.muted },
  signOutBtn: {
    borderWidth: 2,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  signOutTxt: {
    fontSize: 12,
    letterSpacing: 1.5,
    fontWeight: "900",
    color: colors.onSurface,
  },
  empty: {
    padding: spacing.xxxl,
    alignItems: "center",
    gap: spacing.md,
  },
  emptyTitle: {
    fontSize: type.lg,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.muted,
  },
  emptyHint: {
    fontSize: type.base,
    color: colors.muted,
    textAlign: "center",
  },
});
