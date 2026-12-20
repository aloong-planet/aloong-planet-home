# Why a bundled AI Daily run missed every source

A pre-release check in local workerd reported six failed sources and zero selections. No edition was published. No production invocation was involved.

The source collector used `fetch` with `redirect: 'error'` to keep requests on the configured hosts. The runtime rejected that option before making a request. Since each collector records its own failure, the result resembled six unavailable feeds.

Node tests supplied feed readers and exercised parsing and publication. The scheduled-handler test started with an existing issue and returned early. Bundling caught syntax and import errors, but left the request options untested.

The publisher now requests manual redirect handling and rejects non-success responses. The browser-suite setup builds the Worker, and `packages/site-check/tests/ai-daily-publisher.test.mjs` dispatches its scheduled handler against an empty local database. One feed supplies an article and another redirects. The case checks the published citation and the per-source outcomes. The external services are local stand-ins. Live availability and inference still require a deployment.
