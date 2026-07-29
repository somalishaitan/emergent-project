export type Person = {
  id: string;
  barcode: string;
  name: string;
  personalNumber?: string | null;
  registeredAt: string;
  updatedAt: string;
  deleted: boolean;
};

export type Shift = {
  id: string;
  name: string;
  description?: string | null;
  date?: string | null;
  startTime?: string | null;
  createdAt: string;
  updatedAt: string;
  deleted: boolean;
};

export type SignIn = {
  id: string;
  personId: string;
  barcode: string;
  name: string;
  personalNumber?: string | null;
  shiftId: string;
  shiftName: string;
  signInDate: string; // yyyy-MM-dd
  signInTime: string; // HH:mm
  signedInAt: string; // iso
  active: boolean;
  updatedAt: string;
  deleted: boolean;
};

export type SyncStatus = "synced" | "syncing" | "offline" | "idle";
