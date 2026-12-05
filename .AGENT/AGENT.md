# AGENTS.md — AURA-PRINT (Antigravity Optimized)

> **Always-on budget:** This file targets ~2,000 tokens. Everything not here lives in `.agents/rules/` with `trigger: model_decision` or `trigger: glob` so the agent only pays for it when relevant.

## 1. Hard Ignore List

**NEVER read, search, or scan these paths.** They are large, binary, or auto-generated.

- `node_modules/`, `dist/`, `.wrangler/`, `.git/`, `src-tauri/target/`
- Lockfiles: `package-lock.json`, `src-tauri/Cargo.lock`, `worker-configuration.d.ts`
- Binaries, icons, and assets: `src-tauri/bin/`, `src-tauri/icons/`, `public/`, `fixup/`
- Logs and maps: `consolerrors.md`, `fixes.md`, `*.png`, `*.exe`, `*.map`

**Exception:** Only open the ignored files if the user **explicitly names them** in the prompt.

## 2. Reading Protocol

- **Symbol-first, not file-first.** For large files (`src/App.tsx`, `src/CustomerUploadPortal.tsx`, `src/AdminPanel.tsx`, `worker/index.ts`, `src-tauri/src/main.rs`), run `rg -n "<symbol>" <file>` first. Read **only ±40 lines** around the match.
- **Never re-read** a file already in context unless it has been modified.
- **Batch independent reads and edits** in a single turn. Every extra turn re-sends the entire conversation history.

## 3. Editing & Scope

- **Surgical diffs only.** Edit the exact lines needed. Never reformat, rewrite, or comment untouched code.
- **Scope lock:** Do not touch `src-tauri/` for web/UI tasks. Do not touch `worker/` unless the task is explicitly API/DB work.
- **Never paste full file contents** into chat replies.

## 4. Verification (Capped Output)

Batch all edits first. Run **one** scoped check at the end.

| Scope | Command | Output cap |
|---|---|---|
| Web (TypeScript) | `npx tsc --noEmit` | `\| head -n 35` |
| Web (build, only if needed) | `npm run build` | `\| tail -n 25` |
| Worker | `npx tsc -p worker/tsconfig.json --noEmit` | `\| head -n 35` |
| Tauri/Rust (only if `src-tauri/` changed) | `cargo check --manifest-path src-tauri/Cargo.toml --quiet` | `\| head -n 35` |

**2-Strike Rule:** If the same error fails twice, **stop immediately**. Print ≤10 lines of the error and ask the user. Do not retry in a loop.

## 5. Reply Format

≤5 bullets: `file`: 1-line change + 1-line check result. Zero preambles, zero tutorials, zero apologies.

## 6. Where Everything Else Lives

Do **not** expand this file with repo maps, stack descriptions, or long behavioral essays. Use these on-demand rules instead:

- **`.agents/rules/repo-map.md`** — `trigger: model_decision`, `description: "Load when you need to locate files or understand the AURA-PRINT repo structure."`
- **`.agents/rules/frontend.md`** — `trigger: glob`, `globs: "src/**/*.tsx, src/**/*.ts"`, React/Vite/Tailwind/Radix conventions.
- **`.agents/rules/worker.md`** — `trigger: glob`, `globs: "worker/**/*.ts, wrangler.jsonc, migrations/**"`, Cloudflare Worker and D1 conventions.
- **`.agents/rules/tauri.md`** — `trigger: glob`, `globs: "src-tauri/**/*.rs, src-tauri/**/*.json"`, Rust/Tauri bridge conventions.
- **`.agents/rules/verification.md`** — `trigger: model_decision`, `description: "Load when the user asks for a build check, type check, or full verification workflow."`