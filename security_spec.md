# Security Specification — SlotLab

## 1. Data Invariants
1. Every document in `cars`, `tracks`, and `testSessions` MUST carry `ownerId == request.auth.uid`.
2. Users can only read, list, create, update, and delete their own records.
3. All write operations require a verified email (`request.auth.token.email_verified == true`).
4. `ownerId` and `createdAt` are immutable after document creation.
5. `createdAt` and `updatedAt` MUST match server timestamp `request.time`.
6. Document IDs match `^[a-zA-Z0-9_\-]+$` and are at most 128 characters.
7. A `testSession` cannot be created unless both referenced `carId` and `trackId` exist and belong to `request.auth.uid`.
8. `lanes` array in `testSessions` is strictly bounded (`1 <= lanes.size() <= 8`).
9. Every string has an explicit `.size()` bound; no shadow/extra keys are permitted (`keys().hasOnly(...)`).
10. `users/{userId}/meta/prefs` is strictly accessible only when `request.auth.uid == userId`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Car Create**: `ownerId: "victim_uid"` while signed in as `attacker_uid` → `PERMISSION_DENIED`.
2. **Shadow Field Injection on Car Update**: Adding `isAdmin: true` to a valid car update payload → `PERMISSION_DENIED`.
3. **ID Poisoning on Car Create**: Document ID with 200 characters or `$invalid!id` → `PERMISSION_DENIED`.
4. **Unverified Email Write**: `request.auth.token.email_verified == false` on any create/update/delete → `PERMISSION_DENIED`.
5. **Cross-Tenant List Query**: Listing `cars` without `where('ownerId', '==', auth.uid)` → `PERMISSION_DENIED`.
6. **Immutable Field Mutation**: Updating `createdAt` or `ownerId` on an existing track → `PERMISSION_DENIED`.
7. **Forged Client Timestamp**: Submitting `createdAt: "2020-01-01T00:00:00Z"` instead of serverTimestamp → `PERMISSION_DENIED`.
8. **Orphan Test Session**: Creating a `testSession` referencing a non-existent `carId` or another user's `trackId` → `PERMISSION_DENIED`.
9. **Array Bomb on Test Session**: Submitting 50 items inside `lanes` array → `PERMISSION_DENIED`.
10. **Value Poisoning on Car Update**: Updating `notes` with a 5,000-character string or `motorRpm: "fast"` → `PERMISSION_DENIED`.
11. **Invalid Track Lane Count**: Creating a track with `laneCount: 12` (not in `[2, 4, 6, 8]`) → `PERMISSION_DENIED`.
12. **Cross-User Prefs Read**: Reading `/users/otherUserId/meta/prefs` while signed in as `userA` → `PERMISSION_DENIED`.
