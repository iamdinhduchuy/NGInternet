# 🐳 Infrastructure Documentation

Self-hosted infrastructure guides for **NGInternet**, focused on running **Supabase Self-Hosted** via a clean git submodule on the cafe LAN server.

## 📚 Contents

| Document | Summary |
|---|---|
| [**`SUPABASE_SUBMODULE.md`**](SUPABASE_SUBMODULE.md) | How to attach `supabase/supabase` as a git submodule at `infra/supabase/`, keep customizations isolated in `infra/supabase-override/`, manage `.env` secrets, and automate PostgreSQL backups. |

## 🔗 Related Links

- Repository invariants for submodules and secrets: [`AGENTS.md`](../../AGENTS.md)
- PostgreSQL schema and migrations design: [`docs/architecture/DATABASE_DESIGN.md`](../architecture/DATABASE_DESIGN.md)
