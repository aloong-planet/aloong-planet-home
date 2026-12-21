# When a bilingual issue fails validation

The first scheduled run found reports and completed inference. The publisher rejected the result before writing an edition. The log recorded the date, outcome, source results and selection count. It omitted the rejected field and reason, so the exact cause of that rejection remains unknown.

## What the replay established

Workers AI can return the expected object shape with an English field name in the Chinese title, or romanized text in Chinese fields. Schema-constrained generation produced both failures in separate runs. With the same reports and field instructions, requesting plain JSON yielded Han text that passed the publisher's checks. This comparison establishes a reproducible failure mode. It cannot recover the original response or guarantee future editorial quality.

The existing tests supplied fluent bilingual copy for successful model calls. They exercised malformed drafts separately and missed how the request format affected real output. A generic rejection hid the difference between a language failure and an invalid citation.

## Publication checks

The scheduled publisher used language checks and isolated replays to distinguish invalid copy from bad citations. Today the site enforces the [delivery contract](../specs/ai-daily.md#delivery-contract) on completed content. Use the [publication checks](ai-daily.md#check-a-publication) to investigate a rejected push.

## Deployment incident

A successful Pages upload once preceded a failed Worker deployment. The Pages and D1 grants alone left the scheduled publisher's secret metadata inaccessible. The [current release](deployment.md) ends with Pages verification and has no separate publisher deployment.
