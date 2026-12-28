# Valen Team contributor cards

The [workflow](../../.github/workflows/contributors.yml) discovers all public Valen-Team repositories each day, on pushes to this repository’s `main` branch and on manual runs. It publishes four cards, an avatar cache and the [profile directory](https://github.com/Valen-Team/.github/tree/contributor-cards) on the `contributor-cards` branch.

The directory combines each repository’s GitHub contributors, authors of PRs merged into its default branch and manual credits from `scripts/contributors/people.json` or `tools/contributors/people.json`. It counts each GitHub user ID once and lists every project for that account. Profiles are ordered by number of repositories, then login. Bots and anonymous commits are excluded.

With Node 24 and an authenticated GitHub CLI, run from the repository root.

```sh
node --test scripts/contributors/contributors.test.mjs
node scripts/contributors/generate.mjs
```

Preview the files in `out/contributor-cards/`. Pass `--refresh` to reload cached avatars. If an avatar cannot be fetched, a cached copy is used. With no copy available, the previous cards stay published.

Adapted from [Valen](https://github.com/Valen-Team/Valen/tree/08eb3ff213ae74cf36f56fb9dcf8840a9e6df6a8/scripts/contributors) and [Open Skydive](https://github.com/Valen-Team/open-skydive/tree/636c844ada3c89c6bc8a7d5bc61a6ef0a65cf0fa/tools/contributors).
