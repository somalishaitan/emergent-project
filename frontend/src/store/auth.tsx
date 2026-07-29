import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { storage } from "@/src/utils/storage";
import { API_URL, getAccessCode } from "@/src/config";
import { useStore } from "@/src/store/store";

const KEY_UNLOCKED = "finnsol.unlocked";

type AuthCtx = {
  ready: boolean;
  unlocked: boolean;
  verifying: boolean;
  verify: (code: string) => Promise<{ ok: boolean; message?: string }>;
  lock: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setSyncToken, syncNow } = useStore();
  const [ready, setReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    // Session lock is not persisted across app restarts (spec requirement).
    (async () => {
      // Explicitly clear any prior in-mem flag; we only mark unlocked in memory.
      await storage.removeItem(KEY_UNLOCKED);
      setReady(true);
    })();
  }, []);

  const verify = useCallback<AuthCtx["verify"]>(
    async (code) => {
      setVerifying(true);
      try {
        const expected = getAccessCode();
        if (code.trim() !== expected) {
          return { ok: false, message: "Incorrect access code" };
        }
        // Best-effort call to backend to obtain sync token (offline still unlocks).
        try {
          const res = await fetch(`${API_URL}/auth/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: code.trim() }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.token) {
              await setSyncToken(data.token);
              void syncNow();
            }
          }
        } catch (err) {
          console.warn("[auth] backend verify failed, offline unlock", err);
        }
        setUnlocked(true);
        return { ok: true };
      } finally {
        setVerifying(false);
      }
    },
    [setSyncToken, syncNow],
  );

  const lock = useCallback(async () => {
    setUnlocked(false);
    await setSyncToken(null);
  }, [setSyncToken]);

  const value = useMemo<AuthCtx>(
    () => ({ ready, unlocked, verifying, verify, lock }),
    [ready, unlocked, verifying, verify, lock],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
