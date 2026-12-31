# Shopify Bulk Product AI Studio

An AI-powered bulk product cataloging studio for Shopify. Upload nested product image folders to automatically generate product titles, structured HTML descriptions, official Shopify Standard Product Taxonomy categories, tags, SEO metadata, SKUs, image alt text, and SEO-friendly renamed filenames — then preview, edit, export as CSV/ZIP, or push directly to your Shopify store.

## Features

- **Nested Folder Upload** — Drag and drop (or browse) a master folder containing product sub-folders (numeric like `1`, `2`, `3` or named like `ceramic-mug`). Attaches optional global brand context templates to improve AI accuracy.
- **Multi-Engine AI Vision & Copywriting**
  - **Google Gemini (Server-Side)**: Defaults to `gemini-3.8-flash` with a configurable multi-tier fallback cascade (`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.6-flash`, `gemini-flash-latest`, `gemini-3.1-flash-lite`, `gemini-3.1-flash-lite-preview`, `gemini-3.7-flash`, `gemini-3.1-pro-preview`). Analyzes the primary hero image (compressed client-side to 1024px JPEG) and generates copy plus alt text / renamed filenames for all images in the folder.
  - **Local Ollama**: Connect to a local Ollama instance (e.g., `llava`, `moondream`, `llama3.2-vision`) via the built-in backend proxy to avoid browser CORS errors.
  - **LM Studio / OpenAI-Compatible Vision**: Connect to any localhost or private LAN OpenAI-compatible vision endpoint (`http://localhost:1234/v1`).
  - **Offline Smart Heuristic Engine**: Zero-dependency fallback generator that detects categories from folder names, filenames, and merchant context so batch runs keep moving even when API quotas are exhausted.
- **Catalog Editor & Image Manager**
  - Edit titles, handles, pricing, compare-at pricing, SKUs, inventory quantity, out-of-stock policy (`continue` / `deny`), tax setting, sales channel scope (`global` / `web`), HTML descriptions (visual & raw HTML), SEO titles/descriptions, and tags.
  - Search and browse built-in Shopify Standard Product Taxonomy categories (`src/lib/shopifyCategories.ts`).
  - Drag and drop thumbnails to reorder product images across product cards, the editor modal, the storefront preview, and the Renamed Assets matrix.
- **Live Storefront, SERP & CSV Preview** — Inspect a Dawn-style product page preview, Google SERP snippet with character counters, and mapped CSV fields before exporting.
- **Multiple Export & Sync Options**
  - **Shopify CSV**: Downloads `shopify_products_YYYY-MM-DD.csv` formatted for **Shopify Admin > Products > Import**.
  - **ZIP Bundle**: Downloads `shopify_catalog_YYYY-MM-DD.zip` with renamed images organized by product sub-folder, `shopify_products_import.csv`, `catalog_data.json`, and `README_SHOPIFY_IMPORT.md`.
  - **Direct Shopify Store Sync**: Pushes products, base64 images, inventory, tax settings, and sales channel publications directly to Shopify using Admin API `2026-01` (REST `products.json` + GraphQL `publications` / `publishablePublish`).

## Prerequisites

- **Node.js** 18+ (22+ recommended)
- **npm** (or **Bun**, lockfile `bun.lock` included)
- Optional: A **Google Gemini API key** for cloud vision analysis
- Optional: **Ollama** or **LM Studio** running locally for private/offline vision models
- Optional: A **Shopify Admin API Access Token** (`shpat_...`) for Direct Store Sync

## Setup & Installation

1. **Install dependencies:**

   ```bash
   npm install
   ```

   *(Or with Bun: `bun install`)*

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` (or `.env`) and set your Gemini API key:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GEMINI_API_KEY="your_gemini_api_key_here"
   # Optional
   PORT=3000
   APP_URL="http://localhost:3000"
   ```

   > The server loads `.env.local` first and falls back to `.env`, matching Vite's convention.

3. **Start the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Express + Vite middleware dev server (`tsx server.ts`) |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the Vite client bundle and bundles the server to `dist/server.cjs` |
| `npm start` | Runs the bundled production server (`node dist/server.cjs`) |
| `npm run clean` | Removes the `dist/` build directory (cross-platform) |

To run the production build locally:

```bash
npm run build
# macOS / Linux
NODE_ENV=production npm start
# Windows PowerShell
$env:NODE_ENV="production"; npm start
```

## Expected Folder Structure for Upload

Organize product images into one sub-folder per product under a single master folder:

```text
handmade product hero image/
├── 1/
│   ├── hero.jpg
│   ├── side-angle.jpg
│   ├── detail.jpg
│   └── lifestyle.jpg
├── 2/
│   ├── front.jpg
│   └── texture.jpg
└── leather-wallet/
    ├── open.jpg
    └── folded.jpg
```

The first image (sorted naturally by filename, e.g., `1`, `2`, `hero`) is treated as the primary hero image and sent to the vision model. You can reorder images at any time by dragging thumbnails.

