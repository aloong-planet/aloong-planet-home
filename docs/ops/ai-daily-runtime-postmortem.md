# Why a bundled AI Daily run missed every source

A pre-release check in local workerd reported six failed sources and zero selections. No edition was published. No production invocation was involved.

The source collector used `fetch` with `redirect: 'error'` to keep requests on the configured hosts. The runtime rejected that option before making a request. Since each collector records its own failure, the result resembled six unavailable feeds.

Node tests supplied feed readers and exercised parsing and publication. The scheduled-handler test started with an existing issue and returned early. Bundling caught syntax and import errors, but left the request options untested.

The scheduled publisher switched to manual redirect handling and rejected non-success responses. A local test exercised the bundled handler against a feed and a redirect. Collection now belongs to the local newsroom. The [current integration test](../../packages/site-check/tests/ai-daily-publisher.test.mjs) exercises the compiled Pages application with signed deliveries and an isolated database.
