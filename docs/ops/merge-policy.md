# Merge policy

`capabilities.toml` turns `auto-merge` on. An agent merges the PR it delivers, code included, without waiting for approval when the PR head matches the delivered commit and all CI runs on that head pass, including the pull request workflow. A PR waits for explicit approval while a review finding is left for the owner to decide, when it rewrites an ADR, and when the owner asked to review it before merge. There are no standing file exceptions requiring advance review.

A push to main deploys every site (see [GitHub automation](deployment.md#github-automation)), so the owner sees such a change only once it is live. To end this, set `enabled = false` under `[auto-merge]` in `capabilities.toml`.
