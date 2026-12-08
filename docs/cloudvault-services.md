# CloudVault services: internal and end-to-end guide

This guide describes how the current CloudVault frontend and backend work together, from application startup through the main file workflows. It documents the implementation as it exists today; it is not a description of planned microservices.

## 1. Architecture at a glance

CloudVault is a browser application backed by a NestJS modular monolith:

```text
Browser (Next.js / React)
  ├─ Local demo services + localStorage (only when API URL is unset)
  └─ api-client.ts ── HTTP /api/v1 ──> NestJS controllers and services
                                             ├─ Prisma ──> PostgreSQL
                                             └─ S3 presigned URLs ──> AWS S3
```

- The browser never connects directly to PostgreSQL.
- File bytes travel between the browser and S3. They do not pass through NestJS or PostgreSQL.
- NestJS stores account, file metadata, sharing, and upload reservation records in PostgreSQL.
- `NEXT_PUBLIC_API_URL` selects connected mode at frontend build/start time. If it is unset, the UI intentionally uses demo data. A configured API failure does **not** switch to demo mode.
- Folder creation has been removed from the UI and API. Existing folders can still be listed, opened, renamed, moved into, and deleted when empty.

## 2. Important code locations

| Area | Main implementation |
|---|---|
| Frontend mode, state, navigation, and orchestration | [`src/components/cloud-vault-app.tsx`](../src/components/cloud-vault-app.tsx) |
| HTTP transport and typed API methods | [`src/services/api-client.ts`](../src/services/api-client.ts) |
| Demo-only file, sharing, upload, and auth helpers | [`src/services/file-service.ts`](../src/services/file-service.ts), [`src/services/sharing-service.ts`](../src/services/sharing-service.ts), [`src/services/upload-service.ts`](../src/services/upload-service.ts), [`src/services/auth-service.ts`](../src/services/auth-service.ts) |
| Shared demo/remote storage presentation | [`src/services/storage-service.ts`](../src/services/storage-service.ts) |
| API bootstrap, CORS, validation, global prefix | [`backend/src/main.ts`](../backend/src/main.ts) |
| Environment validation and module composition | [`backend/src/app.module.ts`](../backend/src/app.module.ts) |
| Database entities and relations | [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) |

The backend is organized into `auth`, `files`, `folders`, `sharing`, `uploads`, `storage`, and `prisma` Nest modules. This is one deployable application with internal module boundaries, not a set of independently deployed microservices.

## 3. Startup and mode selection

### Connected mode

1. Copy the root `.env.example` to `.env.local`.
2. Set `NEXT_PUBLIC_API_URL` to the NestJS base URL, normally `http://localhost:4000/api/v1`.
3. Configure `DATABASE_URL`, `JWT_SECRET`, and other server-only settings in `backend/.env`.
4. Start PostgreSQL, apply Prisma migrations, then start NestJS and Next.js.
5. Because `isBackendConfigured` is true, the app starts without sample file records and displays sign-in/register until authentication succeeds.
6. After sign-in, the browser loads the profile and workspace from the API.

Restart the Next.js server after changing `NEXT_PUBLIC_API_URL`; public Next.js environment variables are included in the frontend bundle. Never put database or AWS credentials in `NEXT_PUBLIC_*`.

### Demo mode

When `NEXT_PUBLIC_API_URL` is empty:

- The browser uses seeded demo users, files, and collaborators.
- The mock file state is saved in `localStorage` under `cloudvault-demo-v1`.
- Display preferences use `localStorage` under `cloudvault-ui-v1`.
- Upload progress, downloads, and sharing are explicitly local demonstrations; no cloud object is created.

Connected mode keeps UI preferences local, but file metadata, account data, and sharing come from the API. API failures are surfaced to the user rather than hidden by demo data.

## 4. Browser-to-API request path

`api-client.ts` is the frontend transport boundary:

1. It joins a method path to `NEXT_PUBLIC_API_URL`.
2. It JSON-encodes request bodies and adds `Content-Type: application/json`.
3. For authenticated calls, it adds `Authorization: Bearer <accessToken>`.
4. It disables fetch caching for API requests.
5. Network failures become user-readable reachability errors. Non-2xx responses become `ApiError` with the HTTP status and API message when available.
6. The UI catches these errors, shows a toast or authentication message, and updates state after successful operations.

NestJS applies Helmet, CORS for the configured `WEB_ORIGIN` origins, the `/api/v1` prefix, and a global `ValidationPipe` that strips/rejects unknown input properties and transforms DTO values.

## 5. Authentication lifecycle

### Register and sign in

1. The user submits the auth form.
2. The frontend calls `POST /auth/register` or `POST /auth/login`.
3. `AuthService` normalizes email to lowercase and trims it.
4. Registration hashes passwords with bcrypt (cost factor 12) before inserting the user. Login compares the submitted password with the stored hash.
5. The backend returns a signed access JWT and basic user profile. Credentials are not returned.
6. The browser stores the token in `sessionStorage` as `cloudvault-access-token`, then loads protected data.

