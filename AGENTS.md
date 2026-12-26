# SlackLite Engineering & Clean Code Rules

Follow these standards on every change in this repository.

## 1. Tooling & Runtime
- **JS/TS package manager:** Use **`bun`** exclusively (`bun install`, `bun add`, `bun run`, `bun test`). Never use `npm`, `npx`, `yarn`, or `pnpm`.
- **Desktop stack:** Tauri 2 + Rust backend (`apps/desktop/src-tauri`) + React 19.3+ / TypeScript / Tailwind CSS v4 / Zustand (`immer`) / TanStack Query / TanStack Form / Zod frontend (`apps/desktop/src`).
- **State boundary (Hybrid):** Use **Zustand** (with `immer` / `runOptimisticMutation`) for core live chat timeline, RTM WebSocket events, sidebar navigation, and UI state; use **`@tanstack/react-query`** (`useQuery` / `useMutation` via `@/lib/queryClient`) for panel/tab CRUD data (scheduled/sent messages, bookmarks, members, Slack Connect invites) so components don't duplicate manual `useEffect` fetch/loading boilerplate.
- **Forms & validation:** Use `@tanstack/react-form` (`useForm`) with `zod` schemas (Standard Schema v1) for all user-input forms instead of scattered field `useState` hooks and ad-hoc manual validation.
- **React state & Activity:** Group related component state into cohesive state objects or discriminated unions (avoid 5+ fragmented `useState` calls for one UI workflow). Use React 19's `<Activity mode={visible ? "visible" : "hidden"}>` for toggleable panels/sub-views whose DOM & state should persist when hidden instead of unmounting/remounting or manual `hidden` CSS hacks.
- **Shared IPC contracts:** Keep all Tauri IPC DTOs synchronized in `packages/shared-types/src/index.ts` and `apps/desktop/src-tauri/src/models.rs`.

## 2. Clean Code & Anti-God-File Discipline
- **Single responsibility per file:** One cohesive concern per file. Never dump unrelated concerns (state + API + UI + parsing) into one file.
- **File-size budgets:**
  - Frontend components, hooks, slices, and utilities: target **≤ 180 lines** (hard ceiling **250 lines**). Split into focused subcomponents, hooks, or modules before exceeding this limit.
  - Rust modules: target **≤ 250 lines** (hard ceiling **350 lines**). Split parsers, DB repositories, crypto, and orchestration into dedicated submodules.
- **Zustand store convention:** Keep `src/stores/useAppStore.ts` as a thin slice composer only; put domain state and actions in `src/stores/slices/*Slice.ts`.
- **Keyboard shortcuts:** Always use the shared `@/lib/keyboard` helpers (`KEYS`, `defineCommand`, `createNumberShortcutBindings`, `formatShortcut`) and `@/hooks/useKeyListener` (`useKeyListener`, `useKeyBindings` with `targetRef` for element-scoped keys). Never attach raw `window.addEventListener("keydown", ...)` or inline `onKeyDown` handlers in JSX.
- **Async Rust IPC wrapper:** Route every Tauri command through `tauriApi` (`invokeRust` in `src/services/tauri.ts`) and manage lifecycle (`idle -> loading -> success | error`), timeouts, cancellation, and concurrency (`latest` / `drop` / `queue` / `parallel`) via `@/lib/asyncState` (`runAsyncAction`, `cancelAsyncActions`) or `@/hooks/useAsyncAction` (`useAsyncAction`, `useActiveIpcCount`).
- **Theme tokens only:** Never hardcode raw hex colors in feature components. Always use semantic CSS custom properties (`var(--sl-*)`) defined in `src/theme/`.

## 3. Security & Privacy Invariants
- **No cloud backend:** Network traffic goes directly to `https://*.slack.com`.
- **No secrets in React or SQLite:** Never return `xoxc-` tokens, `d` cookies, or `Cookie` headers through Tauri commands or store them in SQLite.
- **No secrets in logs:** Credential structs must keep redacted `Debug` and `ZeroizeOnDrop`.
- **Explicit user consent:** Browser profile import must enforce `consent_granted == true` in Rust.
- **Storage mode:** Release builds must always use OS Keychain (`CredentialStore::system_keychain()`); the `0600` local dev file is strictly limited to `cfg!(debug_assertions)`.

## 4. Verification Before Finishing
Always verify in cheapest-to-broadest order:
1. `bun test`
2. `bun run typecheck`
3. `bun run build:web`
4. `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml`
5. Confirm no modified file became a god file (`wc -l`).
6. For UI features, run automated headless Chromium UAT and capture + show screenshot evidence of the new UI before finishing.
