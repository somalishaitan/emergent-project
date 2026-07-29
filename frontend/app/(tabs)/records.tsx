import { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as XLSX from "xlsx";

import { BrutalButton } from "@/src/components/BrutalButton";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { SyncBadge } from "@/src/components/SyncBadge";
import { Toast } from "@/src/components/Toast";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";
import type { SignIn } from "@/src/types";

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function displayDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export default function RecordsScreen() {
  const { signIns, shifts } = useStore();
  const [date, setDate] = useState<Date>(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [filterShift, setFilterShift] = useState<string | "all">("all");
  const [toast, setToast] = useState<{
    visible: boolean;
    title: string;
    detail?: string;
    variant: "success" | "error" | "info";
  }>({ visible: false, title: "", variant: "info" });

  const dateStr = toIsoDate(date);

  const records = useMemo(() => {
    return signIns
      .filter((r) => r.signInDate === dateStr)
      .filter((r) => (filterShift === "all" ? true : r.shiftId === filterShift))
      .sort((a, b) => (a.signInTime < b.signInTime ? -1 : 1));
  }, [signIns, dateStr, filterShift]);

  const changeDate = (delta: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() + delta);
    setDate(d);
  };

  const onPick = (_: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS !== "ios") setShowPicker(false);
    if (selected) setDate(selected);
  };

  const setToday = () => setDate(new Date());
  const setYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    setDate(d);
  };

  const doExport = async () => {
    try {
      const list = records;
      const filenameShiftPart =
        filterShift === "all"
          ? "AllShifts"
          : (shifts.find((s) => s.id === filterShift)?.name ?? "Shift").replace(
              /\s+/g,
              "_",
            );
      const filename = `FinnSol_${filenameShiftPart}_${dateStr}.xlsx`;
      const rows = list.map((r) => ({
        Name: r.name,
        "Personal Number": r.personalNumber ?? "",
        Barcode: r.barcode,
        Date: displayDate(r.signInDate),
        "Sign-In Time": r.signInTime,
        Shift: r.shiftName,
      }));
      const sheet = XLSX.utils.json_to_sheet(rows, {
        header: ["Name", "Personal Number", "Barcode", "Date", "Sign-In Time", "Shift"],
      });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, sheet, "Sign-Ins");
      const b64 = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
      const uri = (FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "") + filename;
      await FileSystem.writeAsStringAsync(uri, b64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          dialogTitle: "Share FinnSol export",
          UTI: "com.microsoft.excel.xlsx",
        });
      } else {
        setToast({
          visible: true,
          title: "EXPORT SAVED",
          detail: uri,
          variant: "info",
        });
      }
    } catch (err) {
      console.warn("[export] failed", err);
      setToast({
        visible: true,
        title: "EXPORT FAILED",
        detail: String(err),
        variant: "error",
      });
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScreenHeader
        title="Sign-In Records"
        subtitle={`${records.length} RECORDS`}
        right={<SyncBadge />}
      />

      <View style={styles.dateBar}>
        <TouchableOpacity
          testID="date-prev"
          onPress={() => changeDate(-1)}
          style={styles.dateBtn}
        >
          <Ionicons name="chevron-back" size={20} color={colors.onSurface} />
        </TouchableOpacity>
        <TouchableOpacity
          testID="date-picker-open"
          style={styles.dateCenter}
          onPress={() => setShowPicker(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.dateLabel}>DATE</Text>
          <Text style={styles.dateValue}>{displayDate(dateStr)}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="date-next"
          onPress={() => changeDate(1)}
          style={styles.dateBtn}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.onSurface} />
        </TouchableOpacity>
      </View>

      <View style={styles.quickRow}>
        <TouchableOpacity onPress={setYesterday} style={styles.quickBtn} testID="quick-yesterday">
          <Text style={styles.quickTxt}>YESTERDAY</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={setToday} style={styles.quickBtn} testID="quick-today">
          <Text style={styles.quickTxt}>TODAY</Text>
        </TouchableOpacity>
      </View>

      {showPicker ? (
        <DateTimePicker
          testID="date-picker"
          value={date}
          mode="date"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={onPick}
        />
      ) : null}

      <View style={styles.chipRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRowContent}
        >
          <FilterChip
            label="ALL SHIFTS"
            active={filterShift === "all"}
            onPress={() => setFilterShift("all")}
            testID="rec-chip-all"
          />
          {shifts.map((s) => (
            <FilterChip
              key={s.id}
              label={s.name.toUpperCase()}
              active={filterShift === s.id}
              onPress={() => setFilterShift(s.id)}
              testID={`rec-chip-${s.id}`}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={records}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        renderItem={({ item }) => <RecordRow item={item} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="calendar-outline" size={48} color={colors.muted} />
            <Text style={styles.emptyTxt}>NO RECORDS FOR {displayDate(dateStr)}</Text>
          </View>
        }
      />

      <View style={styles.exportBar}>
        <BrutalButton
          testID="export-excel-btn"
          label="Export & Share Excel"
          onPress={doExport}
          large
          disabled={records.length === 0}
        />
      </View>

      <Toast
        visible={toast.visible}
        title={toast.title}
        detail={toast.detail}
        variant={toast.variant}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
      />
    </SafeAreaView>
  );
}

function RecordRow({ item }: { item: SignIn }) {
  return (
    <View style={styles.row} testID={`record-row-${item.id}`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.meta}>
          {item.personalNumber ? item.personalNumber + " · " : ""}
          {item.shiftName}
        </Text>
      </View>
      <Text style={styles.time}>{item.signInTime}</Text>
    </View>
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
  dateBar: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  dateBtn: {
    width: 56,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: 2,
    borderColor: colors.borderStrong,
  },
  dateCenter: { flex: 1, alignItems: "center", paddingVertical: spacing.md },
  dateLabel: {
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
  },
  dateValue: {
    marginTop: 2,
    fontSize: type.xxl,
    fontWeight: "900",
    letterSpacing: 2,
    color: colors.onSurface,
    fontVariant: ["tabular-nums"] as any,
  },
  quickRow: {
    flexDirection: "row",
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
  },
  quickBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRightWidth: 2,
    borderColor: colors.borderStrong,
  },
  quickTxt: { fontSize: 12, letterSpacing: 2, fontWeight: "800", color: colors.onSurface },
  chipRow: {
    height: 56,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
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
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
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
  meta: { fontSize: type.sm, color: colors.muted, marginTop: 4 },
  time: {
    fontSize: type.lg,
    fontWeight: "800",
    color: colors.brand,
    fontVariant: ["tabular-nums"] as any,
  },
  empty: { padding: spacing.xxxl, alignItems: "center", gap: spacing.md },
  emptyTxt: { color: colors.muted, letterSpacing: 2, fontWeight: "800" },
  exportBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    borderTopWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
});
