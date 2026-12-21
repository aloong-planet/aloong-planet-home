# ADR-0003: AI Daily runs on Cloudflare independently of the local newsroom

- Status: Accepted (2026-12-20)

## Context

Readers need the latest AI news on the personal site even when the owner's computer is offline.
Search crawlers and visitors need stable article addresses with readable HTML.
The public site and the owner's private editorial workspace have separate publication boundaries.

## Options

1. **Run the publisher and serve published editions on Cloudflare.**
2. Push articles from the local workspace. This requires the owner's machine to be available and a bridge between private drafts and the site.
3. Run the publisher in a scheduled GitHub Actions workflow. Publication would depend on a second scheduler and a way to write to Cloudflare from outside the account.
4. Deploy the site for each issue. A completed issue would have to wait for a site build and deployment.
5. Generate when a visitor requests a page. A read could then trigger model costs and different readers could receive different accounts of the same event.

## Decision

We choose option 1. The scheduled publisher uses Workers AI and stores editions in a dedicated D1 database.
The existing Pages site reads published editions and serves their content in the HTML response.
The local newsroom, Nebula, supplies an editorial reference and has no runtime connection to the publisher.

## Consequences

- Positive: Publishing an issue requires neither a site deployment nor access to the private workstation.
- Positive: A visitor can read a published edition during a model outage when its stored content is available.
- Negative: Pages that read editions depend on Cloudflare's runtime and database availability. A failed edition read must leave the rest of the homepage usable.
- Negative: Automated publication can expose an inaccurate summary before the owner sees it. Links allow readers to inspect the evidence, but a valid link alone cannot establish the claim.
- Negative: Model requests count toward the account's allowance, including calls made from a development environment. Additional usage can cost money on a paid plan.
- Negative: Source outages can narrow coverage, and the model can produce structurally valid output in the wrong language. A rejected draft leaves the previous issue in place.
- Negative: Not yet verified: the production CPU cost of a complete successful scheduled publication and consistent bilingual quality across different news windows.
- Neutral: The publisher has a separate deployment lifecycle from the website.

## Sources

- [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Cloudflare CPU limits for scheduled handlers](https://developers.cloudflare.com/workers/platform/limits/)
- [Local use of Workers AI](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/)
- [Workers AI usage and pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
