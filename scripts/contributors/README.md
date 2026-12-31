# Valen Team contributor & star-history cards

The [workflow](../../.github/workflows/contributors.yml) discovers all public Valen-Team repositories each day, on pushes to this repository’s `main` branch and on manual runs. It publishes contributor cards, self-hosted Star History cards, an avatar cache, `star-history.json`, and the [directory README](https://github.com/Valen-Team/.github/tree/contributor-cards) on the `contributor-cards` branch.

## Contributor inclusion rules

- **Code contributors**: GitHub repository contributors, authors of PRs merged into each default branch, and manual credits from `scripts/contributors/people.json` or `tools/contributors/people.json`.
- **Community contributors**: Authors of open PRs and constructive issues (automatically excluding issues closed as `NOT_PLANNED` or labeled `spam`, `invalid`, `duplicate`, or `wontfix`).
- **Exclusions**: Bots, `ghost`, anonymous commits, and any GitHub logins listed in `scripts/contributors/exclude.json` are excluded.
- Each GitHub user ID is counted once and ordered by repository count, then code-before-community, then login.

## Star History

- First run (or `--backfill-stars`) backfills historical daily cumulative counts from stargazer timestamps across all public repositories, highlighting `Valen`, `valen-skydive`, `Roller`, and the organization total.
- Subsequent daily runs preserve historical days and record each day's live `stargazers_count` (reflecting net growth including unstars), plus release milestones for featured repositories.

## Local run

With Node 24 and an authenticated GitHub CLI, run from the repository root:

```sh
node --test scripts/contributors/contributors.test.mjs
node scripts/contributors/generate.mjs
```

Preview files in `out/contributor-cards/`. Pass `--refresh` to reload cached avatars or `--backfill-stars` to rebuild historical star curves.
