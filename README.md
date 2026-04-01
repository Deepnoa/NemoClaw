# NVIDIA NemoClaw: OpenClaw Plugin for OpenShell

<!-- start-badges -->
[![License](https://img.shields.io/badge/License-Apache_2.0-blue)](https://github.com/NVIDIA/NemoClaw/blob/main/LICENSE)
[![Security Policy](https://img.shields.io/badge/Security-Report%20a%20Vulnerability-red)](https://github.com/NVIDIA/NemoClaw/blob/main/SECURITY.md)
[![Project Status](https://img.shields.io/badge/status-alpha-orange)](https://github.com/NVIDIA/NemoClaw/blob/main/docs/about/release-notes.md)
<!-- end-badges -->

NVIDIA NemoClaw is an open source stack that simplifies running [OpenClaw](https://openclaw.ai) always-on assistants safely. It installs the [NVIDIA OpenShell](https://github.com/NVIDIA/OpenShell) runtime, part of [NVIDIA Agent Toolkit](https://docs.nvidia.com/nemo/agent-toolkit/latest), a secure environment for running autonomous agents, with inference routed through [NVIDIA cloud](https://build.nvidia.com).

> **Alpha software**
> 
> NemoClaw is early-stage. Expect rough edges. We are building toward production-ready sandbox orchestration, but the starting point is getting your own environment up and running.
> Interfaces, APIs, and behavior may change without notice as we iterate on the design.
> The project is shared to gather feedback and enable early experimentation, but it
> should not yet be considered production-ready.
> We welcome issues and discussion from the community while the project evolves.

---

## Quick Start

Follow these steps to get started with NemoClaw and your first sandboxed OpenClaw agent.

> [!NOTE]
> NemoClaw currently requires a fresh installation of OpenClaw.

<!-- start-quickstart-guide -->

### Prerequisites

Check the prerequisites before you start to ensure you have the necessary software and hardware to run NemoClaw.

#### Hardware

| Resource | Minimum        | Recommended      |
|----------|----------------|------------------|
| CPU      | 4 vCPU         | 4+ vCPU          |
| RAM      | 8 GB           | 16 GB            |
| Disk     | 20 GB free     | 40 GB free       |

The sandbox image is approximately 2.4 GB compressed. During image push, the Docker daemon, k3s, and the OpenShell gateway run alongside the export pipeline, which buffers decompressed layers in memory. On machines with less than 8 GB of RAM, this combined usage can trigger the OOM killer. If you cannot add memory, configuring at least 8 GB of swap can work around the issue at the cost of slower performance.

#### Software

| Dependency | Version                          |
|------------|----------------------------------|
| Linux      | Ubuntu 22.04 LTS or later |
| Node.js    | 20 or later |
| npm        | 10 or later |
| Docker     | Installed and running |
| [OpenShell](https://github.com/NVIDIA/OpenShell) | Installed |

### Install NemoClaw and Onboard OpenClaw Agent

Download and run the installer script.
The script installs Node.js if it is not already present, then runs the guided onboard wizard to create a sandbox, configure inference, and apply security policies.

```console
$ curl -fsSL https://nvidia.com/nemoclaw.sh | bash
```

When the install completes, a summary confirms the running environment:

```
──────────────────────────────────────────────────
Sandbox      my-assistant (Landlock + seccomp + netns)
Model        nvidia/nemotron-3-super-120b-a12b (NVIDIA Cloud API)
──────────────────────────────────────────────────
Run:         nemoclaw my-assistant connect
Status:      nemoclaw my-assistant status
Logs:        nemoclaw my-assistant logs --follow
──────────────────────────────────────────────────

[INFO]  === Installation complete ===
```

### Chat with the Agent

Connect to the sandbox, then chat with the agent through the TUI or the CLI.

```console
$ nemoclaw my-assistant connect
```

#### OpenClaw TUI

The OpenClaw TUI opens an interactive chat interface. Type a message and press Enter to send it to the agent:

```console
sandbox@my-assistant:~$ openclaw tui
```

Send a test message to the agent and verify you receive a response.

#### OpenClaw CLI

Use the OpenClaw CLI to send a single message and print the response:

```console
sandbox@my-assistant:~$ openclaw agent --agent main --local -m "hello" --session-id test
```

<!-- end-quickstart-guide -->

---

## Sense Remote Tasks

When OpenClaw needs to call the Sense Windows worker over LAN, the root package exposes stable task entrypoints:

```console
$ pnpm sense:summarize -- "Summarize this note."
$ pnpm sense:draft -- "Draft a short follow-up message."
$ pnpm sense:analyze -- "Analyze this text and return key points."
```

These scripts call the Sense worker over HTTP using `X-Sense-Worker-Token` and fall back locally only when the worker is unavailable.

- Required env for remote auth: `SENSE_WORKER_TOKEN`

### Windows Runtime On Sense

The Sense Windows node can run the host-side `nemoclaw` CLI commands for service management, including:

```powershell
node .\bin\nemoclaw.js status
node .\bin\nemoclaw.js start
node .\bin\nemoclaw.js stop
```

#### Required dependencies on Sense Windows

- Node.js 20+
- npm 10+
- Git for Windows
  - `bash.exe` is used internally by the CLI and is auto-detected from the standard Git install path
- `NVIDIA_API_KEY`
  - required for `nemoclaw start`

Optional but recommended:

- `TELEGRAM_BOT_TOKEN`
  - enables the Telegram bridge in `start-services.sh`
- `cloudflared`
  - enables public tunnel creation in `nemoclaw start`

#### What works today on Sense Windows

- `node .\bin\nemoclaw.js help`
- `node .\bin\nemoclaw.js status`
- `node .\bin\nemoclaw.js start`
- `node .\bin\nemoclaw.js stop`
- `sense-worker` async job execution through `future-nemoclaw` with:
  - `task_type=status`
  - `task_type=start`
  - `task_type=stop`

#### What still requires additional runtime

The full sandbox-oriented NemoClaw stack still depends on Linux-oriented runtime components:

- Docker
- OpenShell
- OpenClaw
- the broader sandbox lifecycle commands such as `connect`, sandbox `status`, and container-backed flows

That means the current Sense Windows path is a validated host CLI runtime for service-management commands, not yet the full Linux sandbox runtime.

#### Recommended setup commands on Sense Windows

Set the required environment first:

```powershell
$env:NVIDIA_API_KEY = 'nvapi-...'
```

Optional:

```powershell
$env:TELEGRAM_BOT_TOKEN = '...'
```

Run the host CLI directly:

```powershell
cd C:\Deepnoa\projects\NemoClaw
node .\bin\nemoclaw.js status
node .\bin\nemoclaw.js start
node .\bin\nemoclaw.js stop
```

#### Verify the service script directly

If you need to debug the underlying shell path, run the script with Git Bash explicitly:

```powershell
& 'C:\Program Files\Git\bin\bash.exe' '.\scripts\start-services.sh' --status
& 'C:\Program Files\Git\bin\bash.exe' '.\scripts\start-services.sh'
& 'C:\Program Files\Git\bin\bash.exe' '.\scripts\start-services.sh' --stop
```

#### Verify through sense-worker

Submit an async NemoClaw job:

```powershell
$headers = @{ 'X-Sense-Worker-Token' = $env:SENSE_WORKER_TOKEN }
$body = @{
  task = 'heavy_task'
  input = 'Check NemoClaw status from sense-worker'
  params = @{
    mode = 'nemoclaw_job'
    scope = 'nemoclaw'
    job_profile = 'future-nemoclaw'
    model = 'nemoclaw-minimal'
    task_type = 'status'
    gpu_profile = 'single-gpu-safe'
    timeout_sec = 30
  }
} | ConvertTo-Json -Depth 8

Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8787/execute -Headers $headers -ContentType 'application/json' -Body $body
```

Run the Sense runner:

```powershell
cd C:\Deepnoa\projects\sense-worker
$env:GPU_HEAVY_MAX_PROCESS_COUNT = '64'
.\.venv\Scripts\python.exe .\nemoclaw_runner.py --worker-id sense-gpu-runner --run-once
```

Then inspect the job:

```powershell
Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:8787/jobs/<job_id>"
```

#### Troubleshooting

- `Command failed (exit null): bash ...`
  - Git Bash was not on PATH and could not be resolved
- `NVIDIA API Key required`
  - set `NVIDIA_API_KEY` in the launching shell
- `cloudflared not found`
  - `start` still succeeds, but no public tunnel is created
- `TELEGRAM_BOT_TOKEN not set`
  - `start` still succeeds, but the Telegram bridge is skipped
- `docker`, `openshell`, or `openclaw` not found
  - full sandbox runtime remains unavailable on this Windows node until those components are installed or a WSL2/Linux path is adopted

### WSL2 Full Runtime Plan On Sense

The current Sense Windows setup supports host-side service management, but not the full Linux sandbox runtime. For full NemoClaw runtime support on Sense, the recommended path is:

- Windows host:
  - `sense-worker`
  - `nemoclaw_runner.py`
  - GPU scheduler and admission policy
  - host-side `nemoclaw.js start/status/stop`
- WSL2 distro:
  - Docker runtime
  - OpenShell
  - OpenClaw
  - full NemoClaw sandbox lifecycle such as `connect`, sandbox status, and related Linux-first flows

#### Current state on Sense

Observed on March 31, 2026:

- `wsl --status` works and `Ubuntu` is available as a WSL2 distro
- WSL-side Docker works:
  - `docker version`
  - `docker run hello-world`
  - `docker run --rm --gpus all nvidia/cuda:12.3.1-base-ubuntu22.04 nvidia-smi`
- WSL-side Node works with user-local install:
  - `node --version` -> `v22.22.2`
  - `npm --version` -> `10.9.7`
- OpenShell is installed in WSL userland:
  - `openshell --version` -> `openshell 0.0.16`
- OpenClaw is installed in WSL userland:
  - `openclaw --version` -> `OpenClaw 2026.3.11`
- `node ./bin/nemoclaw.js help` works inside the WSL clone
- `node ./bin/nemoclaw.js status` works inside the WSL clone and shows auxiliary services
- `openshell gateway start --name openshell --gateway-host host.docker.internal --gpu --plaintext --disable-gateway-auth` succeeds
- `openshell status` reports:
  - `Gateway: openshell`
  - `Server: http://host.docker.internal:8080`
  - `Status: Connected`
- `openclaw gateway install --token "<long-random-token>" --port 18789 --runtime node` succeeds
- `systemctl --user status openclaw-gateway.service` shows the service as enabled and running
- `openclaw health` succeeds after gateway config is populated and the service is restarted

The remaining WSL-side blockers are no longer basic tooling. They are now runtime bring-up tasks:

- sandbox / `connect` flows still need gateway/runtime initialization

#### Recommended target layout

- Windows host
  - `C:\Deepnoa\projects\sense-worker`
  - `C:\Deepnoa\projects\NemoClaw`
  - PowerShell launch and monitoring
  - LAN worker API
- WSL distro, for example Ubuntu
  - cloned NemoClaw repo inside Linux filesystem
  - Docker engine via Docker Desktop WSL integration
  - OpenShell and OpenClaw installed in Linux userland

Recommended WSL-side repo path example:

```bash
~/work/NemoClaw
```

#### Next shortest setup path

1. Keep the WSL-side repo in Linux storage, for example `~/NemoClaw`
2. If needed, run the bootstrap helper from the Windows checkout:
   - `bash /mnt/c/Deepnoa/projects/NemoClaw/scripts/setup-wsl-runtime-sense.sh`
3. Verify inside WSL:
   - `docker version`
   - `docker run hello-world`
   - `docker run --rm --gpus all nvidia/cuda:12.3.1-base-ubuntu22.04 nvidia-smi`
4. Validate the WSL-side NemoClaw clone:
   - `node ./bin/nemoclaw.js help`
   - `node ./bin/nemoclaw.js status`
5. Verify OpenShell and OpenClaw:
   - `openshell --version`
   - `openclaw --version`
6. Bring up the OpenClaw gateway and then move on to sandbox-oriented commands

You can bootstrap most of the Ubuntu-side setup with:

```bash
bash /mnt/c/Deepnoa/projects/NemoClaw/scripts/setup-wsl-runtime-sense.sh
```

#### Suggested verification commands

From Windows host:

```powershell
wsl --status
wsl -l -v
docker version
```

From inside WSL after installation:

```bash
docker version
docker ps
node --version
npm --version
openshell --version
openclaw --version
```

#### Main blockers right now

- sandbox / `connect` flows are not validated yet
- no sandboxes have been created yet
- `nemoclaw onboard` and `nemoclaw <name> connect` are not validated yet

#### Why keep Windows host and WSL split

This split matches the current architecture cleanly:

- Windows host stays responsible for GPU scheduling, job queueing, and LAN worker orchestration
- WSL handles Linux-first runtime pieces that NemoClaw expects for full sandbox behavior

That separation minimizes churn in the current `sense-worker` and scheduler stack while enabling a real Linux runtime path on the same machine.

### Post-bootstrap validation sequence

After running the Ubuntu bootstrap script, validate the runtime in phases.

#### Phase 1: Docker and GPU

Run inside WSL Ubuntu:

```bash
docker version
docker run hello-world
docker run --rm --gpus all nvidia/cuda:12.3.1-base-ubuntu22.04 nvidia-smi
```

What success looks like:

- `docker version` prints both client and server sections
- `hello-world` completes successfully
- the CUDA container can see the NVIDIA GPU through `nvidia-smi`

Common blockers:

- Docker Desktop installed but WSL integration disabled
- NVIDIA Container Toolkit not configured
- Docker daemon not started inside WSL

#### Phase 2: NemoClaw CLI

Run inside the WSL NemoClaw repo:

```bash
node ./bin/nemoclaw.js help
node ./bin/nemoclaw.js status
```

What success looks like:

- `help` prints the CLI usage
- `status` returns service state rather than crashing on missing shell/runtime glue

Observed on Sense WSL:

- `node ./bin/nemoclaw.js help` succeeds
- `node ./bin/nemoclaw.js status` succeeds and reports:
  - `telegram-bridge (stopped)`
  - `cloudflared (stopped)`

If `start` is needed at this stage:

```bash
export NVIDIA_API_KEY='nvapi-...'
node ./bin/nemoclaw.js start
node ./bin/nemoclaw.js stop
```

#### Phase 3: OpenShell

Install OpenShell inside WSL:

```bash
bash ./scripts/install-openshell.sh
```

Validate:

```bash
openshell --version
command -v openshell
```

What to look for:

- `openshell --version` returns a version string
- `command -v openshell` points to an expected location such as `/home/<user>/.local/bin/openshell`

Observed on Sense WSL:

- `openshell --version` -> `openshell 0.0.16`
- `openshell gateway start --name openshell --gateway-host host.docker.internal --gpu --plaintext --disable-gateway-auth` succeeds
- `openshell status` reports `Connected`

If it fails:

- check whether the tarball download succeeded
- check whether `/usr/local/bin` is writable or `sudo` was required
- re-run the installer and inspect any `curl` or `install` errors

#### Phase 4: OpenClaw

OpenClaw is required for the full sandbox-oriented runtime path. If it is not already installed by your preferred workflow, validate these minimum checks after installation:

```bash
openclaw --version
command -v openclaw
```

If the CLI supports a lightweight help path, also run:

```bash
openclaw --help
```

Minimum runtime checks:

- the CLI binary is on PATH
- the CLI can start without immediate dependency errors
- any required config or token material is available to the shell environment

Observed on Sense WSL:

- `openclaw --version` succeeds
- `openclaw --help` succeeds
- `openclaw status` succeeds and reports:
  - gateway reachable on `ws://127.0.0.1:18789`
  - gateway service installed and running under systemd user service
  - node service not installed
- `openclaw gateway run --allow-unconfigured --bind loopback --auth token --token ...` works in the foreground
- `openclaw health` succeeds after:
  - `openclaw config set gateway.mode local`
  - `openclaw config set gateway.bind loopback`
  - `openclaw config set gateway.auth.mode token`
  - `openclaw config set gateway.auth.token "<long-random-token>"`
  - `systemctl --user restart openclaw-gateway.service`

If OpenClaw requires auth or local config, confirm those before moving to sandbox commands.

#### Phase 5: Full sandbox path

After Docker, OpenShell, and OpenClaw are all working:

```bash
node ./bin/nemoclaw.js status
node ./bin/nemoclaw.js start
node ./bin/nemoclaw.js stop
openshell sandbox list
```

Then move on to sandbox-oriented commands such as:

- `nemoclaw <name> connect`
- `nemoclaw <name> status`
- `openshell term`

Current state before broader Phase 5 validation on Sense:

- the stable background path is now:
  - `openclaw gateway install --token "<long-random-token>" --port 18789 --runtime node`
  - `systemctl --user restart openclaw-gateway.service`
- the foreground fallback remains:
  - `openclaw gateway run --allow-unconfigured --bind loopback --auth token --token "<token>"`
- `nemoclaw onboard --non-interactive` has completed once in WSL
- `openshell sandbox list` now shows `sense-wsl-agent`
- the remaining validation gap is the interactive `nemoclaw <name> connect` path

#### WSL validation status on Sense (April 1, 2026)

Validated in WSL Ubuntu on Sense:

```bash
openclaw health --json
node ./bin/nemoclaw.js help
node ./bin/nemoclaw.js status
node ./bin/nemoclaw.js onboard --non-interactive
openshell sandbox list
node ./bin/nemoclaw.js list
node ./bin/nemoclaw.js sense-wsl-agent status
```

Observed result:

- `openclaw health --json` returned `"ok": true`
- `nemoclaw onboard --non-interactive` completed with:
  - provider: `ollama-local`
  - model: `gpt-oss:20b`
  - sandbox: `sense-wsl-agent`
- `openshell sandbox list` showed `sense-wsl-agent` in `Ready`
- `node ./bin/nemoclaw.js list` showed `sense-wsl-agent` as the default sandbox

Current WSL-specific caveats on Sense:

- WSL could not see Windows-host Ollama on `localhost:11434` directly.
  - Temporary workaround used for validation: a WSL-local proxy on `127.0.0.1:11434` forwarding to `http://host.docker.internal:11434`
- The upstream `nemoclaw-blueprint/policies/openclaw-sandbox.yaml` used `filesystem_policy.deny`, which OpenShell `0.0.16` rejected.
  - Temporary workaround used for validation: copy the compatibility policy from the Windows repo into the WSL clone before onboarding
- `nemoclaw <name> connect` appears to require a real interactive Ubuntu terminal.
  - Non-interactive Codex execution was not a reliable way to confirm the attach path
  - Run it manually in Ubuntu:

```bash
cd ~/NemoClaw
node ./bin/nemoclaw.js sense-wsl-agent connect
```

If sandbox creation succeeds but the CLI still shows `unknown` model/provider in `nemoclaw list`, verify both:

```bash
cat ~/.nemoclaw/sandboxes.json
node ./bin/nemoclaw.js sense-wsl-agent status
```

The OpenShell sandbox state is authoritative for runtime readiness.

#### Control plane vs runtime plane

Use two separate OpenClaw stacks on the Sense / T550 pair:

- T550 fork OpenClaw
  - control plane
  - manager / routing / bot / workflow logic
  - Deepnoa-specific orchestration
- Sense WSL OpenClaw
  - runtime plane
  - local gateway
  - sandbox lifecycle
  - `connect`
  - local Linux runtime validation

Recommended WSL runtime source layout:

```bash
~/openclaw-runtime
```

Recommended Git layout for the WSL runtime clone:

- clone upstream directly
- keep only one remote at first:
  - `origin = https://github.com/openclaw/openclaw.git`
- do not fork unless the WSL runtime plane actually needs local patches later

Why keep them separate:

- the T550 fork can move fast on orchestration without destabilizing local runtime
- the WSL runtime plane stays close to upstream behavior
- debugging becomes simpler because runtime and control responsibilities are not mixed

Observed WSL runtime clone on Sense:

```bash
cd ~/openclaw-runtime
git branch --show-current
git remote -v
```

Current result:

- branch: `main`
- remote:
  - `origin https://github.com/openclaw/openclaw.git`

#### Clean WSL OpenClaw install on Sense

The runtime-plane verification was done from the clean upstream clone at:

```bash
~/openclaw-runtime
```

Install / build sequence:

```bash
cd ~/openclaw-runtime
pnpm install --frozen-lockfile
pnpm build
npm install -g .
```

Important note:

- WSL may still resolve the Windows-side `openclaw` first if the Windows PATH entries come before the local Node global bin
- the clean Linux binary installed from the upstream clone is:

```bash
/home/fukaz/.nvm/versions/node/v22.22.2/bin/openclaw
```

Use that binary explicitly for runtime-plane verification until your shell PATH is adjusted.

Validated with the clean Linux-side binary:

```bash
/home/fukaz/.nvm/versions/node/v22.22.2/bin/openclaw --version
/home/fukaz/.nvm/versions/node/v22.22.2/bin/openclaw status
/home/fukaz/.nvm/versions/node/v22.22.2/bin/openclaw health --json
```

Observed result:

- `OpenClaw 2026.4.1 (21403a3)`
- `status` succeeded against the existing local gateway
- `health --json` returned `"ok": true`

That means the clean upstream WSL runtime works without importing the T550 fork into Sense.

#### Git Workflow For WSL Runtime Plane

Treat the WSL runtime clone as an upstream-tracking execution repo, not as another long-lived Deepnoa fork.

Repository policy:

- T550 fork OpenClaw = control plane
- Sense WSL OpenClaw upstream clone = runtime plane
- keep `~/openclaw-runtime` close to upstream and avoid runtime-only drift on `main`
- do not commit directly to `main`
- keep `main` clean so it can fast-forward from upstream with `git pull --ff-only origin main`
- if a runtime-side fix is needed, create a local branch first
- only create a fork when the runtime plane needs long-lived Deepnoa-specific patches or an upstream PR target

Suggested branch names:

- `wsl/runtime-fix-YYYYMMDD`
- `wsl/gateway-fix-YYYYMMDD`
- `wsl/sandbox-fix-YYYYMMDD`

How to think about changes:

- throwaway experiment: local branch only, discard after verification
- recurring local workaround: keep it on a local branch and document it in README or an operator memo
- change worth upstreaming: create a fork only when you are ready to maintain the patch or open a PR

Recommended command set:

```bash
# state
cd ~/openclaw-runtime
git status
git branch -vv
git remote -v

# keep runtime main clean
git switch main
git pull --ff-only origin main

# create a local runtime branch when needed
git switch -c wsl/runtime-fix-20260401

# inspect local work
git diff
git log --oneline --decorate --graph -n 10

# save a patch without creating a fork
git format-patch -1 HEAD
git diff > runtime-local-fix.patch
```

When to create a fork:

- the WSL runtime plane needs long-lived Deepnoa-only behavior
- you want to send a PR upstream from the WSL-side changes
- runtime-specific patches are accumulating and local patch files are no longer enough

Until one of those is true, prefer:

- `origin = upstream`
- `main = clean`
- runtime fixes = local branches plus docs/patches

Why split control and runtime planes:

- T550 fork should carry orchestration, routing, manager, and workflow logic
- Sense WSL should stay focused on gateway, sandbox, connect, and local runtime verification
- this keeps upstream sync easy on the runtime node and prevents control-plane policy from leaking into the execution node

#### Recommended WSL-side OpenClaw gateway persistence

Use the systemd user service path on WSL when available.

Install the service:

```bash
openclaw gateway install --token "<long-random-token>" --port 18789 --runtime node
```

Populate minimum config:

```bash
openclaw config set gateway.mode local
openclaw config set gateway.bind loopback
openclaw config set gateway.auth.mode token
openclaw config set gateway.auth.token "<long-random-token>"
```

Restart and verify:

```bash
systemctl --user restart openclaw-gateway.service
systemctl --user status openclaw-gateway.service --no-pager
openclaw health
openclaw status
```

What success looks like:

- `systemctl --user status openclaw-gateway.service` shows `active (running)`
- `openclaw health` returns JSON with `"ok": true`
- `openclaw status` shows:
  - gateway reachable on `ws://127.0.0.1:18789`
  - auth token enabled
  - gateway service installed and running

### OpenShell and OpenClaw verification summary

OpenShell:

- install:
  - `bash ./scripts/install-openshell.sh`
- verify:
  - `openshell --version`
  - `command -v openshell`
- common failure signs:
  - binary not found on PATH
  - download/install permissions error

OpenClaw:

- install:
  - use your Linux-side OpenClaw installation path or the workflow recommended by the OpenClaw project
- verify:
  - `openclaw --version`
  - `command -v openclaw`
  - `openclaw --help` if supported
- minimum config check:
  - ensure required tokens/config are available in the shell before full NemoClaw sandbox use

### Host-side runtime vs WSL full runtime

Host-side runtime on Windows:

- good for `nemoclaw.js help/status/start/stop`
- good for `sense-worker` and `nemoclaw_runner.py`
- does not provide the full Linux sandbox environment

WSL full runtime:

- provides Docker-backed and OpenShell-backed runtime components
- is the right place for sandbox and connect flows
- should be treated as the primary runtime for full NemoClaw behavior on Sense
- Optional worker URL override: `SENSE_WORKER_URL`
- Unauthorized (`401`) does not fall back
- Temporary worker unavailability does fall back for `summarize`, `generate_draft`, and `analyze_text`

### Analyze Task Output

`pnpm sense:analyze` prints JSON text shaped like:

```json
{
  "summary": "Short summary of the input",
  "key_points": ["Point 1", "Point 2", "Point 3"],
  "suggested_next_action": "Ask Sense to expand the strongest key point into a concrete next-step draft.",
  "analysis_style": "default"
}
```

### Fallback Policy

- `summarize`, `generate_draft`, and `analyze_text` all have a local fallback path
- `401 unauthorized` is treated as an auth error and returned immediately
- `5xx`, connection failures, and timeouts fall back locally so the operator keeps a usable path
- Heavy or GPU-prefixed tasks are reserved for future Sense-side expansion and currently return a structured placeholder

---

## How It Works

NemoClaw installs the NVIDIA OpenShell runtime and Nemotron models, then uses a versioned blueprint to create a sandboxed environment where every network request, file access, and inference call is governed by declarative policy. The `nemoclaw` CLI orchestrates the full stack: OpenShell gateway, sandbox, inference provider, and network policy.

| Component        | Role                                                                                      |
|------------------|-------------------------------------------------------------------------------------------|
| **Plugin**       | TypeScript CLI commands for launch, connect, status, and logs.                            |
| **Blueprint**    | Versioned Python artifact that orchestrates sandbox creation, policy, and inference setup. |
| **Sandbox**      | Isolated OpenShell container running OpenClaw with policy-enforced egress and filesystem.  |
| **Inference**    | NVIDIA cloud model calls, routed through the OpenShell gateway, transparent to the agent.  |

The blueprint lifecycle follows four stages: resolve the artifact, verify its digest, plan the resources, and apply through the OpenShell CLI.

When something goes wrong, errors may originate from either NemoClaw or the OpenShell layer underneath. Run `nemoclaw <name> status` for NemoClaw-level health and `openshell sandbox list` to check the underlying sandbox state.

---

## Inference

Inference requests from the agent never leave the sandbox directly. OpenShell intercepts every call and routes it to the NVIDIA cloud provider.

| Provider     | Model                               | Use Case                                       |
|--------------|--------------------------------------|-------------------------------------------------|
| NVIDIA cloud | `nvidia/nemotron-3-super-120b-a12b` | Production. Requires an NVIDIA API key.         |

Get an API key from [build.nvidia.com](https://build.nvidia.com). The `nemoclaw onboard` command prompts for this key during setup.

---

## Protection Layers

The sandbox starts with a strict baseline policy that controls network egress and filesystem access:

| Layer      | What it protects                                    | When it applies             |
|------------|-----------------------------------------------------|-----------------------------|
| Network    | Blocks unauthorized outbound connections.           | Hot-reloadable at runtime.  |
| Filesystem | Prevents reads/writes outside `/sandbox` and `/tmp`.| Locked at sandbox creation. |
| Process    | Blocks privilege escalation and dangerous syscalls. | Locked at sandbox creation. |
| Inference  | Reroutes model API calls to controlled backends.    | Hot-reloadable at runtime.  |

When the agent tries to reach an unlisted host, OpenShell blocks the request and surfaces it in the TUI for operator approval.

---

## Key Commands

### Host commands (`nemoclaw`)

Run these on the host to set up, connect to, and manage sandboxes.

| Command                              | Description                                            |
|--------------------------------------|--------------------------------------------------------|
| `nemoclaw onboard`                  | Interactive setup wizard: gateway, providers, sandbox. |
| `nemoclaw deploy <instance>` (**experimental**)         | Deploy to a remote GPU instance through Brev.          |
| `nemoclaw <name> connect`            | Open an interactive shell inside the sandbox.          |
| `openshell term`                     | Launch the OpenShell TUI for monitoring and approvals. |
| `nemoclaw start` / `stop` / `status` | Manage auxiliary services (Telegram bridge, tunnel).   |

### Plugin commands (`openclaw nemoclaw`)

Run these inside the OpenClaw CLI. These commands are under active development and may not all be functional yet.

| Command                                    | Description                                              |
|--------------------------------------------|----------------------------------------------------------|
| `openclaw nemoclaw launch [--profile ...]` | Bootstrap OpenClaw inside an OpenShell sandbox.          |
| `openclaw nemoclaw status`                 | Show sandbox health, blueprint state, and inference.     |
| `openclaw nemoclaw logs [-f]`              | Stream blueprint execution and sandbox logs.             |

See the full [CLI reference](https://docs.nvidia.com/nemoclaw/latest/reference/commands.md) for all commands, flags, and options.

> **Known limitations:**
> - The `openclaw nemoclaw` plugin commands are under active development. Use the `nemoclaw` host CLI as the primary interface.
> - Setup may require manual workarounds on some platforms. File an issue if you encounter blockers.

---

## Learn More

Refer to the documentation for more information on NemoClaw.

- [Overview](https://docs.nvidia.com/nemoclaw/latest/about/overview.html): what NemoClaw does and how it fits together
- [How It Works](https://docs.nvidia.com/nemoclaw/latest/about/how-it-works.html): plugin, blueprint, and sandbox lifecycle
- [Architecture](https://docs.nvidia.com/nemoclaw/latest/reference/architecture.html): plugin structure, blueprint lifecycle, and sandbox environment
- [Inference Profiles](https://docs.nvidia.com/nemoclaw/latest/reference/inference-profiles.html): NVIDIA cloud inference configuration
- [Network Policies](https://docs.nvidia.com/nemoclaw/latest/reference/network-policies.html): egress control and policy customization
- [CLI Commands](https://docs.nvidia.com/nemoclaw/latest/reference/commands.html): full command reference

## License

This project is licensed under the [Apache License 2.0](LICENSE).
