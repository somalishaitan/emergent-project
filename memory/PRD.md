# FinnSol - Product Requirements Document

## Overview
FinnSol is a professional attendance & shift check-in mobile app for Android/iPhone/iPad. An administrator scans people's ID card barcodes to sign them in under a selected shift. Local-first with multi-device cloud sync.

## Access
- Embedded workspace access code: **Naantali** (base64 in `/app/frontend/src/config.ts`; also set on backend via `FINNSOL_ACCESS_CODE`).
- On unlock, backend returns a bearer token. Token is stored via SecureStore (`finnsol.syncToken`).
- Session is in-memory only — cold restart requires re-entry (spec §1, §21).

## Architecture
- **Frontend**: Expo Router (SDK 54), React Native. Zero-radius brutalist light theme (`#FFFFFF` surface, `#111111` borders, `#FF4500` brand orange).
- **State**: Global React Context (`StoreProvider`) backed by AsyncStorage (people/shifts/signIns) + SecureStore (sync token).
- **Backend**: FastAPI + MongoDB (`finnsol` DB). Collections: `persons`, `shifts`, `signins`.
- **Sync**: Bearer-token-protected `POST /api/sync` merges last-write-wins on `updatedAt`. Auto-sync every 30s + on unlock. Soft-delete via `deleted` flag.

## Navigation
5 bottom tabs: Home, Scan, Signed In, Records, More. Stack routes: `/`, `/shifts`, `/registration`, `/settings`.

## Screens
1. **Lock (`/`)** — Access code input with cargo-ship BG.
2. **Home (`/(tabs)/home`)** — Active shift, metrics grid (Signed In, Today, Shifts, Status), quick actions.
3. **Scan (`/(tabs)/scan`)** — 3 states: (a) shift selection list, (b) ready screen with Start Scanning + Change Shift, (c) camera + finder overlay + shift chip + torch + manual entry + end scanning. Auto-signs in on barcode; toast confirmation; unknown-ID modal → registration; duplicate modal → sign-out option; 2.5s scan cooldown.
4. **Signed-In (`/(tabs)/signed-in`)** — Live roster with search + shift chip filter + individual Sign Out.
5. **Records (`/(tabs)/records`)** — Date scrubber + today/yesterday shortcuts + shift chip filter + Excel export (`FinnSol_<Shift>_<yyyy-MM-dd>.xlsx` via `xlsx` + `expo-sharing`).
6. **More (`/(tabs)/more`)** — Menu to Shifts, Registration, Settings.
7. **Shifts (`/shifts`)** — CRUD list, select-for-scanning, ACTIVE badge on selected.
8. **Registration (`/registration`)** — Scan or type barcode, name (required), personal number (optional). Detects existing barcode and switches to edit/delete mode. Accepts pre-filled barcode from unknown-ID flow.
9. **Settings (`/settings`)** — Sync status, sync now, lock app.

## Data Model (client & server share the shape)
- **Person**: `{ id, barcode, name, personalNumber?, registeredAt, updatedAt, deleted }`
- **Shift**: `{ id, name, description?, date?, startTime?, createdAt, updatedAt, deleted }` (default `Finnsirius` seeded)
- **SignIn**: `{ id, personId, barcode, name, personalNumber?, shiftId, shiftName, signInDate (yyyy-MM-dd), signInTime (HH:mm), signedInAt, active, updatedAt, deleted }`

## API
- `POST /api/auth/verify` → `{ token, serverTime }`
- `POST /api/sync` (Bearer) → merges + returns full state
- `GET /api/sync/pull` (Bearer) → returns full state

## Offline Behavior
Every action writes locally first. Sync runs in background; failed requests set status `offline`. Local queue is implicit — every mutation bumps `updatedAt`, and the next successful `/sync` push carries the full local state.

## Dependencies
`expo-camera`, `expo-sharing`, `expo-file-system` (legacy), `expo-haptics`, `@react-native-community/datetimepicker`, `xlsx`.
