# Epson Printing & AcroRIP Web Studio

Monorepo containing:
- **`backend/`** — Node.js + Express + Swagger API implementing **Epson Connect V2** printing.
- **`frontend/`** — Next.js **AcroRIP Web Studio** with live canvas RIP preview, Photo Layout, Canva-style Smart Duplicate (`Cmd+D`), Brand Kit, Work Templates, multi-format export (`PDF`, `JPEG`, `PNG`, `SVG`, `PSD`), and a Streamable HTTP **MCP server** (`/api/mcp`).

## Project Structure

```text
├── backend/       # Epson Connect V2 Express API + Swagger UI
├── frontend/      # Next.js AcroRIP Web Studio + MCP Server
├── package.json   # Root convenience scripts
└── .gitignore     # Excludes .env, .tokens.json, node_modules/, .next/
```

## Setup & Running Locally

### 1. Backend (`http://localhost:3000`)
```bash
cd backend
cp .env.example .env   # Fill in your Epson Connect Client ID, Secret, and API Key
npm install
npm run dev
```
Swagger UI is available at `http://localhost:3000/api-docs`.

### 2. Frontend (`http://localhost:3001`)
```bash
cd frontend
npm install
npm run dev
```

### Root Scripts
From the repository root:
- `npm run dev:backend` — Start Epson Connect V2 API
- `npm run dev:frontend` — Start AcroRIP Web Studio
- `npm test` — Run both backend and frontend test suites
- `npm run typecheck:frontend` — Run TypeScript check
- `npm run lint:frontend` — Run ESLint
- `npm run build:frontend` — Build Next.js production bundle
