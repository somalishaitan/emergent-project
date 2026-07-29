import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { storage } from "@/src/utils/storage";
import { API_URL, DEFAULT_SHIFT_ID } from "@/src/config";
import type { Person, Shift, SignIn, SyncStatus } from "@/src/types";

const KEY_PERSONS = "finnsol.persons";
const KEY_SHIFTS = "finnsol.shifts";
const KEY_SIGNINS = "finnsol.signins";
const KEY_SELECTED_SHIFT = "finnsol.selectedShiftId";
const KEY_TOKEN_SECURE = "finnsol.syncToken";

function nowIso(): string {
  return new Date().toISOString();
}

function todayDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function nowHm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultShift(): Shift {
  return {
    id: DEFAULT_SHIFT_ID,
    name: "Finnsirius",
    description: "Default shift",
    date: null,
    startTime: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    deleted: false,
  };
}

type Ctx = {
  hydrated: boolean;
  persons: Person[];
  shifts: Shift[];
  signIns: SignIn[];
  selectedShiftId: string | null;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;

  setSelectedShiftId: (id: string | null) => void;
  addShift: (
    input: Omit<Shift, "id" | "createdAt" | "updatedAt" | "deleted">,
  ) => Promise<Shift>;
  updateShift: (id: string, patch: Partial<Shift>) => Promise<void>;
  deleteShift: (id: string) => Promise<void>;

  addOrGetPerson: (
    input: Omit<Person, "id" | "registeredAt" | "updatedAt" | "deleted">,
  ) => Promise<Person>;
  updatePerson: (id: string, patch: Partial<Person>) => Promise<void>;
  deletePerson: (id: string) => Promise<void>;
  findPersonByBarcode: (barcode: string) => Person | undefined;

  attemptSignIn: (
    barcode: string,
    shiftId: string,
  ) => Promise<
    | { kind: "unknown"; barcode: string }
    | { kind: "already"; record: SignIn; person: Person }
    | { kind: "ok"; record: SignIn; person: Person }
  >;
  signOut: (recordId: string) => Promise<void>;

  syncNow: () => Promise<void>;
  setSyncToken: (token: string | null) => Promise<void>;
};

const Store = createContext<Ctx | null>(null);

