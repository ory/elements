// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

export function rateLimitedResponseError() {
  const response = {
    status: 429,
    headers: {
      get: (name: string) => (name === "retry-after" ? "1" : null),
    },
  }
  return Object.assign(new Error("Too Many Requests"), {
    name: "ResponseError",
    response,
  })
}

export function jsonResponseError(status: number, body: unknown) {
  const response = {
    status,
    json: () => Promise.resolve(body),
    clone: () => response,
    text: () => Promise.resolve(JSON.stringify(body)),
    headers: {
      get: (name: string) =>
        name === "content-type" ? "application/json" : null,
      entries: () => [["content-type", "application/json"]],
    },
  }
  return Object.assign(new Error("ResponseError"), {
    name: "ResponseError",
    response,
  })
}

export function badRequestResponseError(body: unknown) {
  const response = {
    status: 400,
    json: () => Promise.resolve(body),
    clone: () => response,
    text: () => Promise.resolve(JSON.stringify(body)),
    headers: {
      get: (name: string) =>
        name === "content-type" ? "application/json" : null,
    },
  }
  return Object.assign(new Error("Bad Request"), {
    name: "ResponseError",
    response,
  })
}
