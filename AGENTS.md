# AGENTS.md — Guardrails for Our Family Table (`our-family-table`)

## Project Purpose & Database Architecture
**Our Family Table** is a live family heirloom cookbook web application powered directly by the Obsidian vault at `/Users/davidstockman/Documents/Synced/Cookbook/`.
- **Database Source of Truth:** The Obsidian vault (`/Users/davidstockman/Documents/Synced/Cookbook/`) is the live database:
  - `Recipes/*.md`: 27 structured Markdown files with YAML frontmatter (`title`, `category`, `source`, `prep_time`, `cook_time`, `yield`, `kid_favorite`, `tags`, `image`, `photo`) and sections (`## 📸 Photo & Memento` / `## 📸 Recipe Page`, `## 📖 Dad's Story & Memories`, `## 🍳 Ingredients`, `## 👩‍🍳 Instructions`, `## 💡 Notes & Family Tips`). Note: Tolerate optional missing newlines after opening `---` and preserve exact section formatting when writing back.
  - `Tips/*.md`: `Dad's Kitchen Rules & Wisdom.md` and `Kitchen Memories & Photos.md`.
  - `Assets/*.png`: 32+ high-resolution family and dish photos referenced as `Assets/<filename>.png` or `![[Assets/<filename>.png]]`.
- **Two-Way Live Sync:** A local Node/Vite backend middleware or Express API server reads directly from `/Users/davidstockman/Documents/Synced/Cookbook/`, serves images from `/api/assets/<filename>` (mapping to `/Users/davidstockman/Documents/Synced/Cookbook/Assets/<filename>`), and writes edits/new recipes directly back to `/Users/davidstockman/Documents/Synced/Cookbook/Recipes/<filename>.md` while preserving valid Obsidian YAML frontmatter and Markdown structure.

## Permanent Engineering Guardrails
1. **Architecture & Modularity:**
   - Keep UI components (`src/components/`), API/storage hooks (`src/services/` or `src/hooks/`), markdown/frontmatter parsers (`src/utils/` or `server/`), and TypeScript interfaces (`src/types/`) cleanly separated.
   - Avoid monolithic single-file apps; no single component file should exceed 300 lines.
2. **Dependency Discipline:**
   - Approved stack: React 18+, Vite, TypeScript, Tailwind CSS, `lucide-react` for iconography.
   - Use native Node `fs`/`path` inside a Vite plugin middleware (or lightweight Express server) for the two-way Obsidian file & asset API so `npm run dev` and `npm run preview` work seamlessly on a single port (`http://localhost:5173` or `http://localhost:4848`).
   - Do not install bloated UI kits or unrequested heavy packages.
3. **Asset Convention:**
   - Brand assets generated via Gemini live in `public/assets/` and must be referenced as `/assets/logo.png` and `/assets/hero.png`.
   - Obsidian vault images in `/Users/davidstockman/Documents/Synced/Cookbook/Assets/` must be served cleanly via `/api/assets/<filename>` and rendered with aspect-preserving frames (`object-fit: contain` or natural aspect ratio cards) so portrait and square family photos are never awkwardly cropped.
4. **Visual Direction:**
   - **Warm Editorial Heirloom Theme:** Cream archival paper tones (`#FAF6F0`, `#F3ECE1`), deep espresso ink (`#2C221E`), terracotta/burnt-sienna accents (`#B85D3B`), sage herb highlights (`#5A6B53`), editorial serif headings (`Playfair Display` / `Lora` / Georgia fallback), and a toggleable **Dark Kitchen Mode** (high-contrast warm charcoal `#1C1815` for counter/stove readability).
5. **Verification Rule:**
   - `npm run build` (including TypeScript verification) must pass with zero errors before exiting.
   - Include a double-clickable macOS launcher `Open Family Cookbook.command` in the project root (`chmod +x`) that starts the server and opens the local URL in the default browser.
