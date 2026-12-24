# Git quick sheet

Branch `main`; everyone works on it (docs/project/collaboration.md). The remote and how to
authenticate: docs/project/collaboration.md#the-remote. Author for this repo: `git config user.name` / `user.email`.

## The usual round

```bash
pnpm sync                         # pull --rebase (autostash), install if needed, regenerate
git status                        # what changed
git add <paths>                   # or -A after reading the status
git commit -m "feat(M0.A1): the world and the fixed step"
pnpm sync && git push             # the pre-push hook checks what changed
```

A push the hook refuses: fix what it names and push again; never `--no-verify`.

Message style: `type(<card id or area>): subject` — `feat`, `fix`, `docs`, `refactor`, `test`,
`chore`. The card id in the scope lets the board see activity on a claim.

## Fixes

```bash
git restore --staged <file>       # unstage, keep the change
git commit --amend                # only before pushing
git reset --soft HEAD~1           # undo the last commit, keep its changes (only before pushing)
git rebase --abort                # back out of a stuck sync
SKIP_VERIFY=1 git push            # skip the hook once (say why in the next commit)
```

Never `git push --force` to main. Never commit `.env`, `draft/` or generated files.
