# Settings tab, chat turn usage, and universal reasoning effort

| Field | Value |
|---|---|
| Status | completed |
| Owner | Karvit |
| Date | 2026-11-04 |
| Related | [ADR-0005](../../adr/0005-antigravity-provider-ux.md), [dsh-plugin](../../dsh-plugin.md) |

## Objective

Deliver the 10 configurable features to the DeepSeek Harness Web GUI via a new Settings tab, integrate the native Turn Usage token card into the chat turn tail matching the DSH design, and generalize reasoning effort folding for Claude Opus 5.5, Claude Sonnet 5.5, and GPT-OSS 120B.

## Context

1. The model selector listed Claude Opus/Sonnet 5.5 and GPT-OSS 120B as raw suffixed slugs (`claude-sonnet-5-5-low`, etc.) because effort folding was hardcoded to `gemini-*`.
2. Antigravity chat turns lacked the native "Turn usage" card showing total tokens, cache hit rate, uncached/cached input, cache write, and output tokens.
3. Ten core operational settings (permission mode, auto-rotate, desktop relaunch, timeouts, model filter, proxy, forward prompt, live interval, import, export) were restricted to YAML configuration or the CLI without a Web GUI interface.

## Scope

### In scope

- **Universal Effort Folding:** Generalize `groupModels` and `resolveModelTarget` in `catalog.js` and `adapter.js` to fold any model with `-low`, `-medium`, `-high`, `-xhigh`, `-max` suffixes into base models with DSH reasoning effort selection and map back to exact agy slugs.
- **Capacity Downgrade for All Effort Models:** Enable stepped downgrade (High -> Medium -> Low) on 503 capacity for all models with efforts.
- **Turn Usage Card in Chat:** Record token usage in `activity.json` per turn; render the 6-row Turn Usage card in `ActivityCards.tsx` directly above the tool activity trail in `conversation.chat.turnTail`.
- **Runtime Settings Persistence:** Store user-configured settings in `settings.json` under the agy-auth registry folder. Merge them dynamically into the model config and service in the Host.
- **Host Settings & Transfer APIs:** Add `/agy-auth/api/settings`, `/agy-auth/api/export`, and `/agy-auth/api/import`.
- **Navigation Tabs & Settings Tab UI:** Add "Accounts" and "Settings" tabs in `page.tsx`. Create `SettingsTab.tsx` with form controls for permission mode, auto-rotate, desktop relaunch, timeouts, model filters, proxy, forward prompt, and live interval with an explicit "Save Changes" button.
- **Import/Export Dialogs:** Add Export (download JSON backup) and Import (file upload dialog) actions to the GUI.
- **Unit and Integration Verification:** Ensure all tests pass, TypeScript typechecks cleanly, and client bundle builds.

### Out of scope

- Direct modification of `cordis.patch.yml` from the GUI (settings are safely stored in `settings.json`).
- Account pooling or multi-credential concurrency.

## Acceptance criteria

- [x] Claude Opus 5.5, Claude Sonnet 5.5, and GPT-OSS 120B fold into single picker entries with selectable effort.
- [x] Turn Usage card renders on turn tail with token breakdown and fold/collapse support.
- [x] Settings tab renders with all 8 operational controls and persists to `settings.json`.
- [x] Export produces a downloadable JSON backup; Import successfully loads credentials into `agy-auth`.
- [x] `npm --prefix dsh-plugin run typecheck` and `npm --prefix dsh-plugin test` pass with 100% success.
- [x] Built bundle `lib/client.js` is updated.

## Completion

- Commit/tag: not committed (working tree only; awaiting review).
- Verification result: `npm --prefix dsh-plugin run typecheck`, `npm --prefix dsh-plugin test` (60/60 passing), and `npm --prefix dsh-plugin run build` (`lib/client.js` 148.8kb) pass cleanly.
