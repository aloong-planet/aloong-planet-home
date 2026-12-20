# When a bilingual issue fails validation

The first scheduled run found reports and completed inference. The publisher rejected the result before writing an edition. The log recorded the date, outcome, source results and selection count. It omitted the rejected field and reason, so the exact cause of that rejection remains unknown.

## What the replay established

Workers AI can return the expected object shape with an English field name in the Chinese title, or romanized text in Chinese fields. Schema-constrained generation produced both failures in separate runs. With the same reports and field instructions, requesting plain JSON yielded Han text that passed the publisher's checks. This comparison establishes a reproducible failure mode. It cannot recover the original response or guarantee future editorial quality.

The existing tests supplied fluent bilingual copy for successful model calls. They exercised malformed drafts separately and missed how the request format affected real output. A generic rejection hid the difference between a language failure and an invalid citation.

## Defenses

- Give the model explicit language and attribution instructions for each field. Keep every reference tied to the input window. Validate the [draft contract](../specs/ai-daily.md#collection-and-selection) locally.
- Exercise the scheduled publisher with both observed response shapes. Verify the instructions reach the inference boundary and reject field names in place of copy. Keep draft checks separate from reading old issues.
- Use the [run diagnostics](ai-daily.md#check-a-publication) to identify the failing field without retaining model text in logs. Reproduce generation changes with captured public inputs and an isolated database. Check the latest issue before invoking a live run.

## Deployment is a separate check

A successful Pages upload can precede a failed Worker deployment. The Pages and D1 grants alone left the publisher's secret metadata inaccessible. The [deployment procedure](deployment.md) describes the scoped Worker grant. Check both the Worker upload and schedule even when the website already serves the new revision.
