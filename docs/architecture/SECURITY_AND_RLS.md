# 🔒 Security & Row-Level Security (RLS)

Defines trust boundaries, Supabase Row-Level Security (RLS) policies, and workstation device provisioning for **NGInternet**.

---

## 1. Trust Boundaries

1. **C++ Workstation Agent (`client/`) — Untrusted Edge:**
   - Players have physical access to workstations and may attempt network tampering, MAC spoofing, or memory inspection.
   - Workstations NEVER connect directly to PostgreSQL or PostgREST and NEVER hold `ANON_KEY` or `SERVICE_ROLE_KEY`.
   - All messages from workstations are treated as untrusted requests to be validated by the Rust Core Server.
2. **Next.js Cashier App (`web/`) — Authenticated Staff Client:**
   - Cashiers and admins authenticate via Supabase Auth (GoTrue).
   - Browser bundles (`NEXT_PUBLIC_*`) only use the public `ANON_KEY` (or publishable key) and must NEVER contain `SERVICE_ROLE_KEY`.
   - Read queries and Realtime subscriptions are scoped by RLS; sensitive state mutations (top-ups, unlocking machines, transfers) go through the **Rust Control API**, where Rust validates the staff JWT and records audit logs.
3. **Rust Core Server (`server/`) — Trusted LAN Core:**
   - Runs on the secured management server and connects to PostgreSQL over the local Docker/host network.

---

## 2. Supabase Row-Level Security (RLS) Standards

- **Enable RLS everywhere:** Every table in the exposed `public` schema must run:
  ```sql
  ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
  ```
- **Never authorize using `user_metadata`:** `raw_user_meta_data` can be modified by end users. Store staff roles (`admin`, `cashier`) and `branch_id` in `app_metadata` or an admin-managed `staff_profiles` table.
- **Avoid deprecated `auth.role()`:** Use explicit `TO authenticated` clauses combined with ownership/role predicates in `USING (...)` and `WITH CHECK (...)`.
- **Safe views:** Any reporting view exposed to Next.js must use `WITH (security_invoker = true)` so it respects the caller's RLS policies.
- **Restrict direct balance writes:** Revoke direct `INSERT`/`UPDATE`/`DELETE` privileges on `wallet_transactions` and `members` balance columns from `anon` and `authenticated`; allow mutations only via controlled server roles / locked-down RPCs.

---

## 3. Workstation Device Provisioning

Because local SSDs do not reset via virtual-disk images, newly installed workstations follow a secure pairing flow:
1. A cashier enables **"Allow New Machine Pairing"** in the Next.js Admin UI (time-limited window, e.g., 5–10 minutes).
2. On first boot, the C++ Agent sends a pairing request containing `mac_address`, `hw_uuid` (SMBIOS UUID), and a suggested hostname.
3. The cashier assigns and approves the request to a machine slot (e.g., `MAY-01`).
4. The Rust Core Server generates a 256-bit random `device_token`, stores its **SHA-256 hash** (`token_hash`) in `machines`, and returns the plaintext token once.
5. The C++ Agent protects the token locally using **Windows DPAPI** (`CryptProtectData` with machine scope) and presents it on every subsequent TLS WebSocket connection.
6. If `hw_uuid` changes unexpectedly or the same token connects concurrently from another address, the Rust Server rejects unlock requests and alerts the cashier console.
