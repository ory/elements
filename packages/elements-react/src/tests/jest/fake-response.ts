// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

/**
 * Returns a JSON response whose body can be read once, like a fetch `Response`.
 * `clone()` throws once the body was read.
 *
 * @param body - The parsed JSON body.
 * @returns The response.
 */
export function fakeJsonResponse(body: unknown): Response {
  let bodyUsed = false
  const response = {
    json: () => {
      if (bodyUsed) {
        return Promise.reject(new TypeError("Body has already been read."))
      }
      bodyUsed = true
      return Promise.resolve(body)
    },
    clone: () => {
      if (bodyUsed) {
        throw new TypeError("Response body has already been read.")
      }
      return fakeJsonResponse(body)
    },
  }
  return response as unknown as Response
}
