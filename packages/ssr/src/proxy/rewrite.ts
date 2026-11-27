// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import type { OryProxyOptions } from "./proxy"
import { escapeRegExp, joinUrlPaths } from "./utils"

// The proxy does not serve Ory OAuth2 and OpenID Connect, whose browser cookies
// live on the Ory origin, so their URLs keep the Ory origin.
const oryOriginOnlyPaths = [
  "/oauth2",
  "/.well-known/openid-configuration",
  "/.well-known/oauth-authorization-server",
  "/.well-known/jwks.json",
  "/userinfo",
]

// RFC 3986 path segment characters, except the quote and parentheses that also
// delimit URLs in HTML, JavaScript, and Markdown.
const pathSegmentChars = "A-Za-z0-9._~!$&*+,;=:@%-"

/**
 * Replaces Ory URLs in `source` with URLs of the app, mapping the Ory Account
 * Experience pages to the pages configured in the project. OAuth2 and OpenID
 * Connect URLs, such as `/oauth2/auth`, keep the Ory origin.
 *
 * @param source - The text to rewrite.
 * @param matchBaseUrl - The Ory SDK URL.
 * @param selfUrl - The origin of the app.
 * @param config - The proxy options.
 * @returns The rewritten text.
 * @internal
 */
export function rewriteUrls(
  source: string,
  matchBaseUrl: string,
  selfUrl: string,
  config: Pick<OryProxyOptions, "project">,
) {
  for (const [_, [matchPath, replaceWith]] of [
    // TODO load these dynamically from the project config

    // Old AX routes
    ["/ui/recovery", config.project?.recovery_ui_url],
    ["/ui/registration", config.project?.registration_ui_url],
    ["/ui/login", config.project?.login_ui_url],
    ["/ui/verification", config.project?.verification_ui_url],
    ["/ui/settings", config.project?.settings_ui_url],
    ["/ui/welcome", config.project?.default_redirect_url],

    // New AX routes
    ["/recovery", config.project?.recovery_ui_url],
    ["/registration", config.project?.registration_ui_url],
    ["/login", config.project?.login_ui_url],
    ["/verification", config.project?.verification_ui_url],
    ["/settings", config.project?.settings_ui_url],
  ].entries()) {
    const match = joinUrlPaths(matchBaseUrl, matchPath || "")
    if (replaceWith && source.startsWith(match)) {
      source = source.replaceAll(
        match,
        new URL(replaceWith, selfUrl).toString(),
      )
    }
  }
  const replacement = new URL(selfUrl).toString().replace(/\/$/, "")
  const originOnly = oryOriginOnlyPaths.map(escapeRegExp).join("|")
  return source.replace(
    new RegExp(
      escapeRegExp(matchBaseUrl.replace(/\/$/, "")) +
        `(?!(?:${originOnly})(?![${pathSegmentChars}]))`,
      "g",
    ),
    () => replacement,
  )
}
