# Coding Convention

This guide keeps the codebase clean, safe, and readable across Rust, Next.js (TypeScript), PostgreSQL SQL, and C++. It complements [`COMMIT_CONVENTION.md`](COMMIT_CONVENTION.md).

## 1. Comments: write less, mean more

**Core principle: code explains _what_, comments explain _why_.** Prefer self-documenting names and small, single-purpose functions over comments that narrate obvious behavior.

### Do NOT write inline comments that restate the code

```rust
// Bad — narrates what the code already says
let mut count = 0; // initialize count to zero
count += 1;        // increment count
```

```rust
// Good — no comment needed
let mut count = 0;
count += 1;
```

### DO write comments when they carry non-obvious information

Reserve comments for facts the reader cannot infer from the code alone:
- **Financial & Concurrency Invariants** — why `SELECT ... FOR UPDATE` is acquired in a specific order to avoid deadlocks, or why bonus balance is deducted before main balance.
- **OS / Win32 Lifecycle Hazards (C++)** — why a service waits on a specific session handle, or why an API call needs privilege isolation.
- **Protocol / Timing Rationale** — why heartbeat timeout is 25s while billing flush interval is 60s.
- **Warnings** — thread-safety constraints, crash-recovery assumptions, or intentional deviations from defaults.

## 2. Allowed comment forms

- **Section headers** to group related members: `// --- Billing State ---`.
- **Doc comments** (`///` in Rust, `/** ... */` in TS/C++, `COMMENT ON` in SQL) for public APIs, protocol messages, RPC functions, and non-trivial structs.
- **`TODO(scope):` / `FIXME:`** markers are allowed only if actionable and tied to a tracked step; remove temporary debug comments before committing.

## 3. Language-Specific Standards

### PostgreSQL / Supabase SQL
- Always store monetary values in `bigint` (exact VNĐ integer) — never `float`, `real`, or `double precision`.
- Always use `timestamptz` (never bare `timestamp`).
- Every table in `public` must have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
- Never use `user_metadata` for authorization checks; use `app_metadata` or dedicated staff role tables.
- Prefer explicit `SECURITY INVOKER` on functions and `WITH (security_invoker = true)` on views. Only use `SECURITY DEFINER` when strictly required (e.g., locked-down internal ledger RPCs), with `SET search_path = public, pg_temp` and explicit role checks.

### Rust (`server/`)
- Format with `cargo fmt` and enforce `cargo clippy --all-targets -- -D warnings`.
- Never use `.unwrap()` or `.expect()` in request handlers, WebSocket loops, or billing ticks; propagate errors cleanly with `thiserror` / `anyhow` and structured `tracing` logs.
- Keep shared wire messages in `crates/protocol` so server and test harnesses never drift.

### Next.js / TypeScript (`web/`)
- Two-space indentation, single quotes, semicolons consistent with project Prettier/ESLint config.
- Strict TypeScript (`strict: true`); validate external/API payloads with Zod schemas.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` variables or client bundles.
- Use PascalCase for React component files and `useCamelCase` for custom hooks.

### C++ (`client/`, future phase)
- Follow [`.clang-format`](../.clang-format): Google-based style, 2-space indent, `ColumnLimit: 0`, attached braces, left pointer alignment (`void* ptr`), `NamespaceIndentation: All`.
- Run `clang-format -i --style=file <files>` before committing C++ changes.

## 4. Keep it tidy

- No commented-out dead code in commits; git history is the archive.
- Keep comments and `docs/` in sync with the code they describe.
- Write all code comments and repository documentation (`docs/`, `README.md`, specifications) in **English**, using clear, concise technical prose.
