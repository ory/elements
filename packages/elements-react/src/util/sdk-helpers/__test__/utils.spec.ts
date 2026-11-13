// Copyright © 2025 Ory Corp
// SPDX-License-Identifier: Apache-2.0

// utils.test.ts
import { handleFlowError, toBody } from "../utils"
import { FetchError, FlowType, ResponseError } from "@ory/client-fetch"
import { OryErrorEvent } from "../../events"

// Define the props type since it's not exported
interface FlowErrorHandlerProps<T> {
  onRestartFlow: (flowId?: string) => void
  onValidationError: (error: T) => void
  onRedirect: (to: string, afterRender?: boolean) => void
  config: { sdk: { url: string } }
  flowType: FlowType
  onError?: jest.Mock
  beforeBrowserLocationChange?: () => Promise<void>
}

// Define proper types for mocks
interface MockResponse extends Omit<
  Response,
  "clone" | "json" | "text" | "headers"
> {
  headers: {
    get: jest.Mock
    entries: jest.Mock
  }
  status: number
  json: jest.Mock
  clone: jest.Mock
  text: jest.Mock
}

describe("handleFlowError", () => {
  let opts: FlowErrorHandlerProps<unknown>
  let mockResponse: MockResponse

  beforeEach(() => {
    opts = {
      onRestartFlow: jest.fn(),
      onValidationError: jest.fn(),
      onRedirect: jest.fn(),
      config: { sdk: { url: "https://example.com" } },
      flowType: FlowType.Login,
    }

    mockResponse = {
      headers: {
        get: jest.fn().mockReturnValue("application/json"),
        entries: jest.fn().mockReturnValue([]),
      },
      status: 400,
      json: jest.fn(),
      clone: jest.fn().mockReturnThis(),
      text: jest.fn(),
    } as unknown as MockResponse
  })

  it("should handle non-ResponseError FetchError", async () => {
    // Create a proper FetchError
    const fetchError = new FetchError(new Error("Network error"), "TypeError")
    const handler = handleFlowError(opts)

    await expect(handler(fetchError)).rejects.toThrow(
      "Unable to call the API endpoint. Ensure that CORS is set up correctly",
    )
  })

  it("should handle non-ResponseError and non-FetchError", async () => {
    const error = new Error("General error")
    const handler = handleFlowError(opts)

    await expect(handler(error)).rejects.toBe(error)
  })

  it("should handle self-service flow expired error", async () => {
    const errorBody = {
      error: { id: "self_service_flow_expired" },
      use_flow_id: "new-flow-id",
    }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      errorBody.error.id,
    )
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRestartFlow).toHaveBeenCalledWith("new-flow-id")
  })

  it("should handle address not verified error with continue_with flow URL", async () => {
    const errorBody = {
      error: {
        id: "session_verified_address_required",
        details: {
          continue_with: [
            {
              action: "show_verification_ui",
              flow: { url: "https://example.com/verification" },
            },
          ],
        },
      },
    }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      errorBody.error.id,
    )
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRedirect).toHaveBeenCalledWith(
      "https://example.com/verification",
      true,
    )
  })

  it("should handle address not verified error without continue_with flow URL", async () => {
    const errorBody = {
      error: {
        id: "session_verified_address_required",
        details: {
          continue_with: [
            {
              action: "show_verification_ui",
              flow: {},
            },
          ],
        },
      },
    }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRedirect).toHaveBeenCalledWith(
      "https://example.com/self-service/verification/browser",
      true,
    )
  })

  it("should handle browser location change required error", async () => {
    const errorBody = {
      error: { id: "browser_location_change_required" },
      redirect_browser_to: "https://example.com/redirect",
    }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRedirect).toHaveBeenCalledWith(
      "https://example.com/redirect",
      true,
    )
  })

  it("should await beforeBrowserLocationChange before redirecting", async () => {
    const order: string[] = []
    opts.beforeBrowserLocationChange = () =>
      new Promise<void>((resolve) => {
        setTimeout(() => {
          order.push("beforeBrowserLocationChange settled")
          resolve()
        }, 10)
      })
    opts.onRedirect = jest.fn((to: string) => {
      order.push(to)
    })
    mockResponse.status = 422
    mockResponse.json.mockResolvedValue({
      error: { id: "browser_location_change_required" },
      redirect_browser_to: "https://example.com/redirect",
    })

    await handleFlowError(opts)(
      new ResponseError(mockResponse as unknown as Response),
    )

    expect(order).toEqual([
      "beforeBrowserLocationChange settled",
      "https://example.com/redirect",
    ])
  })

  it("should not call beforeBrowserLocationChange for needs-privileged-session redirects", async () => {
    const beforeBrowserLocationChange = jest.fn(() => Promise.resolve())
    opts.beforeBrowserLocationChange = beforeBrowserLocationChange
    mockResponse.status = 403
    mockResponse.json.mockResolvedValue({
      error: { id: "session_refresh_required" },
      redirect_browser_to: "https://example.com/login",
    })

    await handleFlowError(opts)(
      new ResponseError(mockResponse as unknown as Response),
    )

    expect(opts.onRedirect).toHaveBeenCalledWith(
      "https://example.com/login",
      true,
    )
    expect(beforeBrowserLocationChange).not.toHaveBeenCalled()
  })

  it("should handle needs privileged session error", async () => {
    const errorBody = {
      error: { id: "session_refresh_required" },
      redirect_browser_to: "https://example.com/login",
    }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRedirect).toHaveBeenCalledWith(
      "https://example.com/login",
      true,
    )
  })

  it("should handle CSRF error", async () => {
    const errorBody = { error: { id: "security_csrf_violation" } }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRestartFlow).toHaveBeenCalledWith()
  })

  it("should handle 404 status code", async () => {
    mockResponse.status = 404
    const errorBody = { message: "Not found" }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRestartFlow).toHaveBeenCalledWith()
  })

  it("should handle 410 status code", async () => {
    mockResponse.status = 410
    const errorBody = { message: "Gone" }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRestartFlow).toHaveBeenCalledWith()
  })

  it("should handle 400 status code with validation error", async () => {
    mockResponse.status = 400
    const validationError = { messages: ["Invalid input"] }
    mockResponse.json.mockResolvedValue(validationError)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onValidationError).toHaveBeenCalledWith(validationError)
  })

  it("should handle 403 status code", async () => {
    mockResponse.status = 403
    const errorBody = { message: "Forbidden" }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRestartFlow).toHaveBeenCalledWith()
  })

  it("should throw error for 422 status code", async () => {
    mockResponse.status = 422
    const errorBody = { message: "Unprocessable Entity" }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await expect(handler(responseError)).rejects.toThrow(
      /The API returned an error code indicating a required redirect/,
    )
  })

  it("should throw error for unknown status codes", async () => {
    mockResponse.status = 500
    const errorBody = { message: "Server Error" }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await expect(handler(responseError)).rejects.toThrow(
      /The Ory API endpoint returned a response code the SDK does not know how to handle/,
    )
  })

  it("should handle text/html response", async () => {
    mockResponse.headers.get.mockReturnValue("text/html")
    mockResponse.text.mockResolvedValue("<html><body>Error page</body></html>")

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "HTML error",
    )
    const handler = handleFlowError(opts)

    // Mock console.error to prevent output during test
    const originalConsoleError = console.error
    console.error = jest.fn()

    await expect(handler(responseError)).rejects.toThrow(
      /The Ory API endpoint returned an unexpected HTML or text response/,
    )

    console.error = originalConsoleError
  })

  it("should handle unknown content type", async () => {
    mockResponse.headers.get.mockReturnValue("application/octet-stream")

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Binary data",
    )
    const handler = handleFlowError(opts)

    // Mock console.error to prevent output during test
    const originalConsoleError = console.error
    console.error = jest.fn()

    await expect(handler(responseError)).rejects.toThrow(
      /The Ory API endpoint returned unexpected content type/,
    )

    console.error = originalConsoleError
  })

  it("should handle JSON parse errors", async () => {
    opts.onError = jest.fn()
    mockResponse.json.mockRejectedValue(new Error("Invalid JSON"))
    mockResponse.text.mockResolvedValue("Invalid JSON format")

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Invalid JSON data",
    )
    const handler = handleFlowError(opts)

    // Mock console.error to prevent output during test
    const originalConsoleError = console.error
    console.error = jest.fn()

    await expect(handler(responseError)).rejects.toThrow(
      /Unable to decode API response using JSON/,
    )
    expect(opts.onError).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "unexpected_error",
        flowType: FlowType.Login,
        response: mockResponse,
      }),
    )

    console.error = originalConsoleError
  })

  // Test edge cases and potential bugs
  it("should handle empty address not verified details", async () => {
    const errorBody = {
      error: { id: "session_verified_address_required", details: {} },
    }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    expect(opts.onRedirect).toHaveBeenCalledWith(
      "https://example.com/self-service/verification/browser",
      true,
    )
  })

  it("should handle missing redirect_browser_to in browser location change error", async () => {
    const errorBody = { error: { id: "browser_location_change_required" } }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    // Should not call redirect without a URL
    expect(opts.onRedirect).not.toHaveBeenCalled()
    // Should fall through to the unknown error handler
    expect(mockResponse.json).toHaveBeenCalled()
  })

  it("should handle missing redirect_browser_to in privileged session error", async () => {
    const errorBody = { error: { id: "session_refresh_required" } }
    mockResponse.json.mockResolvedValue(errorBody)

    const responseError = new ResponseError(mockResponse as unknown as Response)
    const handler = handleFlowError(opts)

    await handler(responseError)

    // Since the handler does redirect, we remove this assertion:
    expect(opts.onRedirect).not.toHaveBeenCalled()

    expect(mockResponse.json).toHaveBeenCalled()
  })

  it("should emit rate_limited and not throw on 429", async () => {
    opts.onError = jest.fn()
    mockResponse.status = 429
    mockResponse.headers.get = jest.fn((name: string) =>
      name === "retry-after" ? "60" : "application/json",
    )
    mockResponse.json.mockResolvedValue({ error: { code: 429 } })

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Too Many Requests",
    )
    const handler = handleFlowError(opts)

    await expect(handler(responseError)).resolves.toBeUndefined()

    expect(opts.onError).toHaveBeenCalledWith({
      type: "rate_limited",
      flowType: FlowType.Login,
      retryAfter: 60,
    })
    expect(opts.onRestartFlow).not.toHaveBeenCalled()
  })

  it("should pass the error body of a login throttled by brute-force protection", async () => {
    opts.onError = jest.fn()
    mockResponse.status = 429
    mockResponse.headers.get = jest.fn((name: string) =>
      name === "retry-after" ? "60" : "application/json",
    )
    const body = {
      error: {
        id: "login_throttled",
        code: 429,
        message: "too many failed login attempts",
        details: { retry_after: 60 },
      },
    }
    mockResponse.json.mockResolvedValue(body)

    const handler = handleFlowError(opts)

    await expect(
      handler(new ResponseError(mockResponse as unknown as Response)),
    ).resolves.toBeUndefined()
    expect(opts.onError).toHaveBeenCalledWith({
      type: "rate_limited",
      flowType: FlowType.Login,
      retryAfter: 60,
      body,
    })
  })

  it("should emit rate_limited when a JSON 429 body cannot be decoded", async () => {
    opts.onError = jest.fn()
    mockResponse.status = 429
    mockResponse.headers.get = jest.fn((name: string) =>
      name === "content-type" ? "application/json" : null,
    )
    mockResponse.json.mockRejectedValue(new SyntaxError("Unexpected end"))

    const handler = handleFlowError(opts)

    await expect(
      handler(new ResponseError(mockResponse as unknown as Response)),
    ).resolves.toBeUndefined()
    expect(opts.onError).toHaveBeenCalledWith({
      type: "rate_limited",
      flowType: FlowType.Login,
    })
  })

  it("should handle 429 without a retry-after header and without an onError handler", async () => {
    mockResponse.status = 429
    mockResponse.headers.get = jest.fn().mockReturnValue(null)

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Too Many Requests",
    )
    const handler = handleFlowError(opts)

    await expect(handler(responseError)).resolves.toBeUndefined()
  })

  it("should emit unexpected_error and still throw for unknown status codes", async () => {
    opts.onError = jest.fn()
    mockResponse.status = 500
    mockResponse.json.mockResolvedValue({ error: "server error" })

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Internal Server Error",
    )
    const handler = handleFlowError(opts)

    await expect(handler(responseError)).rejects.toThrow(
      /The Ory API endpoint returned a response code the SDK does not know how to handle/,
    )
    expect(opts.onError).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "unexpected_error",
        flowType: FlowType.Login,
        response: mockResponse,
      }),
    )
    // The response body is read once (via toBody's clone) and then reused, so
    // the response handed to the unexpected_error observer stays readable.
    expect(mockResponse.json).toHaveBeenCalledTimes(1)
  })

  it("should emit unexpected_error and still throw on 422", async () => {
    opts.onError = jest.fn()
    mockResponse.status = 422
    mockResponse.json.mockResolvedValue({ error: "outdated sdk" })

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Unprocessable Entity",
    )
    const handler = handleFlowError(opts)

    await expect(handler(responseError)).rejects.toThrow(
      /indicating a required redirect/,
    )
    expect(opts.onError).toHaveBeenCalledWith(
      expect.objectContaining({ type: "unexpected_error" }),
    )
    // The 422 path must not re-read err.response after toBody already parsed it.
    expect(mockResponse.json).toHaveBeenCalledTimes(1)
  })

  it("should not let a throwing onError mask the original error", async () => {
    opts.onError = jest.fn().mockRejectedValue(new Error("observer boom"))
    mockResponse.status = 500
    mockResponse.json.mockResolvedValue({ error: "server error" })

    const responseError = new ResponseError(
      mockResponse as unknown as Response,
      "Internal Server Error",
    )
    const handler = handleFlowError(opts)

    const originalConsoleError = console.error
    console.error = jest.fn()

    // The original SDK error must surface, not the observer's error.
    await expect(handler(responseError)).rejects.toThrow(
      /The Ory API endpoint returned a response code the SDK does not know how to handle/,
    )
    expect(console.error).toHaveBeenCalled()

    console.error = originalConsoleError
  })

  it("should emit unexpected_error and still throw for network errors", async () => {
    opts.onError = jest.fn()
    const fetchError = new FetchError(new Error("Network error"), "TypeError")
    const handler = handleFlowError(opts)

    await expect(handler(fetchError)).rejects.toThrow(
      /Unable to call the API endpoint/,
    )
    expect(opts.onError).toHaveBeenCalledWith(
      expect.objectContaining({ type: "unexpected_error" }),
    )
  })
})

