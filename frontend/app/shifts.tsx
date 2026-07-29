import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { BrutalButton } from "@/src/components/BrutalButton";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";
import type { Shift } from "@/src/types";

export default function ShiftsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ add?: string }>();
  const { shifts, addShift, updateShift, deleteShift, setSelectedShiftId, selectedShiftId } =
    useStore();
  const [editor, setEditor] = useState<{
    open: boolean;
    shift?: Shift;
    name: string;
    description: string;
    date: string;
    startTime: string;
  }>({ open: false, name: "", description: "", date: "", startTime: "" });

  useEffect(() => {
    if (params.add === "1") openCreate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.add]);

  const openCreate = useCallback(() => {
    setEditor({ open: true, name: "", description: "", date: "", startTime: "" });
  }, []);

  const openEdit = (s: Shift) => {
    setEditor({
      open: true,
      shift: s,
      name: s.name,
      description: s.description ?? "",
      date: s.date ?? "",
      startTime: s.startTime ?? "",
    });
  };

  const save = async () => {
    const name = editor.name.trim();
    if (!name) return;
    if (editor.shift) {
      await updateShift(editor.shift.id, {
        name,
        description: editor.description.trim() || null,
        date: editor.date.trim() || null,
        startTime: editor.startTime.trim() || null,
      });
    } else {
      await addShift({
        name,
        description: editor.description.trim() || null,
        date: editor.date.trim() || null,
        startTime: editor.startTime.trim() || null,
      });
    }
    setEditor({ open: false, name: "", description: "", date: "", startTime: "" });
  };

  const remove = async (id: string) => {
    await deleteShift(id);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
      <ScreenHeader title="Shifts" subtitle={`${shifts.length} SHIFTS`} onBack={() => router.back()} />

      <FlatList
        data={shifts}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        renderItem={({ item }) => (
          <View style={styles.row} testID={`shift-row-${item.id}`}>
            <View style={{ flex: 1 }}>
              <View style={styles.rowTop}>
                <Text style={styles.name}>{item.name}</Text>
                {selectedShiftId === item.id ? (
                  <View style={styles.activeBadge}>
                    <Text style={styles.activeTxt}>ACTIVE</Text>
                  </View>
                ) : null}
              </View>
              {item.description ? <Text style={styles.desc}>{item.description}</Text> : null}
              {item.date || item.startTime ? (
                <Text style={styles.meta}>
                  {item.date ? item.date : ""}
                  {item.startTime ? ` • ${item.startTime}` : ""}
                </Text>
              ) : null}
            </View>
            <View style={styles.actions}>
              <TouchableOpacity
                testID={`shift-select-${item.id}`}
                onPress={() => {
                  setSelectedShiftId(item.id);
                  router.replace("/(tabs)/scan");
                }}
                style={styles.iconAction}
              >
                <Ionicons name="scan-outline" size={20} color={colors.onSurface} />
              </TouchableOpacity>
              <TouchableOpacity
                testID={`shift-edit-${item.id}`}
                onPress={() => openEdit(item)}
                style={styles.iconAction}
              >
                <Ionicons name="pencil-outline" size={20} color={colors.onSurface} />
              </TouchableOpacity>
              <TouchableOpacity
                testID={`shift-delete-${item.id}`}
                onPress={() => remove(item.id)}
                style={styles.iconAction}
              >
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTxt}>NO SHIFTS</Text>
          </View>
        }
      />

      <View style={styles.footer}>
        <BrutalButton testID="add-shift-btn" label="+ Add Shift" onPress={openCreate} large />
      </View>

      <Modal
        transparent
        visible={editor.open}
        animationType="fade"
        onRequestClose={() => setEditor((e) => ({ ...e, open: false }))}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>
              {editor.shift ? "EDIT SHIFT" : "NEW SHIFT"}
            </Text>
            <Field
              testID="shift-name-input"
              label="Shift Name"
              value={editor.name}
              onChange={(v) => setEditor((e) => ({ ...e, name: v }))}
              required
            />
            <Field
              testID="shift-desc-input"
              label="Description (optional)"
              value={editor.description}
              onChange={(v) => setEditor((e) => ({ ...e, description: v }))}
            />
            <Field
              testID="shift-date-input"
              label="Date (optional)"
              placeholder="YYYY-MM-DD"
              value={editor.date}
              onChange={(v) => setEditor((e) => ({ ...e, date: v }))}
            />
            <Field
              testID="shift-time-input"
              label="Start Time (optional)"
              placeholder="HH:MM"
              value={editor.startTime}
              onChange={(v) => setEditor((e) => ({ ...e, startTime: v }))}
            />
            <View style={{ height: spacing.md }} />
            <BrutalButton
              testID="shift-save-btn"
              label="Save Shift"
              onPress={save}
              disabled={editor.name.trim().length === 0}
            />
            <View style={{ height: spacing.sm }} />
            <BrutalButton
              testID="shift-cancel-btn"
              label="Cancel"
              variant="ghost"
              onPress={() => setEditor((e) => ({ ...e, open: false }))}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
  testID,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.fieldLabel}>
        {label.toUpperCase()}
        {required ? " *" : ""}
      </Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={styles.fieldInput}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { fontSize: type.lg, fontWeight: "900", color: colors.onSurface, letterSpacing: 1 },
  desc: { fontSize: type.base, color: colors.muted, marginTop: 4 },
  meta: { fontSize: type.sm, color: colors.muted, marginTop: 4, letterSpacing: 1 },
  actions: { flexDirection: "row", gap: spacing.xs },
  iconAction: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.borderStrong,
    marginLeft: spacing.xs,
  },
  activeBadge: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  activeTxt: { color: colors.onBrand, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  empty: { padding: spacing.xxxl, alignItems: "center" },
  emptyTxt: { color: colors.muted, letterSpacing: 2, fontWeight: "800" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    borderTopWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: spacing.xl,
  },
  modal: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    padding: spacing.lg,
  },
  modalTitle: {
    fontSize: type.lg,
    fontWeight: "900",
    letterSpacing: 2,
    color: colors.onSurface,
    marginBottom: spacing.lg,
  },
  fieldLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  fieldInput: {
    borderWidth: 2,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: type.base,
    color: colors.onSurface,
  },
});
