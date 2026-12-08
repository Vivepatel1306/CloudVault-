# CloudVault

CloudVault is a Next.js file-management application connected to a NestJS API. It supports a local-only demo when no API URL is configured, or real account/file operations through the backend when configured.

## Start the frontend

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Connect the frontend to the API

Copy the root environment template to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Set `NEXT_PUBLIC_API_URL` to the backend API base URL (default `http://localhost:4000/api/v1`) and restart the Next.js dev server. With this value set, CloudVault shows the API sign-in/register screen and uses backend data; it does not fall back to demo data if a request fails. With the variable unset, the local demo remains available.

The browser stores the short-lived bearer token in `sessionStorage` (not in the repository or localStorage). The API currently has no refresh-token endpoint, so sign in again after the token expires or when the browser session ends.

## Start the backend

Prerequisites: Node.js 20.11+, Docker Desktop, and npm.

```powershell
docker compose up -d postgres
npm --prefix backend install
Copy-Item backend\.env.example backend\.env
```

Set a unique `JWT_SECRET` of at least 32 characters in `backend\.env`. Then run:

```powershell
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:deploy
npm run backend:dev
```

The API listens at [http://localhost:4000/api/v1](http://localhost:4000/api/v1); `GET /health` is available without authentication. The backend allows the frontend origin from `WEB_ORIGIN` (defaults to `http://localhost:3000`). See [backend/README.md](./backend/README.md) for API routes, S3 CORS setup, and backend requirements.

## Backend boundaries

NestJS modules use Prisma/PostgreSQL for users, drive entries, collaborators, and expiring share links. Upload and download URLs use S3 presigning only when AWS configuration and credentials are available; the API explicitly returns `503` without bucket configuration. No AWS operation is simulated.

File/folder actions, sharing, storage summaries, and signed downloads use the API in connected mode. Uploads require valid AWS bucket configuration and the bucket's browser CORS policy; without these, the API reports an error instead of simulating a cloud operation. Theme and view preferences remain local to the browser.

For an internal end-to-end explanation of frontend services, API modules, authentication, PostgreSQL/S3 workflows, and current limitations, see [docs/cloudvault-services.md](./docs/cloudvault-services.md).
