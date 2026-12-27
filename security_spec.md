# Security Specification — Lume Personal Assistant

## 1. Data Invariants
1. Every document lives strictly under `/users/{userId}/{collection}/{docId}` where `userId == request.auth.uid`.
2. PII (`contacts.phone`, `contacts.name`, `notes.content`, `messages.text`) is readable and writable ONLY by the verified owning user.
3. No blanket `isSignedIn()` reads or lists exist anywhere in the ruleset.
4. All writes require `request.auth.token.email_verified == true`.
5. All single-document operations validate `isValidId(userId)` and `isValidId(docId)` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars).
6. All `create` operations enforce `createdAt == request.time` and `updatedAt == request.time` (where applicable), exact key allowlists (`hasAll` + `hasOnly`), type checks, and explicit `.size()` bounds.
7. All `update` operations invoke `isValid[Entity](incoming(), userId)` first, preserve immutable fields (`ownerId`, `createdAt`), enforce `updatedAt == request.time`, and restrict changed fields via `affectedKeys().hasOnly(...)`.
8. Arrays (`flashcards`, `quiz`, `actions`) are strictly size-bounded and type-checked on the first element when non-empty.
9. `ChatMessage` records are append-only (no client `update`) and deletable only by the owner when clearing history.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-Tenant Contact Read**: User B attempts `get /users/userA/contacts/c1` → `PERMISSION_DENIED`.
2. **Cross-Tenant List Scraping**: User B attempts `list /users/userA/tasks` → `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: User A writes `/users/userA/tasks/t1` with `ownerId: "userB"` → `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A writes `/users/userA/tasks/t1` with extra `isAdmin: true` → `PERMISSION_DENIED`.
5. **Unverified Email Write**: User with `email_verified: false` attempts `create /users/userA/notes/n1` → `PERMISSION_DENIED`.
6. **ID Poisoning**: User A writes `/users/userA/contacts/<200-char-invalid-id>` → `PERMISSION_DENIED`.
7. **Forged Timestamp on Create**: User A writes `/users/userA/notes/n1` with client `createdAt` != `request.time` → `PERMISSION_DENIED`.
8. **Immutable Owner Tampering on Update**: User A updates `/users/userA/tasks/t1` changing `ownerId` → `PERMISSION_DENIED`.
9. **Value Poisoning on Update**: User A updates `/users/userA/studyDecks/d1` setting `masteredCount: 999` → `PERMISSION_DENIED`.
10. **Array Bombing**: User A creates `/users/userA/studyDecks/d1` with 25 flashcards → `PERMISSION_DENIED`.
11. **Malformed Phone Pattern**: User A creates `/users/userA/contacts/c1` with `phone: "<script>alert(1)</script>"` → `PERMISSION_DENIED`.
12. **Chat History Tampering**: User A attempts `update /users/userA/messages/m1` altering `role` or `text` → `PERMISSION_DENIED`.
