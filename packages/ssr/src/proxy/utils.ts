// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { serialize, SerializeOptions } from "cookie"
import { parse, splitCookiesString } from "set-cookie-parser"

import { defaultForwardedHeaders } from "./headers"
import type { OryProxyOptions } from "./proxy"

const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"]

function isLoopbackHost(hostHeader: string | null): boolean {
  if (!hostHeader) {
    return false
  }
  let hostname: string
  try {
    hostname = new URL(`http://${hostHeader}`).hostname
  } catch {
    return false
  }
  return loopbackHosts.includes(hostname) || hostname.endsWith(".localhost")
}

function forwardedProtocol(requestHeaders: Headers): string | undefined {
  return requestHeaders
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim()
    .toLowerCase()
}

/**
 * Rewrites the `Set-Cookie` headers of an Ory response so the browser stores
 * the cookies for the app's host instead of Ory's.
 *
 * The `Domain` attribute is removed, which keeps every cookie host-only,
 * unless `forceCookieDomain` names the domain to share the cookies on. The
 * `Secure` attribute is set over HTTPS, including when a proxy in front of the
 * app reports HTTPS in `X-Forwarded-Proto`, and otherwise stays as Ory sent
 * it, except over plain HTTP to a loopback host, where it is removed because
 * Safari rejects a secure cookie from `http://localhost`.
 *
 * @param protocol - The protocol of the incoming request, for example `https:`.
 * @param fetchResponse - The response from Ory.
 * @param options - The proxy options.
 * @param requestHeaders - The headers of the incoming request.
 * @returns The rewritten `Set-Cookie` header values.
 * @internal
 */
export function processSetCookieHeaders(
  protocol: string,
  fetchResponse: Response,
  options: Pick<OryProxyOptions, "forceCookieDomain">,
  requestHeaders: Headers,
): string[] {
  // `X-Forwarded-Proto` only ever adds `Secure`, because anyone can send the
  // header and removing `Secure` on its word would downgrade a cookie meant
  // for HTTPS.
  const isTls =
    protocol === "https:" || forwardedProtocol(requestHeaders) === "https"
  const dropSecure =
    protocol === "http:" && isLoopbackHost(requestHeaders.get("host"))

  return parse(
    splitCookiesString(fetchResponse.headers.get("set-cookie") || ""),
    { decodeValues: false },
  ).map(({ name, value, ...attributes }) => {
    // Browsers reject a __Host- cookie that has a Domain attribute or lacks
    // Secure (RFC 6265bis, section 4.1.3.2).
    const hostPrefixed = name.startsWith("__Host-")
    return serialize(name, value, {
      ...attributes,
      domain: hostPrefixed ? undefined : options.forceCookieDomain,
      secure: isTls || (attributes.secure && (hostPrefixed || !dropSecure)),
      encode: (v: string) => v,
    } as SerializeOptions)
  })
}

/**
 * Keeps only the request headers that are forwarded to Ory.
 *
 * @param headers - The headers of the incoming request.
 * @param forwardAdditionalHeaders - Headers to forward in addition to the default list.
 * @returns The headers to send to Ory.
 * @internal
 */
export function filterRequestHeaders(
  headers: Headers,
  forwardAdditionalHeaders?: string[],
): Headers {
  const filteredHeaders = new Headers()

  headers.forEach((value, key) => {
    const isValid =
      defaultForwardedHeaders.includes(key) ||
      (forwardAdditionalHeaders ?? []).includes(key)
    if (isValid) filteredHeaders.set(key, value)
  })

  return filteredHeaders
}

/**
 * Appends the path of `relativeUrl` to the path of `baseUrl`.
 *
 * @param baseUrl - The base URL.
 * @param relativeUrl - The URL or path to append.
 * @returns The joined URL.
 * @internal
 */
export function joinUrlPaths(baseUrl: string, relativeUrl: string): string {
  const base = new URL(baseUrl)
  const relative = new URL(relativeUrl, baseUrl)

  relative.pathname =
    base.pathname.replace(/\/$/, "") +
    "/" +
    relative.pathname.replace(/^\//, "")

  return new URL(relative.toString(), baseUrl).href
}

/**
 * Escapes the characters of `value` that have a meaning in a regular
 * expression.
 *
 * @internal
 */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
