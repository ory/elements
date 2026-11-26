// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType } from "@ory/client-fetch"
import { browserFlowUrl } from "./query"

test("should not end the browser flow URL with a question mark when there are no query parameters", () => {
  expect(browserFlowUrl({}, FlowType.Login, "https://example.com")).toBe(
    "https://example.com/self-service/login/browser",
  )
})

test("should forward every query parameter to the browser flow URL", () => {
  expect(
    browserFlowUrl(
      { return_to: ["/a", "/b"], refresh: "true", aal: "aal2" },
      FlowType.Settings,
      "https://example.com/",
    ),
  ).toBe(
    "https://example.com/self-service/settings/browser?return_to=%2Fa&return_to=%2Fb&refresh=true&aal=aal2",
  )
})