## Direct Shopify Store Sync Setup

1. In your Shopify Admin, go to **Settings > Apps and sales channels > Develop apps**.
2. Create or open a custom app and configure the following **Admin API scopes**:
   - `write_products`
   - `write_inventory`
   - `read_publications`
   - `write_publications`
3. Install the app and copy the **Admin API access token** (`shpat_...`).
4. In this app, click **Shopify Store Sync**, enter your store domain (e.g. `your-store.myshopify.com` or an `admin.shopify.com/store/<slug>` URL) and token, confirm publishing defaults (vendor, sales channels, out-of-stock policy, tax, stock quantity, Active/Draft status), and push.

> **Note:** Sales channel assignment uses GraphQL `publishablePublish` with `publications(catalogType: APP)` (avoiding the deprecated `Publication.name` field), so channel visibility works for both **Active** and **Draft** products.

## Using Local AI Engines (Ollama / LM Studio)

1. **Ollama**: Start Ollama with CORS enabled if connecting directly, or use the app's built-in proxy:

   ```bash
   ollama pull llava
   OLLAMA_ORIGINS="*" ollama serve
   ```

   Select **Local Ollama (Vision)** in the AI Engine Settings modal (default endpoint `http://localhost:11434`).

2. **LM Studio**: Load a vision-capable model, start the local server (`http://localhost:1234/v1`), and select **LM Studio / OpenAI Vision**.

For security, the backend proxy (`/api/proxy-local-ai` and `/api/check-local-ai`) only allows `http://` and `https://` requests targeting `localhost`, loopback addresses, `.local` hosts, or private RFC1918 LAN IP addresses.

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns server status and whether `GEMINI_API_KEY` is configured |
| `POST` | `/api/analyze-gemini` | Analyzes a product's primary image via Gemini with fallback cascade |
| `POST` | `/api/check-local-ai` | Checks connectivity and lists models from Ollama or LM Studio |
| `POST` | `/api/proxy-local-ai` | Proxies generation requests to localhost / LAN Ollama or LM Studio |
| `POST` | `/api/shopify/push-product` | Creates a product in Shopify (REST) and assigns sales channels (GraphQL) |

## Project Structure

```text
├── server.ts                          # Express server, Gemini engine, local AI proxy & Shopify sync
├── index.html                         # App HTML entry point
├── vite.config.ts                     # Vite + Tailwind CSS v4 configuration
├── tsconfig.json                      # TypeScript compiler configuration
├── .env.example                       # Sample environment variables
└── src/
    ├── App.tsx                        # Main workspace state, batch orchestration & localStorage persistence
    ├── types.ts                       # Shared TypeScript interfaces & supported Gemini model definitions
    ├── components/
    │   ├── Header.tsx                 # Top bar, tabs, active AI model badge & export triggers
    │   ├── FolderUploader.tsx         # Recursive drag-and-drop folder uploader & merchant context input
    │   ├── BatchActionsBar.tsx        # Search, status filters, batch progress & actions
    │   ├── ProductCard.tsx            # Product summary card with draggable thumbnail strip
    │   ├── ProductEditorModal.tsx     # Tabbed product, HTML, image SEO, taxonomy & tags editor
    │   ├── ProductShopifyPreview.tsx  # Dawn-style storefront preview, Google SERP & CSV mapping tabs
    │   ├── ImagesManagerModal.tsx     # Bulk renamed assets & alt-text matrix view
    │   ├── AiEngineModal.tsx          # AI engine selection, fallback cascade & copywriting preferences
    │   └── ShopifyDirectSyncModal.tsx # Direct Shopify Admin API push UI & results log
    └── lib/
        ├── localAiRunner.ts           # Image compression, Gemini/Ollama/LM Studio runners & offline heuristic
        ├── shopifyCategories.ts       # Shopify Standard Product Taxonomy reference & search utilities
        ├── shopifyCsvExport.ts        # Shopify Products CSV generator & download helper
        └── zipExporter.ts             # JSZip bundler for renamed images, CSV, JSON & import guide
```

## Notes & Limitations

- **Browser Image Persistence**: Product metadata persists in `localStorage`, but raw uploaded image files live in browser memory (`blob:` URLs). After refreshing the page, re-upload folders if you need to re-analyze images, download the ZIP bundle, or push images to Shopify.
- **CSV Image Import**: Shopify's CSV importer requires publicly accessible HTTP(S) URLs in `Image Src`. For local images, use **Shopify Store Sync** to upload directly as base64 attachments, or upload the renamed files from the ZIP archive to **Shopify Admin > Content > Files** (or a CDN) before importing.
- **REST vs. GraphQL**: Direct Shopify Sync currently creates products via the legacy REST `products.json` endpoint and assigns sales channels via GraphQL `publishablePublish`. Monitor Shopify API deprecation notices if migrating to a public Shopify app.
