# AGENTS.md

This repository is operated from a fork-based workflow on Windows with PowerShell.

## Workspace

- Repository path: `C:\Deepnoa\projects\NemoClaw`
- Shell: PowerShell
- Preferred Git executable: `C:\Program Files\Git\cmd\git.exe`

## Git Remotes

- `origin` must point to the personal fork: `https://github.com/Deepnoa/NemoClaw.git`
- `upstream` must point to the source repository: `https://github.com/NVIDIA/NemoClaw.git`
- Do not change `origin` to the upstream repository.
- Do not remove `upstream`.

## Safe Git Rules

- Never run destructive commands unless the user explicitly asks for them.
- Do not run `git reset --hard`.
- Do not run force pushes such as `git push --force` or `git push --force-with-lease`.
- Do not delete existing directories to resolve setup issues.
- Before changing remotes or branch tracking, inspect the current state with `git remote -v`, `git branch -vv`, and `git status`.

## Branching Workflow

- Keep `main` aligned with `upstream/main`.
- Create feature branches from `main`.
- Use the `codex/` prefix for Codex-created branches, for example `codex/fix-doc-link`.
- Push feature branches to `origin`.
- Open pull requests from the fork branch to the upstream repository unless the user requests otherwise.

## Sync Workflow

Use this flow to sync safely:

```powershell
& 'C:\Program Files\Git\cmd\git.exe' fetch upstream
& 'C:\Program Files\Git\cmd\git.exe' switch main
& 'C:\Program Files\Git\cmd\git.exe' merge --ff-only upstream/main
& 'C:\Program Files\Git\cmd\git.exe' push origin main
```

If a fast-forward merge is not possible, stop and confirm with the user before doing anything else.

## Before Pushing

- Confirm the current branch with `git branch --show-current`.
- Confirm the working tree with `git status`.
- Confirm the push target with `git remote -v`.
- Push to `origin`, not `upstream`.

## Local Skills

- Repo-local skills live under `.agents\skills`.
- Check those skills when a task clearly matches them.
