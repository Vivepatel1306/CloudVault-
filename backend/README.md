# CloudVault API

NestJS REST API using PostgreSQL and Prisma. API prefix: `/api/v1`.

## Local setup

From the repository root:

```powershell
docker compose up -d postgres
npm --prefix backend install
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and set `JWT_SECRET` to a unique random value of at least 32 characters. The API intentionally refuses to start without a valid PostgreSQL URL and JWT secret. Apply the checked-in database migrations and run:

```powershell
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:deploy
npm --prefix backend run dev
```

API: `http://localhost:4000/api/v1`  
Health: `GET http://localhost:4000/api/v1/health`

Register or sign in to receive an access token:

```http
POST /api/v1/auth/register
Content-Type: application/json

{ "name": "Olivia Rhye", "email": "olivia@example.com", "password": "a-unique-12-character-password" }
```

Pass the returned `accessToken` as `Authorization: Bearer <token>` for protected routes. Access tokens expire; a refresh-token flow is not implemented yet.

## API surface

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Files | `GET /files`, `GET /files/:id`, `PATCH /files/:id`, `POST /files/:id/move`, `POST /files/:id/star`, `POST /files/:id/restore`, `DELETE /files/:id`, `DELETE /files/:id/permanent`, `DELETE /files/trash` |
| Folders | `GET /folders`, `PATCH /folders/:id`, `DELETE /folders/:id` |
| Collaborators | `GET|POST /files/:id/shares`, `PATCH|DELETE /files/:id/shares/:shareId` |
| Share links | `GET|POST /files/:id/shares/links`, `DELETE /files/:id/shares/links/:linkId`, public `GET /public/shares/:token` and `GET /public/shares/:token/download` |
| Uploads | `POST /uploads/presign`, `POST /uploads/:id/complete`, `GET /uploads/:id/download`, `GET /uploads/:id/preview`, `POST /uploads/:id/copy` |
| Storage | `GET /storage` |

`GET /files` supports `section` (`my-drive`, `shared-with-me`, `recent`, `starred`, `trash`), `parentId`, `q`, `kind`, `owner`, `minSize`, `maxSize`, `modifiedAfter`, `modifiedBefore`, `sort`, and `order`.

## Data and security

- Passwords are bcrypt-hashed; access tokens are signed JWTs with issuer, audience, and expiry.
- DTO validation rejects unknown fields, enforces input limits, and converts query values. Registration and login are rate limited.
- File access is scoped to the authenticated owner or an explicit collaborator. Writes check editor permission; collaborator and share-link management is owner-only.
- Public-link tokens are generated with cryptographic randomness; only SHA-256 token hashes are stored. Links can expire or be revoked.
- Sharing records are persisted, but collaborator invitation emails are not sent until a mail provider is integrated.
- Files and folders share a self-referencing `DriveEntry` model. Trash is soft-delete; permanent delete removes any corresponding S3 object before deleting its database row.
- `BigInt` storage sizes are converted to JSON-safe numbers in API responses.
- Upload sizes are reserved transactionally against the configured per-user storage quota and checked again on S3 completion.

## AWS S3

Set `AWS_REGION` and `AWS_S3_BUCKET`; credentials can be supplied together with `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` or supplied using the AWS SDK default credential chain. Upload routes return `503 Service Unavailable` until region and bucket are configured. The upload lifecycle is:

1. `POST /uploads/presign` creates a pending file record and returns a short-lived S3 PUT URL plus required headers.
2. The client PUTs the bytes directly to S3.
3. `POST /uploads/:id/complete` verifies the stored object via `HeadObject` before marking its byte size complete.

The API never stores file bytes in Postgres and never pretends that an upload succeeded when S3 is unavailable.

Set `PUBLIC_WEB_URL` to the frontend origin so newly created share links open CloudVault's public share page (defaults to `http://localhost:3000`).

For browser uploads/previews, configure the S3 bucket CORS policy to allow the frontend origin (for example `http://localhost:3000`), the `PUT` and `GET` methods, and the `Content-Type` and `Range` request headers. Expose `Accept-Ranges`, `Content-Length`, and `Content-Range` for browser preview seeking. Use the actual deployed frontend origin in non-local environments. The API's `WEB_ORIGIN` setting controls API CORS; it does not configure S3 bucket CORS.

Example bucket CORS rule:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type", "Range"],
    "ExposeHeaders": ["Accept-Ranges", "Content-Length", "Content-Range"],
    "MaxAgeSeconds": 3000
  }
]
```

## Services and scaling

The current API is a modular monolith with clear Nest modules: auth, files, folders, sharing, uploads, storage, and Prisma. This keeps local development straightforward while preserving service boundaries for a later split into Nest microservices. SQS/Lambda jobs, Redis caching, billing, malware scanning, refresh tokens, and production observability are not implemented.
