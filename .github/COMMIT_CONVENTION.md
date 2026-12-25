# Commit Message Convention

This guide helps maintain a clean, clear, and easy-to-track git history across infrastructure, Rust backend, Next.js frontend, and C++ workstation agent.

## 1. Commit Message Structure

```text
<prefix>(<scope>): <commit title>

[Detailed description / body for important updates]
```

The `(<scope>)` part is optional but strongly encouraged, e.g.:
- `infra(supabase)`: submodule & docker override changes
- `db(migrations)`: Postgres schema, indexes, RLS, RPC functions
- `feat(server)`: Rust Core Server features
- `feat(web)`: Next.js Cashier & Admin app features
- `feat(client)`: C++ workstation agent features
- `docs(arch)`: documentation updates

### Allowed Prefixes

* `feat`: Add a new feature
* `fix`: Bug fix
* `docs`: Documentation updates
* `style`: Formatting/lint-only changes (no production behavior change)
* `refactor`: Refactoring production code without changing behavior
* `perf`: Performance improvements
* `test`: Adding or updating tests
* `build`: Build system, Cargo, npm, CMake, or Docker Compose changes
* `ci`: CI workflow changes (`.github/workflows/`)
* `infra`: Infrastructure, submodule pins, or deployment setup
* `chore`: Maintenance tasks, dependency updates, gitignore tweaks
* `release`: Cutting a release or version bump

`wip` commits should be squashed or reworded before merging to the main branch.

## 2. Key Rules

1. **Title Length**: Keep the first line at or under **72 characters**.
2. **Body for Important Changes**: Leave a blank line between title and body; explain *why* and any breaking schema/protocol impact.
3. **No Co-Author Trailers**: Do **not** add `Co-Authored-By:` or `Generated-By:` trailers to commit messages. The git author is the sole attribution.