Registration and login are rate limited. Registration DTOs enforce name, email, and password limits. Account records and passwords live in PostgreSQL; passwords are never stored in browser storage.

### Authenticated requests and expiry

- `JwtAuthGuard` verifies bearer-token signature, issuer, audience, and expiry. It places the JWT subject and identity claims on the request.
- `GET /auth/me` verifies that the referenced account still exists and returns its profile.
- `JWT_EXPIRES_IN_SECONDS` controls token lifetime. The default in configuration is 900 seconds (15 minutes).
- There is no refresh-token endpoint. When a token expires, the user must sign in again. The frontend clears invalid sessions and asks the user to authenticate.
- Signing out clears the session token and cached public-share URL data in session storage.

JWT signing configuration is in [`backend/src/app.module.ts`](../backend/src/app.module.ts); password and session issuance are in [`backend/src/auth/auth.service.ts`](../backend/src/auth/auth.service.ts).

## 6. File and folder metadata

`DriveEntry` is the common database model for both files and folders:

- `kind` distinguishes folder, PDF, document, sheet, image, video, ZIP, and text.
- `ownerId` identifies the owning user; `parentId` represents a folder tree.
- `size` is the completed object size. `expectedSize` is used as a temporary upload quota reservation.
- `storageKey` points to the object in S3; file bytes are not in the database.
- `isStarred`, `trashedAt`, `createdAt`, and `updatedAt` support UI and lifecycle actions.
- `FileShare` represents email-based collaborator permission. `ShareLink` stores a hash of the public token.

The API maps Prisma records to the frontend `DriveItem` contract in `backend/src/common/entry-mapper.ts`. It converts `BigInt` byte counts to JSON-safe numbers and normalizes database enum values to UI kinds.

### Listing and navigation

1. A page/section, folder, search query, or sort change in `CloudVaultApp` triggers a workspace request.
2. `api-client.ts` maps UI labels to API section keys and builds query parameters.
3. `FilesController` passes the authenticated user and validated filters to `FilesService`.
4. `FilesService` builds an owner/share-scoped Prisma query, applies filters and ordering, includes display metadata, caps results at 500, and maps records into `DriveItem`s.
5. Results replace the frontend's current remote item list.

Supported sections include My Drive, Shared with Me, Recent, Starred, and Trash. The current backend listing has a fixed 500-row cap, not cursor pagination. “Recent” currently uses update time and does not record file-open events.

### File actions

| User action | API behavior |
|---|---|
| Rename | `PATCH /files/:id` (or `PATCH /folders/:id`) updates metadata after an ownership/editor check. |
| Move | `POST /files/:id/move` checks edit rights and validates the destination folder and basic cycle prevention. |
| Star/unstar | `POST /files/:id/star` updates `isStarred`. |
| Trash | `DELETE /files/:id` sets `trashedAt`; it does not immediately delete S3 bytes. |
| Restore | `POST /files/:id/restore` clears `trashedAt` and restores to the drive root. |
| Permanent delete | `DELETE /files/:id/permanent` removes the S3 object first, then deletes the database record. |
| Empty trash | `DELETE /files/trash` deletes selected trash objects from S3, then removes their metadata rows. |
| Copy file | `POST /uploads/:id/copy` reserves quota, copies the S3 object, then finalizes the new metadata record. |

File mutation rules are in [`backend/src/files/files.service.ts`](../backend/src/files/files.service.ts). Existing folders remain navigable; the `POST /folders` creation endpoint and creation UI have been removed.

## 7. Upload: full end-to-end path

Uploads use a direct-to-S3 flow to avoid routing large bodies through the API.

1. The user chooses a local file. The browser keeps a progress task for the queue.
2. `api-client.ts` calls authenticated `POST /uploads/presign` with name, byte size, MIME type, and optional existing folder ID.
3. `PresignUploadDto` validates fields. `UploadsService` validates maximum size, supported file extension, safe final filename, and any destination folder.
4. The backend constructs an unpredictable object key under the user ID. It creates a short-lived signed S3 `PUT` URL and, in a serializable Prisma transaction, reserves the expected bytes and inserts a pending `DriveEntry`.
5. The API returns the entry ID, signed URL, HTTP method, required content-type header, and expiry.
6. The browser issues an XHR `PUT` directly to S3 so it can report upload progress. S3 bucket CORS must allow the exact frontend origin, `PUT`, and the request headers.
7. After a successful S3 response, the browser calls authenticated `POST /uploads/:id/complete`.
8. The backend verifies ownership and checks the object with S3 `HeadObject`: it must exist, be non-empty, not exceed the limit, match the reserved size, and have the expected content type.
9. The backend commits actual size and clears `expectedSize`; the frontend refreshes file listings and storage usage.

The AWS SDK client is created lazily by `S3StorageService`. It requires `AWS_REGION` and `AWS_S3_BUCKET`; credentials can be supplied as a matching access-key/secret pair or via the AWS SDK credential chain. Presigned PUTs use `requestChecksumCalculation: "WHEN_REQUIRED"` to avoid adding an empty SDK checksum to the signed request.

Important upload failure boundaries:

