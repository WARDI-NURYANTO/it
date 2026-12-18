# Security Specification — SMKN 1 Patrol Dynamic Portal

## 1. Data Invariants
1. Public visitors may read public school content (`siteConfig`, `majors`, `news`, `gallery`), but ONLY verified school admins (`isAdmin()`) may create, update, or delete public school content.
2. Public visitors may submit `guestbook` messages and `spmbRegistrations` pre-registrations, with initial status locked to `"Baru"` (guestbook) or `"Menunggu Verifikasi"` (spmbRegistrations) and `createdAt == request.time`.
3. `guestbook` and `spmbRegistrations` contain PII (`kontak`, `nisn`, `namaLengkap`). Public visitors and non-admin authenticated users CANNOT `get`, `list`, `update`, or `delete` these documents.
4. No unverified email (`request.auth.token.email_verified != true`) is ever granted admin privileges.
5. Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and every string/array field has strict size bounds.
6. Client-supplied timestamps are rejected on create (`createdAt == request.time`) and update (`updatedAt == request.time` / `createdAt == existing().createdAt`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/siteConfig/main` -> DENIED.
2. Authenticated non-admin write to `/news/news1` -> DENIED.
3. Unverified email matching admin email (`email_verified: false`) writing `/majors/m1` -> DENIED.
4. Unauthenticated `get` or `list` on `/guestbook` -> DENIED (PII isolation).
5. Non-admin authenticated `list` on `/spmbRegistrations` -> DENIED (PII isolation).
6. Guestbook create with pre-approved `status: "Selesai"` -> DENIED.
7. Guestbook create with shadow ghost field `isAdmin: true` -> DENIED (`hasOnly`).
8. Guestbook create with forged past `createdAt` timestamp -> DENIED (`createdAt == request.time`).
9. SPMB registration create with 50KB `namaLengkap` string -> DENIED (`size() <= 120`).
10. SPMB registration create with non-numeric `nisn: "abc<script>"` -> DENIED (`matches('^[0-9]{0,20}$')`).
11. News create with `title` > 240 chars or missing `summary` -> DENIED.
12. Non-admin creating `/admins/{uid}` to escalate privileges -> DENIED.
