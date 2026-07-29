import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { BrutalButton } from "@/src/components/BrutalButton";
import { useAuth } from "@/src/store/auth";
import { colors, spacing, type } from "@/src/theme";

const BG =
  "https://images.unsplash.com/photo-1578575437130-527eed3abbec?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwzfHxzaGlwcGluZyUyMGxvZ2lzdGljcyUyMHBvcnQlMjBjYXJnbyUyMHNoaXB8ZW58MHx8fHwxNzg1MTc2NTQyfDA&ixlib=rb-4.1.0&q=85";

export default function LockScreen() {
  const { ready, unlocked, verifying, verify } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (ready && unlocked) router.replace("/(tabs)/home");
  }, [ready, unlocked, router]);

  const onUnlock = async () => {
    setError(null);
    const res = await verify(code);
    if (!res.ok) setError(res.message ?? "Incorrect access code");
    else router.replace("/(tabs)/home");
  };

  return (
    <ImageBackground source={{ uri: BG }} style={styles.bg} resizeMode="cover">
      <LinearGradient
        colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0.85)", "rgba(0,0,0,0.95)"]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.kav}
          >
            <View style={styles.top}>
              <Text testID="lock-brand" style={styles.brand}>
                FINNSOL
              </Text>
              <Text style={styles.tagline}>ATTENDANCE / SHIFT CONTROL</Text>
            </View>

            <View style={styles.bottom}>
              <Text style={styles.welcome}>Welcome to FinnSol</Text>
              <Text style={styles.label}>ENTER ACCESS CODE</Text>
              <TextInput
                testID="access-code-input"
                value={code}
                onChangeText={(t) => {
                  setCode(t);
                  if (error) setError(null);
                }}
                placeholder="Access Code"
                placeholderTextColor="#888"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, error ? styles.inputError : null]}
                onSubmitEditing={onUnlock}
              />
              {error ? (
                <Text testID="access-code-error" style={styles.err}>
                  {error.toUpperCase()}
                </Text>
              ) : null}
              <View style={{ height: spacing.md }} />
              <BrutalButton
                testID="unlock-btn"
                label={verifying ? "Verifying…" : "Unlock"}
                onPress={onUnlock}
                large
                disabled={verifying || code.length === 0}
              />
              {verifying ? (
                <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.md }} />
              ) : null}
            </View>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: "#000" },
  safe: { flex: 1 },
  kav: { flex: 1, justifyContent: "space-between", padding: spacing.xl },
  top: { marginTop: spacing.xl },
  brand: {
    color: "#fff",
    fontSize: 52,
    fontWeight: "900",
    letterSpacing: 3,
  },
  tagline: {
    color: colors.brand,
    fontSize: type.sm,
    letterSpacing: 3,
    fontWeight: "800",
    marginTop: spacing.sm,
  },
  bottom: {
    borderTopWidth: 2,
    borderTopColor: "#fff",
    paddingTop: spacing.xl,
  },
  welcome: {
    color: "#fff",
    fontSize: type.xxl,
    fontWeight: "800",
    marginBottom: spacing.lg,
  },
  label: {
    color: "#fff",
    fontSize: type.sm,
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: spacing.sm,
  },
  input: {
    borderWidth: 2,
    borderColor: "#fff",
    color: "#fff",
    padding: spacing.md,
    fontSize: type.lg,
    letterSpacing: 2,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  inputError: {
    borderColor: colors.error,
  },
  err: {
    color: colors.error,
    marginTop: spacing.sm,
    fontWeight: "800",
    letterSpacing: 1,
  },
});