- `presign` errors are API/validation/database/configuration failures.
- A browser CORS error or S3 `403` happens during the direct PUT, before `complete`.
- `complete` errors mean S3 did not contain an object matching the pending reservation.
- A successful presign does not mean bytes were uploaded. The UI only reports completion after the S3 PUT and API completion both succeed.

Abandoned reservations and automated S3 reconciliation/cleanup are not currently implemented. Upload metadata is not malware-scanned, and the extension/MIME checks are not a substitute for content inspection.

## 8. Preview and download

### Authenticated preview

1. Opening a supported file calls `GET /uploads/:id/preview`.
2. `UploadsService` verifies that the user owns or can access the active file and that upload completion has occurred.
3. It selects a safe inline MIME type from a supported allowlist (preferring stored MIME metadata, then supported extension).
4. `S3StorageService` returns a short-lived signed `GetObject` URL with inline content disposition.
5. The browser loads the URL in an image, PDF/text iframe, or video element.

Unsupported formats show a download-oriented placeholder. Renaming a file does not move or rename its S3 object; the database name changes while the generated storage key remains stable.

### Download

The authenticated download route verifies access, then returns a short-lived signed S3 `GetObject` URL with an attachment filename. The browser navigates to that URL. The public-share download path uses the share token instead of an authenticated bearer token.

S3 preview and download CORS behavior is separate from API CORS. The bucket must allow browser `GET` and expose range/length headers if browser seeking or preview behavior needs them.

## 9. Sharing and public links

### Collaborators

1. The owner opens a file's share dialog.
2. The frontend loads existing collaborators and active public links.
3. Adding a collaborator calls `POST /files/:entryId/shares`; permissions are `VIEWER` or `EDITOR`.
4. The backend normalizes the email and upserts one share per `(entryId, email)`.
5. Owner-only endpoints list/update/remove shares. File reads and edits check for ownership or matching share permission.

Collaborator sharing currently stores permission records only. It does not send invitation email, and email ownership verification is not implemented.

### Public links

1. The owner requests `POST /files/:entryId/shares/links`, optionally with an expiry.
2. The backend creates 32 random bytes, returns the raw token once, and stores only its SHA-256 hash.
3. The link URL uses `PUBLIC_WEB_URL`; the frontend caches a newly returned raw URL in session storage so it can be copied during that browser session.
4. Public `GET /public/shares/:token` hashes the presented token and checks it is unrevoked, unexpired, and points to a non-trashed item.
5. Public download resolves the same link, then returns a short-lived S3 download URL.
6. Revocation timestamps the link. The raw token cannot be reconstructed from the database hash.

Public links provide bearer access to whoever possesses the token. Treat the URL as sensitive. Public folder browsing is not implemented.

## 10. Storage usage and quota

- `GET /storage` groups completed, non-trashed owned file sizes by `FileKind` and returns used, available, and total bytes.
- The frontend uses this response in connected mode; the local `storageService` is a demo fallback.
- During presign/copy, the backend sums both `size` and `expectedSize` before allowing a reservation, preventing concurrent pending uploads from being ignored in the quota calculation.
- The quota limit comes from `TOTAL_STORAGE_BYTES` (default 15,000,000,000).
- Current usage presentation excludes trashed objects and pending reservation sizes even though those may still consume S3 storage or reserved quota. Treat this as a known accounting limitation.

See [`backend/src/storage/storage.service.ts`](../backend/src/storage/storage.service.ts) and quota checks in [`backend/src/uploads/uploads.service.ts`](../backend/src/uploads/uploads.service.ts).

## 11. Failure behavior and operational boundaries

- **Expired/invalid JWT:** API returns 401; frontend clears the session and requests sign-in.
- **Database unavailable at boot:** `PrismaService` retries Prisma `P1001` up to five times with exponential delays, then propagates the error. Other errors are not silently retried.
- **S3 not configured:** storage operations fail explicitly with service-unavailable responses.
- **S3 CORS misconfigured:** browsers block cross-origin PUT/GET even when the API and credentials are healthy. Configure CORS on the bucket separately from `WEB_ORIGIN`.
- **S3 and PostgreSQL are not one transaction:** copy/delete can partially succeed if one service fails after the other. There is no durable job queue or reconciliation worker yet.
- **Network errors:** the frontend surfaces API reachability failures; it does not fall back to mock data in connected mode.
- **Health endpoint:** `/health` confirms the HTTP process responds but is not a full database/S3 readiness check.

Before production, add automated tests for auth and permissions, upload lifecycle failure injection, cleanup for abandoned reservations/orphaned objects, observability, database backup/recovery, and paginated listing. The current service set is a foundation, not a complete large-scale storage platform.

## 12. Useful setup and verification commands

From the repository root:

```powershell
Copy-Item .env.example .env.local
Copy-Item backend\.env.example backend\.env
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:deploy
npm run backend:dev
npm run dev
```

For S3 uploads, additionally configure the bucket CORS policy and server-side AWS settings. Do not commit `.env`, `.env.local`, database URLs, access keys, bearer tokens, or presigned URLs.
