# @ory/ssr

## 1.1.0

### Minor Changes

- The proxy keeps the cookies Ory returns host-only: it removes the `Domain`
  attribute instead of setting it to the app's registrable domain, so the browser
  sends the cookies only to the host that set them. To share a session between
  hosts under one domain, such as `app.example.com` and `api.example.com`, set
  `forceCookieDomain` to that domain. The `Secure` attribute is set over HTTPS,
  including when a proxy in front of the app reports HTTPS in `X-Forwarded-Proto`,
  and otherwise stays as Ory sent it. It is removed only over plain HTTP to
  `localhost`, `*.localhost`, `127.0.0.1`, or `[::1]`, so testing over plain HTTP
  on any other host needs HTTPS.
  
  Browsers keep a session cookie that an earlier version set on the registrable
  domain until it expires. A user who logs out and in again before then has two
  session cookies, and Ory reads the old one, so the login seems to fail. Set
  `forceCookieDomain` to that domain to keep the previous scope, or wait for the
  old cookies to expire. Clearing cookies fixes it right away.

### Patch Changes

- Flow restart URLs no longer end in `?` when there are no query parameters. This
  affects the redirects that `@ory/nextjs` and `@ory/tanstack-start` send to start
  a new login, registration, recovery, verification, or settings flow.
- The proxy keeps OAuth2 and OpenID Connect URLs, such as `/oauth2/auth`, on the
  Ory origin when it rewrites Ory URLs in responses. Before, logging in for an
  OAuth2 client through the proxy sent the browser to `/oauth2/auth` on the app's
  origin, which returned 404 Not Found.

## 1.0.0

### Major Changes

- First stable release.
