// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OryProxyOptions } from "./proxy"
import {
  filterRequestHeaders,
  joinUrlPaths,
  processSetCookieHeaders,
} from "./utils"

describe("processSetCookieHeaders", () => {
  const sessionCookie =
    "ory_session_abc=MTc1NzgwMDAwMHxwb2M; Domain=abc.projects.oryapis.com; Path=/; Expires=Tue, 13 Oct 2026 20:48:42 GMT; HttpOnly; Secure; SameSite=Lax"
  const hostPrefixedCookie =
    "__Host-ory_csrf=secret; Path=/; HttpOnly; Secure; SameSite=Lax"

  function rewrite(
    url: string,
    cookies: string[],
    options: Pick<OryProxyOptions, "forceCookieDomain"> = {},
    requestHeaders: Headers = new Headers(),
  ): string[] {
    const { protocol, host } = new URL(url)
    requestHeaders.set("host", host)
    const fetchResponse = new Response(null, {
      headers: new Headers(
        cookies.map((cookie): [string, string] => ["set-cookie", cookie]),
      ),
    })
    return processSetCookieHeaders(
      protocol,
      fetchResponse,
      options,
      requestHeaders,
    )
  }

  it("drops the Domain Ory set so the cookie is host-only", () => {
    expect(
      rewrite("https://login.example.com/self-service/login", [sessionCookie]),
    ).toEqual([
      "ory_session_abc=MTc1NzgwMDAwMHxwb2M; Path=/; Expires=Tue, 13 Oct 2026 20:48:42 GMT; HttpOnly; Secure; SameSite=Lax",
    ])
  })

  it("keeps a cookie without Domain host-only", () => {
    const cookie = "ory_session_abc=token; Path=/; HttpOnly; Secure"

    expect(
      rewrite("https://login.example.com/self-service/login", [cookie]),
    ).toEqual([cookie])
  })

  it("sets exactly forceCookieDomain when it is configured", () => {
    const [cookie] = rewrite(
      "https://login.example.com/self-service/login",
      [sessionCookie],
      { forceCookieDomain: "example.com" },
    )

    expect(cookie).toBe(
      "ory_session_abc=MTc1NzgwMDAwMHxwb2M; Domain=example.com; Path=/; Expires=Tue, 13 Oct 2026 20:48:42 GMT; HttpOnly; Secure; SameSite=Lax",
    )
  })

  it("never sets a Domain on a __Host- cookie", () => {
    const [cookie] = rewrite(
      "https://login.example.com/self-service/login",
      [hostPrefixedCookie],
      { forceCookieDomain: "example.com" },
    )

    expect(cookie).toBe(hostPrefixedCookie)
  })

  it("ignores forwarded request headers that would weaken a cookie", () => {
    const [cookie] = rewrite(
      "https://login.example.com/self-service/login",
      [sessionCookie],
      {},
      new Headers({
        "x-forwarded-host": "other.example",
        "x-forwarded-proto": "http",
      }),
    )

    expect(cookie).toBe(
      "ory_session_abc=MTc1NzgwMDAwMHxwb2M; Path=/; Expires=Tue, 13 Oct 2026 20:48:42 GMT; HttpOnly; Secure; SameSite=Lax",
    )
  })

  it("keeps Secure as Ory sent it over plain HTTP to a public host", () => {
    const [cookie] = rewrite("http://login.example.com/self-service/login", [
      sessionCookie,
    ])

    expect(cookie).toMatch(/; Secure/)
  })

  it("adds Secure over HTTPS to a cookie Ory sent without it", () => {
    const cookie = "ory_session_abc=token; Path=/; HttpOnly"

    expect(
      rewrite("https://login.example.com/self-service/login", [cookie]),
    ).toEqual([`${cookie}; Secure`])
  })

  it("does not add Secure over plain HTTP to a cookie Ory sent without it", () => {
    const cookie = "ory_session_abc=token; Path=/; HttpOnly"

    expect(
      rewrite("http://login.example.com/self-service/login", [cookie]),
    ).toEqual([cookie])
  })

  it("adds Secure when a proxy in front reports HTTPS in X-Forwarded-Proto", () => {
    const cookie = "ory_session_abc=token; Path=/; HttpOnly"

    expect(
      rewrite(
        "http://login.example.com/self-service/login",
        [cookie],
        {},
        new Headers({ "x-forwarded-proto": "https" }),
      ),
    ).toEqual([`${cookie}; Secure`])
  })

  it("reads the first hop of a comma-separated X-Forwarded-Proto", () => {
    const cookie = "ory_session_abc=token; Path=/; HttpOnly"

    expect(
      rewrite(
        "http://login.example.com/self-service/login",
        [cookie],
        {},
        new Headers({ "x-forwarded-proto": "HTTPS, http" }),
      ),
    ).toEqual([`${cookie}; Secure`])
  })

  it.each(["localhost", "app.localhost", "127.0.0.1", "[::1]"])(
    "drops Secure over plain HTTP to %s",
    (host) => {
      const [cookie] = rewrite(`http://${host}:3000/self-service/login`, [
        sessionCookie,
      ])

      expect(cookie).toBe(
        "ory_session_abc=MTc1NzgwMDAwMHxwb2M; Path=/; Expires=Tue, 13 Oct 2026 20:48:42 GMT; HttpOnly; SameSite=Lax",
      )
    },
  )

  it("keeps Secure over HTTPS to localhost", () => {
    const [cookie] = rewrite("https://localhost:3000/self-service/login", [
      sessionCookie,
    ])

    expect(cookie).toMatch(/; Secure/)
  })

  it("keeps Secure over plain HTTP to localhost when X-Forwarded-Proto is https", () => {
    const [cookie] = rewrite(
      "http://localhost:3000/self-service/login",
      [sessionCookie],
      {},
      new Headers({ "x-forwarded-proto": "https" }),
    )

    expect(cookie).toMatch(/; Secure/)
  })

  it("keeps Secure on a __Host- cookie over plain HTTP to localhost", () => {
    const [cookie] = rewrite("http://localhost:3000/self-service/login", [
      hostPrefixedCookie,
    ])

    expect(cookie).toBe(hostPrefixedCookie)
  })

  it("splits cookies joined by commas and spread over several headers", () => {
    const fetchResponse = new Response(null, {
      headers: new Headers([
        ["set-cookie", "a=1; Path=/; HttpOnly, b=2; Path=/abc; HttpOnly"],
        ["set-cookiE", "c=3; Path=/; HttpOnly"],
      ]),
    })

    expect(
      processSetCookieHeaders(
        "http:",
        fetchResponse,
        {},
        new Headers({ host: "login.example.com" }),
      ),
    ).toEqual([
      "a=1; Path=/; HttpOnly",
      "b=2; Path=/abc; HttpOnly",
      "c=3; Path=/; HttpOnly",
    ])
  })

  it("keeps the cookie value verbatim", () => {
    const cookie = "ory_session_abc=a%20b=; Path=/"

    expect(
      rewrite("http://login.example.com/self-service/login", [cookie]),
    ).toEqual([cookie])
  })
})

