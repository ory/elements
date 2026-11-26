---
"@ory/ssr": patch
---

Flow restart URLs no longer end in `?` when there are no query parameters. This
affects the redirects that `@ory/nextjs` and `@ory/tanstack-start` send to start
a new login, registration, recovery, verification, or settings flow.
