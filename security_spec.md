# Security Specification — Al-Mekawy Home UPVC Photo

## 1. Data Invariants
1. **Default Deny**: Any unmatched path in Firestore is denied for all reads and writes.
2. **Public Visitor Read Isolation**: Anonymous/unauthenticated visitors can ONLY read `photos` documents where `published == true` (or legacy records omitting `published` when read individually) and public `settings` documents (`publishing`, `contact_config`). Visitors CANNOT list `admins`, `photos_data`, or `settings`, and CANNOT read unpublished photos (`published == false`).
3. **Admin Authentication & Email Verification**: All write operations (`create`, `update`, `delete`) across `photos`, `photos_data`, `settings`, and `admins` require an authenticated Firebase user with `request.auth.token.email_verified == true` AND authorization via either the bootstrapped verified admin email (`mohamed.m.alhasaneen@gmail.com`) or an active `admins/{uid}` document (`active == true && role == 'admin'`).
4. **No Self-Escalation**: Non-admin users cannot create or modify their own `/admins/{uid}` document or inject arbitrary `role` / `active` claims.
5. **Strict Schema & Volumetric Bounds**: All writes enforce `hasAll` / `hasOnly` key allowlists, type checks, string `.size()` limits, bounded array sizes, immutable `createdAt` and `uploadedBy` fields, and `^[a-zA-Z0-9_-]+$` document ID validation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Photo Create**: Anonymous user sends `setDoc(photos/photo_1, validPhoto)` -> `PERMISSION_DENIED`.
2. **Unauthenticated Photo Delete/Update**: Anonymous user attempts to modify or delete existing `photos/photo_1` -> `PERMISSION_DENIED`.
3. **Non-Admin Authenticated Write**: Random signed-in Google user (not in `admins` and not bootstrapped admin) attempts `photos` create/update/delete -> `PERMISSION_DENIED`.
4. **Email Spoofing (`email_verified: false`)**: Attacker signs in with admin email string but `email_verified: false` -> `PERMISSION_DENIED`.
5. **Privilege Escalation on `/admins/{uid}`**: Non-admin signed-in user attempts to create `/admins/${uid}` with `role: 'admin', active: true` -> `PERMISSION_DENIED`.
6. **Visitor Reading Unpublished Photo**: Anonymous user sends `getDoc` on a photo with `published: false` or runs an unfiltered `collection(db, 'photos')` list query -> `PERMISSION_DENIED`.
7. **Shadow Field Injection on Photo Create**: Admin sends `validPhoto` plus ghost field `isFeatured: true` -> `PERMISSION_DENIED`.
8. **Value Poisoning (1MB+ String / Oversized Title)**: Admin sends `title` exceeding 500 chars or `imageUrl` exceeding 1,048,576 chars -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: Request targets `photos/bad$id` or ID > 128 chars -> `PERMISSION_DENIED`.
10. **Immortal Field Tampering (`createdAt` / `uploadedBy`)**: Update mutates `createdAt` or `uploadedBy` -> `PERMISSION_DENIED`.
11. **UploadedBy Spoofing**: Admin attempts to create photo claiming `uploadedBy: 'other_uid'` != `request.auth.uid` -> `PERMISSION_DENIED`.
12. **Unauthenticated Settings Tampering & Listing**: Anonymous user tries `getDocs(collection(db, 'settings'))` or writes `settings/publishing` -> `PERMISSION_DENIED`.
