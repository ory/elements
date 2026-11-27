---
"@ory/ssr": patch
---

The proxy keeps OAuth2 and OpenID Connect URLs, such as `/oauth2/auth`, on the
Ory origin when it rewrites Ory URLs in responses. Before, logging in for an
OAuth2 client through the proxy sent the browser to `/oauth2/auth` on the app's
origin, which returned 404 Not Found.
