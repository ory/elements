// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

// utils.test.ts

import {
  onValidationError,
  toFlowParams,
  processSetCookieHeaders,
  filterRequestHeaders,
  joinUrlPaths,
} from "./utils"

type QueryParams = { [key: string]: string | string[] | undefined }

describe("onValidationError", () => {
  it("should return the same value passed to it", () => {
    const value = { key: "value" }
    expect(onValidationError(value)).toBe(value)
  })
})

describe("toFlowParams", () => {
  it("should return FlowParams with id, cookie, and return_to", async () => {
    const params: QueryParams = {
      ["flow"]: "some-flow-id",
      ["return_to"]: "https://example.com/return",
    }
    const getCookieHeader = jest.fn().mockResolvedValue("some-cookie-value")

    const result = await toFlowParams(params, getCookieHeader)

    expect(result).toEqual({
      id: "some-flow-id",
      cookie: "some-cookie-value",
      return_to: "https://example.com/return",
    })
    expect(getCookieHeader).toHaveBeenCalled()
  })
})

describe("processSetCookieHeaders", () => {
  it("rewrites the cookies Ory returns through @ory/ssr", () => {
    const fetchResponse = new Response(null, {
      headers: new Headers([
        [
          "set-cookie",
          "ory_session_abc=token; Domain=abc.projects.oryapis.com; Path=/; HttpOnly; Secure",
        ],
      ]),
    })

    expect(
      processSetCookieHeaders(
        "https:",
        fetchResponse,
        {},
        new Headers({ host: "login.example.com" }),
      ),
    ).toEqual(["ory_session_abc=token; Path=/; HttpOnly; Secure"])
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
