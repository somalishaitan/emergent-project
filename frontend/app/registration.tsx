import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { BrutalButton } from "@/src/components/BrutalButton";
import { ScreenHeader } from "@/src/components/ScreenHeader";
import { Toast } from "@/src/components/Toast";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";
import type { Person } from "@/src/types";

export default function RegistrationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ barcode?: string }>();
  const { persons, findPersonByBarcode, addOrGetPerson, updatePerson, deletePerson } =
    useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanOpen, setScanOpen] = useState(false);
  const [barcode, setBarcode] = useState<string>("");
  const [name, setName] = useState("");
  const [personalNumber, setPersonalNumber] = useState("");
  const [existing, setExisting] = useState<Person | null>(null);
  const [toast, setToast] = useState<{
    visible: boolean;
    title: string;
    variant: "success" | "error" | "info";
  }>({ visible: false, title: "", variant: "info" });
  const [search, setSearch] = useState("");

  // If a barcode was passed in (e.g. from unknown ID modal), preload.
  useEffect(() => {
    if (params.barcode && typeof params.barcode === "string") {
      const bc = params.barcode;
      setBarcode(bc);
      const found = findPersonByBarcode(bc);
      setExisting(found ?? null);
      if (found) {
        setName(found.name);
        setPersonalNumber(found.personalNumber ?? "");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.barcode]);

  const openScanner = async () => {
    if (!permission?.granted) {
      const r = await requestPermission();
      if (!r.granted) return;
    }
    setScanOpen(true);
  };

  const onBarcode = (val: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setScanOpen(false);
    setBarcode(val);
    const found = findPersonByBarcode(val);
    setExisting(found ?? null);
    if (found) {
      setName(found.name);
      setPersonalNumber(found.personalNumber ?? "");
    } else {
      setName("");
      setPersonalNumber("");
    }
  };

  const save = async () => {
    if (!barcode.trim() || !name.trim()) return;
    if (existing) {
      await updatePerson(existing.id, {
        name: name.trim(),
        personalNumber: personalNumber.trim() || null,
      });
      setToast({ visible: true, title: "PERSON UPDATED", variant: "success" });
    } else {
      const p = await addOrGetPerson({
        barcode: barcode.trim(),
        name: name.trim(),
        personalNumber: personalNumber.trim() || null,
      });
      setExisting(p);
      setToast({ visible: true, title: "PERSON REGISTERED", variant: "success" });
    }
  };

  const remove = async () => {
    if (!existing) return;
    await deletePerson(existing.id);
    setToast({ visible: true, title: "PERSON DELETED", variant: "info" });
    setBarcode("");
    setName("");
    setPersonalNumber("");
    setExisting(null);
  };

  const clear = () => {
    setBarcode("");
    setName("");
    setPersonalNumber("");
    setExisting(null);
  };

  const filtered = persons.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      (p.personalNumber ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safe}>
      <ScreenHeader title="ID Registration" onBack={() => router.back()} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={40}
      >
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 40 }}
          ListHeaderComponent={
            <View style={styles.formBlock}>
              <Text style={styles.fieldLabel}>BARCODE</Text>
              <View style={styles.barcodeRow}>
                <TextInput
                  testID="registration-barcode-input"
                  value={barcode}
                  onChangeText={(t) => {
                    setBarcode(t);
                    const found = findPersonByBarcode(t);
                    setExisting(found ?? null);
                    if (found) {
                      setName(found.name);
                      setPersonalNumber(found.personalNumber ?? "");
                    }
                  }}
                  placeholder="Scan or type barcode"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, { flex: 1 }]}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  testID="registration-scan-btn"
                  onPress={openScanner}
                  style={styles.scanBtn}
                >
                  <Ionicons name="scan-outline" size={22} color={colors.onSurface} />
                </TouchableOpacity>
              </View>
              {existing ? (
                <View style={styles.existingBanner} testID="registration-existing-banner">
                  <Ionicons name="information-circle" size={18} color={colors.brand} />
                  <Text style={styles.existingTxt}>THIS ID IS ALREADY REGISTERED</Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>NAME *</Text>
              <TextInput
                testID="registration-name-input"
                value={name}
                onChangeText={setName}
                placeholder="Full name"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>PERSONAL NUMBER (OPTIONAL)</Text>
              <TextInput
                testID="registration-pn-input"
                value={personalNumber}
                onChangeText={setPersonalNumber}
                placeholder="e.g. 123456-789A"
                placeholderTextColor={colors.muted}
                style={styles.input}
                autoCapitalize="characters"
              />

              <View style={{ height: spacing.md }} />
              <BrutalButton
                testID="registration-save-btn"
                label={existing ? "Save Changes" : "Save Person"}
                onPress={save}
                disabled={!barcode.trim() || !name.trim()}
                large
              />
              <View style={{ height: spacing.sm }} />
              <View style={styles.subActions}>
                {existing ? (
                  <BrutalButton
                    testID="registration-delete-btn"
                    label="Delete"
                    variant="danger"
                    onPress={remove}
                    style={{ flex: 1 }}
                  />
                ) : null}
                <BrutalButton
                  testID="registration-clear-btn"
                  label="Clear"
                  variant="ghost"
                  onPress={clear}
                  style={{ flex: 1 }}
                />
              </View>

              <View style={styles.divider} />
              <Text style={styles.sectionLabel}>REGISTERED PEOPLE · {persons.length}</Text>
              <TextInput
                testID="registration-search"
                value={search}
                onChangeText={setSearch}
                placeholder="Search"
                placeholderTextColor={colors.muted}
                style={[styles.input, { marginTop: spacing.sm }]}
              />
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`person-row-${item.id}`}
              style={styles.personRow}
              onPress={() => {
                setBarcode(item.barcode);
                setName(item.name);
                setPersonalNumber(item.personalNumber ?? "");
                setExisting(item);
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.personName}>{item.name}</Text>
                <Text style={styles.personMeta}>
                  {item.barcode}
                  {item.personalNumber ? ` · ${item.personalNumber}` : ""}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyList}>NO PEOPLE REGISTERED YET</Text>
          }
        />
      </KeyboardAvoidingView>

      <Modal transparent visible={scanOpen} animationType="fade" onRequestClose={() => setScanOpen(false)}>
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          {permission?.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: [
                  "aztec",
                  "codabar",
                  "code39",
                  "code93",
                  "code128",
                  "ean8",
                  "ean13",
                  "itf14",
                  "pdf417",
                  "upc_a",
                  "upc_e",
                  "qr",
                  "datamatrix",
                ],
              }}
              onBarcodeScanned={({ data }) => onBarcode(data)}
            />
          ) : (
            <View style={styles.permissionWrap}>
              <Text style={styles.permissionText}>Camera permission required</Text>
              <BrutalButton
                testID="reg-grant-permission"
                label="Grant Permission"
                onPress={requestPermission}
              />
            </View>
          )}
          <SafeAreaView edges={["top"]} style={{ position: "absolute", top: 0, right: 0 }}>
            <TouchableOpacity
              testID="reg-close-scanner"
              onPress={() => setScanOpen(false)}
              style={styles.closeScanner}
            >
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>

      <Toast
        visible={toast.visible}
        title={toast.title}
        variant={toast.variant}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  formBlock: { padding: spacing.lg },
  fieldLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  input: {
    borderWidth: 2,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: type.base,
    color: colors.onSurface,
  },
  barcodeRow: { flexDirection: "row", gap: spacing.sm },
  scanBtn: {
    width: 48,
    height: 48,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  existingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 2,
    borderColor: colors.brand,
    marginTop: spacing.sm,
    backgroundColor: colors.brandTertiary || "#fff5f0",
  },
  existingTxt: {
    color: colors.brand,
    fontWeight: "900",
    letterSpacing: 1,
    fontSize: type.sm,
  },
  subActions: { flexDirection: "row", gap: spacing.sm },
  divider: {
    height: 2,
    backgroundColor: colors.borderStrong,
    marginVertical: spacing.xl,
  },
  sectionLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  personName: {
    fontSize: type.base,
    fontWeight: "800",
    color: colors.onSurface,
  },
  personMeta: {
    fontSize: type.sm,
    color: colors.muted,
    marginTop: 4,
  },
  emptyList: {
    textAlign: "center",
    padding: spacing.xl,
    color: colors.muted,
    letterSpacing: 2,
    fontWeight: "800",
  },
  permissionWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
    gap: spacing.md,
  },
  permissionText: { color: "#fff", fontSize: type.lg },
  closeScanner: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    margin: spacing.md,
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
});
