import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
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
import { SyncBadge } from "@/src/components/SyncBadge";
import { Toast } from "@/src/components/Toast";
import { useStore } from "@/src/store/store";
import { colors, spacing, type } from "@/src/theme";
import type { Person, SignIn } from "@/src/types";

type ToastState = {
  visible: boolean;
  title: string;
  detail?: string;
  variant: "success" | "error" | "info";
};

type UnknownState = { open: boolean; barcode: string };
type DuplicateState = {
  open: boolean;
  person: Person | null;
  record: SignIn | null;
};

const SCAN_COOLDOWN_MS = 2500;

export default function ScanScreen() {
  const router = useRouter();
  const {
    shifts,
    selectedShiftId,
    setSelectedShiftId,
    attemptSignIn,
    signOut,
  } = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [torch, setTorch] = useState(false);
  const [manual, setManual] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [toast, setToast] = useState<ToastState>({
    visible: false,
    title: "",
    variant: "info",
  });
  const [unknown, setUnknown] = useState<UnknownState>({ open: false, barcode: "" });
  const [duplicate, setDuplicate] = useState<DuplicateState>({
    open: false,
    person: null,
    record: null,
  });
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const activeShift = shifts.find((s) => s.id === selectedShiftId);

  useEffect(() => {
    if (scanning && !permission?.granted) {
      requestPermission();
    }
  }, [scanning, permission, requestPermission]);

  const handleBarcode = useCallback(
    async (raw: string) => {
      if (!raw) return;
      if (!selectedShiftId) return;
      const now = Date.now();
      if (
        lastScanRef.current.code === raw &&
        now - lastScanRef.current.at < SCAN_COOLDOWN_MS
      ) {
        return; // debounce
      }
      lastScanRef.current = { code: raw, at: now };
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      const res = await attemptSignIn(raw, selectedShiftId);
      if (res.kind === "unknown") {
        setUnknown({ open: true, barcode: raw });
      } else if (res.kind === "already") {
        setDuplicate({ open: true, person: res.person, record: res.record });
      } else {
        setToast({
          visible: true,
          title: `${res.person.name.toUpperCase()}`,
          detail: `SIGNED IN • ${res.record.shiftName} • ${res.record.signInTime}`,
          variant: "success",
        });
      }
    },
    [selectedShiftId, attemptSignIn],
  );

  const startScanning = async () => {
    if (!selectedShiftId) return;
    if (!permission?.granted) {
      const r = await requestPermission();
      if (!r.granted) return;
    }
    setScanning(true);
  };

  const endScanning = () => {
    setScanning(false);
    setTorch(false);
  };

  const changeShift = () => {
    endScanning();
    setSelectedShiftId(null);
  };

  // -------- SHIFT SELECTION STATE ----------
  if (!selectedShiftId || !activeShift) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safe}>
        <ScreenHeader title="Select Shift" right={<SyncBadge />} />
        <View style={styles.selectHeader}>
          <Text style={styles.selectLabel}>ACTIVE SCANNING SHIFT</Text>
          <Text style={styles.selectHint}>SELECT A SHIFT TO BEGIN SCANNING</Text>
        </View>
        <FlatList
          data={shifts}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ paddingBottom: 100 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`shift-select-${item.id}`}
              style={styles.shiftBtn}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setSelectedShiftId(item.id);
              }}
              activeOpacity={0.7}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.shiftName}>{item.name.toUpperCase()}</Text>
                {item.description ? (
                  <Text style={styles.shiftDesc}>{item.description}</Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.onSurface} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>NO SHIFTS DEFINED</Text>
            </View>
          }
        />
        <View style={styles.footer}>
          <BrutalButton
            testID="add-shift-btn"
            label="+ Add Shift"
            variant="secondary"
            onPress={() => router.push("/shifts?add=1")}
            large
          />
        </View>
      </SafeAreaView>
    );
  }

  // -------- READY / SCAN STATE ----------
  if (!scanning) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safe}>
        <ScreenHeader title="Ready to Scan" right={<SyncBadge />} />
        <View style={styles.readyBlock}>
          <Text style={styles.selectLabel}>ACTIVE SHIFT</Text>
          <Text style={styles.readyShift} numberOfLines={1}>
            {activeShift.name.toUpperCase()}
          </Text>
          <View style={{ height: spacing.lg }} />
          <BrutalButton
            testID="start-scanning-btn"
            label="Start Scanning"
            onPress={startScanning}
            large
          />
          <View style={{ height: spacing.md }} />
          <BrutalButton
            testID="change-shift-btn"
            label="Change Shift"
            variant="ghost"
            onPress={changeShift}
          />
        </View>
      </SafeAreaView>
    );
  }

  // -------- CAMERA STATE ----------
  return (
    <View style={styles.cameraWrap}>
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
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
          onBarcodeScanned={({ data }) => handleBarcode(data)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.cameraFallback]}>
          <ActivityIndicator color="#fff" />
          <Text style={styles.permissionText}>Requesting camera…</Text>
          <BrutalButton
            testID="grant-camera-btn"
            label="Grant Permission"
            onPress={() => requestPermission()}
          />
          {permission && !permission.canAskAgain ? (
            <Text style={styles.permissionHint}>
              Enable camera in system settings to scan barcodes.
            </Text>
          ) : null}
        </View>
      )}

      {/* Dark scrim with cutout */}
      <View pointerEvents="none" style={styles.scrim}>
        <View style={styles.scrimTop} />
        <View style={styles.scrimMiddle}>
          <View style={styles.scrimSide} />
          <View style={styles.finder}>
            <View style={[styles.corner, styles.tl]} />
            <View style={[styles.corner, styles.tr]} />
            <View style={[styles.corner, styles.bl]} />
            <View style={[styles.corner, styles.br]} />
          </View>
          <View style={styles.scrimSide} />
        </View>
        <View style={styles.scrimBottom} />
      </View>

      {/* Top bar */}
      <SafeAreaView edges={["top"]} style={styles.topOverlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <View style={styles.shiftChip} testID="scanner-shift-chip">
            <Text style={styles.shiftChipLabel}>SHIFT</Text>
            <Text style={styles.shiftChipName} numberOfLines={1}>
              {activeShift.name.toUpperCase()}
            </Text>
          </View>
          <TouchableOpacity
            testID="end-scanning-btn"
            onPress={endScanning}
            style={styles.endBtn}
          >
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Bottom controls */}
      <SafeAreaView edges={["bottom"]} style={styles.bottomOverlay} pointerEvents="box-none">
        <View style={styles.bottomBar}>
          <TouchableOpacity
            testID="torch-btn"
            style={styles.iconBtn}
            onPress={() => setTorch((t) => !t)}
          >
            <Ionicons
              name={torch ? "flashlight" : "flashlight-outline"}
              size={22}
              color="#fff"
            />
            <Text style={styles.iconLabel}>{torch ? "TORCH ON" : "TORCH"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="manual-entry-btn"
            style={styles.iconBtn}
            onPress={() => setShowManual(true)}
          >
            <Ionicons name="keypad-outline" size={22} color="#fff" />
            <Text style={styles.iconLabel}>MANUAL</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="change-shift-scanner-btn"
            style={styles.iconBtn}
            onPress={changeShift}
          >
            <Ionicons name="swap-horizontal" size={22} color="#fff" />
            <Text style={styles.iconLabel}>CHANGE</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <Toast
        visible={toast.visible}
        title={toast.title}
        detail={toast.detail}
        variant={toast.variant}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
      />

      {/* Unknown ID Modal */}
      <Modal
        visible={unknown.open}
        transparent
        animationType="fade"
        onRequestClose={() => setUnknown({ open: false, barcode: "" })}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>ID NOT REGISTERED</Text>
            <Text style={styles.modalLabel}>BARCODE</Text>
            <Text style={styles.modalMono}>{unknown.barcode}</Text>
            <View style={styles.modalActions}>
              <BrutalButton
                testID="unknown-register-btn"
                label="Register ID"
                onPress={() => {
                  const bc = unknown.barcode;
                  setUnknown({ open: false, barcode: "" });
                  endScanning();
                  router.push({
                    pathname: "/registration",
                    params: { barcode: bc },
                  });
                }}
              />
              <View style={{ height: spacing.sm }} />
              <BrutalButton
                testID="unknown-cancel-btn"
                label="Cancel"
                variant="ghost"
                onPress={() => setUnknown({ open: false, barcode: "" })}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Already Signed In Modal */}
      <Modal
        visible={duplicate.open}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setDuplicate({ open: false, person: null, record: null })
        }
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>ALREADY SIGNED IN</Text>
            <Text style={styles.modalName}>{duplicate.person?.name}</Text>
            <Text style={styles.modalDetail}>
              SHIFT: {duplicate.record?.shiftName ?? "-"}
            </Text>
            <Text style={styles.modalDetail}>
              TIME: {duplicate.record?.signInTime ?? "-"}
            </Text>
            <View style={styles.modalActions}>
              <BrutalButton
                testID="dup-remove-btn"
                label="Sign Out"
                variant="danger"
                onPress={async () => {
                  if (duplicate.record) await signOut(duplicate.record.id);
                  setDuplicate({ open: false, person: null, record: null });
                }}
              />
              <View style={{ height: spacing.sm }} />
              <BrutalButton
                testID="dup-close-btn"
                label="Continue Scanning"
                variant="ghost"
                onPress={() =>
                  setDuplicate({ open: false, person: null, record: null })
                }
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Manual entry modal */}
      <Modal
        visible={showManual}
        transparent
        animationType="fade"
        onRequestClose={() => setShowManual(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>MANUAL BARCODE ENTRY</Text>
            <TextInput
              testID="manual-input"
              autoFocus
              value={manual}
              onChangeText={setManual}
              placeholder="Enter barcode"
              placeholderTextColor="#888"
              style={styles.manualInput}
              autoCapitalize="none"
              keyboardType={Platform.OS === "ios" ? "default" : "visible-password"}
            />
            <View style={styles.modalActions}>
              <BrutalButton
                testID="manual-submit"
                label="Sign In"
                onPress={async () => {
                  const code = manual.trim();
                  setManual("");
                  setShowManual(false);
                  if (code) await handleBarcode(code);
                }}
                disabled={manual.trim().length === 0}
              />
              <View style={{ height: spacing.sm }} />
              <BrutalButton
                testID="manual-cancel"
                label="Cancel"
                variant="ghost"
                onPress={() => setShowManual(false)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  selectHeader: {
    padding: spacing.lg,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSecondary,
  },
  selectLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
  },
  selectHint: {
    fontSize: type.base,
    fontWeight: "700",
    marginTop: 4,
    color: colors.onSurface,
    letterSpacing: 1,
  },
  shiftBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    minHeight: 80,
  },
  shiftName: {
    fontSize: type.xl,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: colors.onSurface,
  },
  shiftDesc: {
    marginTop: 4,
    fontSize: type.sm,
    color: colors.muted,
  },
  emptyState: {
    padding: spacing.xl,
    alignItems: "center",
  },
  emptyText: {
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
  },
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
  readyBlock: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSecondary,
  },
  readyShift: {
    marginTop: spacing.sm,
    fontSize: type.huge,
    fontWeight: "900",
    letterSpacing: 1,
    color: colors.onSurface,
  },
  cameraWrap: { flex: 1, backgroundColor: "#000" },
  cameraFallback: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000",
    padding: spacing.xl,
    gap: spacing.md,
  },
  permissionText: { color: "#fff", marginVertical: spacing.md, letterSpacing: 1 },
  permissionHint: { color: "#ccc", marginTop: spacing.md, textAlign: "center" },
  scrim: { ...StyleSheet.absoluteFillObject },
  scrimTop: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)" },
  scrimMiddle: { flexDirection: "row", height: 260 },
  scrimSide: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)" },
  scrimBottom: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)" },
  finder: {
    width: 280,
    height: 260,
    borderWidth: 0,
  },
  corner: {
    position: "absolute",
    width: 32,
    height: 32,
    borderColor: colors.brand,
  },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4 },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
    gap: spacing.sm,
  },
  shiftChip: {
    flex: 1,
    borderWidth: 2,
    borderColor: "#fff",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  shiftChipLabel: {
    color: colors.brand,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "800",
  },
  shiftChipName: {
    color: "#fff",
    fontSize: type.lg,
    fontWeight: "900",
    letterSpacing: 1,
  },
  endBtn: {
    width: 44,
    height: 44,
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  bottomOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottomBar: {
    flexDirection: "row",
    justifyContent: "space-around",
    padding: spacing.lg,
    borderTopWidth: 2,
    borderColor: "#fff",
    backgroundColor: "rgba(0,0,0,0.85)",
  },
  iconBtn: {
    alignItems: "center",
    padding: spacing.sm,
    minWidth: 72,
  },
  iconLabel: {
    color: "#fff",
    fontSize: 10,
    marginTop: 4,
    letterSpacing: 1.5,
    fontWeight: "800",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: spacing.xl,
  },
  modalCard: {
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
    marginBottom: spacing.md,
  },
  modalName: {
    fontSize: type.xxl,
    fontWeight: "900",
    color: colors.onSurface,
    marginBottom: spacing.md,
  },
  modalLabel: {
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    color: colors.muted,
  },
  modalMono: {
    marginTop: 4,
    fontSize: type.lg,
    fontWeight: "700",
    fontVariant: ["tabular-nums"] as any,
    color: colors.onSurface,
  },
  modalDetail: {
    fontSize: type.base,
    color: colors.onSurface,
    marginBottom: 4,
    letterSpacing: 1,
  },
  modalActions: {
    marginTop: spacing.lg,
  },
  manualInput: {
    marginTop: spacing.md,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    padding: spacing.md,
    fontSize: type.lg,
    color: colors.onSurface,
    letterSpacing: 2,
  },
});