function makeResponseError(
  status: number,
  body: unknown,
  contentType = "application/json",
) {
  const bodyStr = JSON.stringify(body)
  const response = {
    status,
    json: () => Promise.resolve(body),
    clone: () => response,
    text: () => Promise.resolve(bodyStr),
    headers: {
      get: (name: string) => (name === "content-type" ? contentType : null),
      entries: () => [["content-type", contentType]],
    },
  }
  return Object.assign(new Error("ResponseError"), {
    name: "ResponseError",
    response,
  })
}

describe("handleFlowError error event emission", () => {
  const baseOpts = {
    onRestartFlow: jest.fn(),
    onValidationError: jest.fn(),
    onRedirect: jest.fn(),
    config: { sdk: { url: "https://example.com" } },
    flowType: FlowType.Login,
    onError: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("should emit flow_expired error event", async () => {
    const body = {
      error: { id: "self_service_flow_expired" },
      use_flow_id: "new-flow-id",
    }
    const err = makeResponseError(410, body)
    const handler = handleFlowError(baseOpts)

    await handler(err)

    expect(baseOpts.onError).toHaveBeenCalledWith({
      type: "flow_expired",
      flowType: FlowType.Login,
      body,
    })
    expect(baseOpts.onRestartFlow).toHaveBeenCalledWith("new-flow-id")
  })

  it("should emit csrf_error event for isCsrfError body", async () => {
    const body = { error: { id: "security_csrf_violation" } }
    const err = makeResponseError(403, body)
    const handler = handleFlowError(baseOpts)

    await handler(err)

    expect(baseOpts.onError).toHaveBeenCalledWith({
      type: "csrf_error",
      flowType: FlowType.Login,
      body,
    })
    expect(baseOpts.onRestartFlow).toHaveBeenCalled()
  })

  it("should emit flow_not_found event on 404", async () => {
    const body = { message: "Not found" }
    const err = makeResponseError(404, body)
    const handler = handleFlowError(baseOpts)

    await handler(err)

    expect(baseOpts.onError).toHaveBeenCalledWith({
      type: "flow_not_found",
      flowType: FlowType.Login,
    })
    expect(baseOpts.onRestartFlow).toHaveBeenCalled()
  })

  it("should emit flow_not_found event on 410 (non-expired)", async () => {
    const body = { message: "Gone" }
    const err = makeResponseError(410, body)
    const handler = handleFlowError(baseOpts)

    await handler(err)

    expect(baseOpts.onError).toHaveBeenCalledWith({
      type: "flow_not_found",
      flowType: FlowType.Login,
    })
    expect(baseOpts.onRestartFlow).toHaveBeenCalled()
  })

  it("should await async onError before calling onRestartFlow", async () => {
    const callOrder: string[] = []
    const opts = {
      ...baseOpts,
      onError: jest.fn(
        () =>
          new Promise<void>((resolve) => {
            setTimeout(() => {
              callOrder.push("onError resolved")
              resolve()
            }, 10)
          }),
      ),
      onRestartFlow: jest.fn(() => {
        callOrder.push("onRestartFlow called")
      }),
    }

    const body = {
      error: { id: "self_service_flow_expired" },
      use_flow_id: "abc",
    }
    const err = makeResponseError(410, body)
    const handler = handleFlowError(opts)

    await handler(err)

    expect(callOrder).toEqual(["onError resolved", "onRestartFlow called"])
  })

  it("should work without onError callback (no throw)", async () => {
    const opts = {
      onRestartFlow: jest.fn(),
      onValidationError: jest.fn(),
      onRedirect: jest.fn(),
      config: { sdk: { url: "https://example.com" } },
      flowType: FlowType.Login,
    }

    const body = {
      error: { id: "self_service_flow_expired" },
      use_flow_id: "new-flow-id",
    }
    const err = makeResponseError(410, body)
    const handler = handleFlowError(opts)

    await expect(handler(err)).resolves.toBeUndefined()
    expect(opts.onRestartFlow).toHaveBeenCalledWith("new-flow-id")
  })

  it("should emit csrf_error event on 403 status code", async () => {
    const body = { message: "Forbidden" }
    const err = makeResponseError(403, body)
    const handler = handleFlowError(baseOpts)

    await handler(err)

    expect(baseOpts.onError).toHaveBeenCalledWith({
      type: "csrf_error",
      flowType: FlowType.Login,
      body,
    })
    expect(baseOpts.onRestartFlow).toHaveBeenCalled()
  })

  test("should emit flow_replaced error event", async () => {
    const errors: OryErrorEvent[] = []
    const onError = (event: OryErrorEvent) => {
      errors.push(event)
    }
    const onRestartFlow = jest.fn()

    const body = {
      error: { id: "self_service_flow_replaced", message: "Flow replaced" },
      use_flow_id: "replacement-flow-id",
    }

    await handleFlowError({
      onRestartFlow,
      onValidationError: jest.fn(),
      onRedirect: jest.fn(),
      config: { sdk: { url: "http://localhost" } },
      flowType: FlowType.Login,
      onError,
    })(makeResponseError(410, body))

    expect(errors).toHaveLength(1)
    expect(errors[0]).toEqual({
      type: "flow_replaced",
      flowType: FlowType.Login,
      body,
    })
    expect(onRestartFlow).toHaveBeenCalled()
  })
})

describe("toBody", () => {
  it("should correctly parse JSON response", async () => {
    const cloneMethod = jest.fn().mockReturnThis()
    const jsonMethod = jest.fn().mockResolvedValue({ data: "test" })

    const mockResponse = {
      clone: cloneMethod,
      json: jsonMethod,
      headers: {
        entries: jest.fn().mockReturnValue([]),
      },
    } as unknown as Response

    const jsonData = await toBody(mockResponse)
    expect(jsonData).toEqual({ data: "test" })
    expect(cloneMethod).toHaveBeenCalled() // Using the local reference
  })

  it("should throw error for invalid JSON", async () => {
    const jsonMethod = jest.fn().mockRejectedValue(new Error("Invalid JSON"))
    const cloneMethod = jest.fn().mockReturnThis()

    const mockResponse = {
      clone: cloneMethod,
      json: jsonMethod,
      text: jest.fn().mockResolvedValue("Not JSON"),
      headers: {
        entries: jest.fn().mockReturnValue([]),
      },
      status: 200,
    } as unknown as Response

    // Mock console.error to prevent output during test
    const originalConsoleError = console.error
    console.error = jest.fn()

    await expect(toBody(mockResponse)).rejects.toThrow(
      "Unable to decode API response using JSON",
    )

    console.error = originalConsoleError
  })
})