describe("filterRequestHeaders", () => {
  it("should filter headers based on default and additional headers", () => {
    const headers = new Headers()
    headers.set("authorization", "Bearer token")
    headers.set("content-type", "application/json")
    headers.set("cookie", "sessionid=abc123")
    headers.set("x-custom-header", "custom-value")
    headers.set("x-ignore-header", "custom-value")

    const forwardAdditionalHeaders = ["x-custom-header"]

    const result = filterRequestHeaders(headers, forwardAdditionalHeaders)

    expect(result.get("authorization")).toBe("Bearer token")
    expect(result.get("content-type")).toBe("application/json")
    expect(result.get("x-custom-header")).toBe("custom-value")
    expect(result.has("x-ignore-header")).toBe(false)
  })

  it("should filter headers based on default headers only when additional headers are not provided", () => {
    const headers = new Headers()
    headers.set("authorization", "Bearer token")
    headers.set("content-type", "application/json")
    headers.set("cookie", "sessionid=abc123")
    headers.set("x-custom-header", "custom-value")

    const result = filterRequestHeaders(headers)

    expect(result.get("authorization")).toBe("Bearer token")
    expect(result.get("content-type")).toBe("application/json")
    expect(result.has("x-custom-header")).toBe(false)
  })

  it("forwards the browser's origin and fetch metadata headers by default", () => {
    const headers = new Headers()
    headers.set("origin", "https://app.example.com")
    headers.set("sec-fetch-site", "same-origin")
    headers.set("sec-fetch-mode", "cors")
    headers.set("sec-fetch-dest", "empty")
    headers.set("sec-fetch-user", "?1")
    headers.set("sec-ch-ua", '"Chromium";v="130"')

    const result = filterRequestHeaders(headers)

    expect(result.get("origin")).toBe("https://app.example.com")
    expect(result.get("sec-fetch-site")).toBe("same-origin")
    expect(result.get("sec-fetch-mode")).toBe("cors")
    expect(result.get("sec-fetch-dest")).toBe("empty")
    expect(result.get("sec-fetch-user")).toBe("?1")
    expect(result.has("sec-ch-ua")).toBe(false)
  })
})

describe("joinUrlPaths", () => {
  it("should correctly join base URL and relative URL", () => {
    const baseUrl = "https://example.com/api"
    const relativeUrl = "/v1/resource"

    const result = joinUrlPaths(baseUrl, relativeUrl)

    expect(result).toBe("https://example.com/api/v1/resource")
  })

  it("should handle base URL without trailing slash", () => {
    const baseUrl = "https://example.com/"
    const relativeUrl = "v1/resource"

    const result = joinUrlPaths(baseUrl, relativeUrl)

    expect(result).toBe("https://example.com/v1/resource")
  })

  it("should handle relative URL with full URL", () => {
    const baseUrl = "https://example.com/api"
    const relativeUrl = "https://another.com/resource"

    const result = joinUrlPaths(baseUrl, relativeUrl)

    expect(result).toBe("https://another.com/api/resource")
  })
})
