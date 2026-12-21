# Remove the unattended agy permission bypass

| Field | Value |
|---|---|
| Status | completed |
| Owner | Karvit |
| Date | 2026-12-21 |
| Related | [ADR-0006](../../adr/0006-remove-agy-permission-bypass.md), [dsh-plugin](../../dsh-plugin.md) |

## Objective

Stop the Antigravity model provider from launching agy with `--dangerously-skip-permissions`, and remove the unattended `skip` mode from plugin configuration, persisted settings, and the Settings UI.

## Context

A runtime finding showed the provider spawning `agy` with `--dangerously-skip-permissions`. The default `model.permissionMode` was `skip`, and the test fixture exercised it, so every agy model run auto-approved file and shell tools outside DSH approval and sandboxing. The owner asked to turn this off.

## Scope

### In scope

- Remove `skip` from model config, persisted settings, and the Settings tab; default to `plan`.
- Coerce a stale stored `skip` to `plan`.
- Regression tests for config, adapter argv, settings migration, and the settings API.
- Update docs, ADR, and repository guardrails.

### Out of scope

- Changing agy's own permission behavior or adding DSH approvals for agy tools.
- Changing CLI credential handling.

## Expected paths

- `dsh-plugin/src/model/config.js`
- `dsh-plugin/src/settings.js`
- `dsh-plugin/src/client/SettingsTab.tsx`
- `dsh-plugin/test/*.test.mjs`
- `docs/`, `AGENTS.md`, `CHANGELOG.md`

## Risks

- Users who relied on unattended approval lose automatic file and shell tool execution. They must choose `accept-edits` or run agy outside the provider.
- Existing settings containing `skip` are silently coerced to `plan`.

## Acceptance criteria

- [x] No plugin code path emits `--dangerously-skip-permissions`.
- [x] Default and stored settings use `plan`; `skip` is rejected.
- [x] The Settings UI no longer offers `skip`.
- [x] Docs, ADR, and `AGENTS.md` describe the new policy.
- [x] Plugin typecheck, tests, and build pass.
- [ ] Repository harness passes — not run: `make` and `go` are not on PATH on this host.

## Verification plan

```shell
npm --prefix dsh-plugin run typecheck
npm --prefix dsh-plugin test
npm --prefix dsh-plugin run build
make verify
```

## Rollback

Revert the change. No credentials or account data are migrated; a stored `permissionMode` value other than `skip` is preserved.

## Decision log

| Date | Decision | Rationale |
|---|---|---|
| 2026-12-21 | Remove `skip` instead of only changing the default | The owner asked to turn off the flagged command line; stale values must not keep the bypass alive. |

## Completion

- Commit/tag: not committed (working tree only).
- Verification result: `npm --prefix dsh-plugin run typecheck` passed; `npm --prefix dsh-plugin test` passed (62/62); `npm --prefix dsh-plugin run build` passed (`lib/client.js` 148.6kb). The Go harness was not run because `make` and `go` are not available on PATH on this Windows host.
- Residual risk: the repository docs/version harness checks were not run here; agy tools remain outside DSH approvals in `accept-edits` mode.