export function useStore(): Ctx {
  const ctx = useContext(Store);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [persons, setPersons] = useState<Person[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [signIns, setSignIns] = useState<SignIn[]>([]);
  const [selectedShiftId, setSelectedShiftIdState] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const syncTokenRef = useRef<string | null>(null);

  // Hydrate from local storage.
  useEffect(() => {
    (async () => {
      const [p, s, r, sel, tok] = await Promise.all([
        storage.getItem<any>(KEY_PERSONS, []),
        storage.getItem<any>(KEY_SHIFTS, []),
        storage.getItem<any>(KEY_SIGNINS, []),
        storage.getItem<any>(KEY_SELECTED_SHIFT, null),
        storage.secureGet<any>(KEY_TOKEN_SECURE, null),
      ]);
      const pArr = Array.isArray(p) ? (p as Person[]) : [];
      let sArr = Array.isArray(s) ? (s as Shift[]) : [];
      const rArr = Array.isArray(r) ? (r as SignIn[]) : [];
      if (sArr.length === 0) sArr = [defaultShift()];
      setPersons(pArr);
      setShifts(sArr);
      setSignIns(rArr);
      setSelectedShiftIdState(typeof sel === "string" ? sel : null);
      syncTokenRef.current = typeof tok === "string" ? tok : null;
      setHydrated(true);
    })();
  }, []);

  // Persist.
  useEffect(() => {
    if (hydrated) void storage.setItem(KEY_PERSONS, persons as any);
  }, [hydrated, persons]);
  useEffect(() => {
    if (hydrated) void storage.setItem(KEY_SHIFTS, shifts as any);
  }, [hydrated, shifts]);
  useEffect(() => {
    if (hydrated) void storage.setItem(KEY_SIGNINS, signIns as any);
  }, [hydrated, signIns]);
  useEffect(() => {
    if (hydrated) void storage.setItem(KEY_SELECTED_SHIFT, selectedShiftId);
  }, [hydrated, selectedShiftId]);

  const setSelectedShiftId = useCallback((id: string | null) => {
    setSelectedShiftIdState(id);
  }, []);

  const setSyncToken = useCallback(async (token: string | null) => {
    syncTokenRef.current = token;
    if (token) await storage.secureSet(KEY_TOKEN_SECURE, token);
    else await storage.secureRemove(KEY_TOKEN_SECURE);
  }, []);

  const syncNow = useCallback(async () => {
    const token = syncTokenRef.current;
    if (!token) {
      setSyncStatus("offline");
      return;
    }
    setSyncStatus("syncing");
    try {
      const body = JSON.stringify({ persons, shifts, signins: signIns });
      const res = await fetch(`${API_URL}/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body,
      });
      if (!res.ok) throw new Error(`sync failed ${res.status}`);
      const data = await res.json();
      setPersons(Array.isArray(data.persons) ? data.persons : []);
      setShifts(
        Array.isArray(data.shifts) && data.shifts.length > 0 ? data.shifts : [defaultShift()],
      );
      setSignIns(Array.isArray(data.signins) ? data.signins : []);
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus("synced");
    } catch (err) {
      console.warn("[sync] failed", err);
      setSyncStatus("offline");
    }
  }, [persons, shifts, signIns]);

  // Trigger sync after hydration & periodically.
  useEffect(() => {
    if (!hydrated) return;
    void syncNow();
    const t = setInterval(() => void syncNow(), 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // ---------- Shifts ----------
  const addShift = useCallback<Ctx["addShift"]>(async (input) => {
    const shift: Shift = {
      id: uid("shift"),
      name: input.name,
      description: input.description ?? null,
      date: input.date ?? null,
      startTime: input.startTime ?? null,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      deleted: false,
    };
    setShifts((prev) => [...prev, shift]);
    return shift;
  }, []);

  const updateShift = useCallback<Ctx["updateShift"]>(async (id, patch) => {
    setShifts((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: nowIso() } : s)),
    );
  }, []);

  const deleteShift = useCallback<Ctx["deleteShift"]>(async (id) => {
    setShifts((prev) =>
      prev.map((s) => (s.id === id ? { ...s, deleted: true, updatedAt: nowIso() } : s)),
    );
    setSelectedShiftIdState((cur) => (cur === id ? null : cur));
  }, []);

  // ---------- Persons ----------
  const findPersonByBarcode = useCallback(
    (barcode: string) =>
      persons.find((p) => !p.deleted && p.barcode.trim() === barcode.trim()),
    [persons],
  );

  const addOrGetPerson = useCallback<Ctx["addOrGetPerson"]>(
    async (input) => {
      const existing = persons.find((p) => p.barcode === input.barcode);
      if (existing && !existing.deleted) return existing;
      const person: Person = {
        id: existing ? existing.id : uid("person"),
        barcode: input.barcode,
        name: input.name,
        personalNumber: input.personalNumber ?? null,
        registeredAt: nowIso(),
        updatedAt: nowIso(),
        deleted: false,
      };
      setPersons((prev) => {
        const others = prev.filter((p) => p.id !== person.id);
        return [...others, person];
      });
      return person;
    },
    [persons],
  );

  const updatePerson = useCallback<Ctx["updatePerson"]>(async (id, patch) => {
    setPersons((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: nowIso() } : p)),
    );
  }, []);

  const deletePerson = useCallback<Ctx["deletePerson"]>(async (id) => {
    setPersons((prev) =>
      prev.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: nowIso() } : p)),
    );
  }, []);

  // ---------- SignIn logic ----------
  const attemptSignIn = useCallback<Ctx["attemptSignIn"]>(
    async (barcode, shiftId) => {
      const person = persons.find((p) => !p.deleted && p.barcode === barcode);
      if (!person) return { kind: "unknown", barcode };
      const active = signIns.find(
        (r) => !r.deleted && r.active && r.personId === person.id,
      );
      if (active) return { kind: "already", record: active, person };
      const shift = shifts.find((s) => s.id === shiftId && !s.deleted);
      const shiftName = shift?.name ?? "Unknown";
      const rec: SignIn = {
        id: uid("rec"),
        personId: person.id,
        barcode: person.barcode,
        name: person.name,
        personalNumber: person.personalNumber ?? null,
        shiftId,
        shiftName,
        signInDate: todayDate(),
        signInTime: nowHm(),
        signedInAt: nowIso(),
        active: true,
        updatedAt: nowIso(),
        deleted: false,
      };
      setSignIns((prev) => [...prev, rec]);
      return { kind: "ok", record: rec, person };
    },
    [persons, signIns, shifts],
  );

  const signOut = useCallback<Ctx["signOut"]>(async (recordId) => {
    setSignIns((prev) =>
      prev.map((r) => (r.id === recordId ? { ...r, active: false, updatedAt: nowIso() } : r)),
    );
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      hydrated,
      persons: persons.filter((p) => !p.deleted),
      shifts: shifts.filter((s) => !s.deleted),
      signIns: signIns.filter((r) => !r.deleted),
      selectedShiftId,
      syncStatus,
      lastSyncedAt,
      setSelectedShiftId,
      addShift,
      updateShift,
      deleteShift,
      addOrGetPerson,
      updatePerson,
      deletePerson,
      findPersonByBarcode,
      attemptSignIn,
      signOut,
      syncNow,
      setSyncToken,
    }),
    [
      hydrated,
      persons,
      shifts,
      signIns,
      selectedShiftId,
      syncStatus,
      lastSyncedAt,
      setSelectedShiftId,
      addShift,
      updateShift,
      deleteShift,
      addOrGetPerson,
      updatePerson,
      deletePerson,
      findPersonByBarcode,
      attemptSignIn,
      signOut,
      syncNow,
      setSyncToken,
    ],
  );

  return <Store.Provider value={value}>{children}</Store.Provider>;
}
