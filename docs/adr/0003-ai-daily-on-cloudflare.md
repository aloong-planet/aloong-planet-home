# ADR-0003: Nebula delivers completed AI Daily issues to Cloudflare Pages and D1

- Status: Accepted (2026-12-21)

## Context

The owner chooses when to generate and may revise an issue several times in a day.
Visitors and search crawlers need stable addresses with readable HTML even while the owner's computer is offline.
The editorial workspace also holds private material and drafts for other platforms.

## Options

1. **Send signed issues from Nebula to Pages and keep published editions in D1.**
2. Schedule a publisher on Cloudflare. A separate generation run would bypass the owner's selection and timing and consume cloud inference resources.
3. Run the publisher in a scheduled GitHub Actions workflow. Publication would depend on a second scheduler and a way to write to Cloudflare from outside the account.
4. Deploy the site for each issue. A completed issue would have to wait for a site build and deployment.
5. Generate when a visitor requests a page. A read could then trigger model costs and different readers could receive different accounts of the same event.

## Decision

We choose option 1. Nebula owns generation and sends only public content to the existing Pages application.
Pages authenticates the sender, stores editions in a dedicated D1 database and serves their content in HTML.

## Consequences

- Positive: A new issue or revision reaches readers without a site deployment. The owner controls when model work occurs.
- Positive: A visitor can read a published edition during a model outage when its stored content is available.
- Negative: Pages that read editions depend on Cloudflare's runtime and database availability. A failed edition read must leave the rest of the homepage usable.
- Negative: Automated publication can expose an inaccurate summary before the owner sees it. Links allow readers to inspect the evidence, but a valid link alone cannot establish the claim.
- Negative: The workstation must generate and deliver new content. Local model requests can incur charges, and while the sender is offline readers see the last accepted edition.
- Negative: Source outages can narrow coverage, and the model can produce structurally valid output in the wrong language. A rejected draft leaves the previous issue in place.
- Negative: A compromised publishing key permits unauthorized changes. The sender and receiver need coordinated key rotation and a single ordered stream of edits.
- Negative: Not yet verified: production delivery through the authenticated endpoint and consistent bilingual quality across different news windows.
- Neutral: Local issue numbers and public issue numbers have independent histories.

## Sources

- [Publication and public data contracts](../specs/ai-daily.md)
- [Deployment and recovery](../ops/ai-daily.md)
- [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Workers AI usage and pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
