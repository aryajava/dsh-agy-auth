# ADR-0006: Remove the unattended permission bypass from the Antigravity model provider

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decision makers:** fikrilal
- **Related:** [ADR-0004](0004-antigravity-model-provider.md), [dsh-plugin](../dsh-plugin.md)

## Context

ADR-0004 decision 5 made `--dangerously-skip-permissions` the model provider's default so agy could use its file and shell tools unattended. A runtime finding showed the provider launching agy with that flag, including from the test fixture that exercised the default. The bypass auto-approves every agy tool request outside DSH approval and DSH sandboxing, and the owner asked to turn it off.

## Decision

1. The Antigravity model provider never passes `--dangerously-skip-permissions`.
2. The supported permission modes are `plan` and `accept-edits`; the `skip` mode is removed from model configuration, persisted settings, and the Settings tab.
3. `plan` is the default for main and auxiliary runs.
4. A stored `permissionMode: "skip"` is treated as `plan` on load, so an existing settings file cannot keep the bypass alive.
5. Tests assert that a configured `skip` produces `--mode plan` and no bypass flag.

## Consequences

- The plugin no longer auto-approves agy tools; users who need file edits choose `accept-edits`, and agy may deny tools it cannot approve in headless mode.
- The plugin cannot present the provider as an unattended coding agent; agy tools remain outside DSH approvals.
- Configuration written for the removed `skip` mode silently falls back to `plan` instead of enabling the bypass.
