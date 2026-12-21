# Antigravity Account Manager and Model Provider

Manages multiple Google Antigravity accounts by swapping the single credential used by the Antigravity CLI and Desktop, and exposes Antigravity models and account operations inside DeepSeek Harness.

## Language

### Credentials and Accounts

**Live Credential**:
The single active credential currently installed where the Antigravity CLI and Desktop read it.
_Avoid_: Active snapshot, current token, session token

**Account Snapshot**:
A stored copy of an account's credential and identity metadata managed in the registry so it can be swapped in as the Live Credential.
_Avoid_: Profile, backup, saved session

**Quota Group**:
A model-family rate-limit pool with its own five-hour and weekly remaining allowances and reset times.
_Avoid_: Usage bucket, token usage, billing tier

### Model Execution

**Model Run**:
A single headless Antigravity agent execution spawned to fulfill one chat turn, identified by its process metadata, target model, conversation, and lifecycle state.
_Avoid_: CLI process, CLI invocation, background daemon

**CLI Invocation**:
A short-lived execution of the account manager CLI to read or mutate Account Snapshots, the Live Credential, or Quota Groups.
_Avoid_: Model Run, tool call, shell command

**Tool Step**:
A single native tool action executed by the Antigravity agent inside a Model Run, such as running a shell command or reading a file.
_Avoid_: DSH tool call, CLI process, sub-process

**Activity Trail**:
The chronological sequence of Tool Steps and process telemetry recorded for one Model Run and displayed under its chat turn.
_Avoid_: Tool log, process monitor, reasoning block

**Session Binding**:
The association between a host chat session and a continuing Antigravity conversation across turns of the same model family.
_Avoid_: Session state, conversation cache, account binding
