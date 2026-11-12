// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { SettingsFlowFromJSON, UiNode } from "@ory/client-fetch"
import { render, screen } from "@testing-library/react"
import settingsFlow from "../../../../.stub-responses/settings/lookup_secret/confirmed_lookup_secrets.json"
import { defaultConfiguration } from "../../../tests/jest/test-utils"
import { Settings } from "./settings"

jest.mock("../assets/icons/download.svg", () => StubIcon())
jest.mock("../assets/icons/eye.svg", () => StubIcon())
jest.mock("../assets/icons/refresh.svg", () => StubIcon())

function StubIcon() {
  return function StubIcon() {
    return <svg />
  }
}

const config = {
  ...defaultConfiguration,
  project: { ...defaultConfiguration.project, hide_ory_branding: true },
}

const components = { Page: { Header: () => null } }

function buttonNode(name: string, labelId: number, label: string): UiNode {
  return {
    type: "input",
    group: "lookup_secret",
    attributes: {
      name,
      type: "submit",
      value: "true",
      disabled: false,
      node_type: "input",
    },
    messages: [],
    meta: { label: { id: labelId, text: label, type: "info" } },
  } as unknown as UiNode
}

function textNode(id: string, text: object): UiNode {
  return {
    type: "text",
    group: "lookup_secret",
    attributes: { id, text, node_type: "text" },
    messages: [],
    meta: {},
  } as unknown as UiNode
}

function renderWithLookupSecretNodes(lookupSecretNodes: UiNode[]) {
  const flow = SettingsFlowFromJSON(settingsFlow)
  flow.ui.nodes = [
    ...flow.ui.nodes.filter((node) => node.group !== "lookup_secret"),
    ...lookupSecretNodes,
  ]
  render(<Settings flow={flow} config={config} components={components} />)
}

const usedCode = {
  id: 1050014,
  text: "Secret was used at 2026-08-18 12:00:03 +0000 UTC",
  type: "info",
  context: {
    used_at: "2026-08-18T12:00:03Z",
    used_at_unix: 1787054403,
  },
}

const unusedCodes = ["k3x9q2mf", "p8w1z7ne", "a4r6t0vb"].map((secret) => ({
  id: 1050009,
  text: secret,
  type: "info",
  context: { secret },
}))

test("should not render the raw Kratos used-code text", () => {
  renderWithLookupSecretNodes([
    textNode("lookup_secret_codes", {
      id: 1050015,
      text: `${unusedCodes.map((code) => code.text).join(", ")}, ${usedCode.text}`,
      type: "info",
      context: { secrets: [...unusedCodes, usedCode] },
    }),
    buttonNode("lookup_secret_disable", 1050016, "Disable this method"),
    buttonNode(
      "lookup_secret_regenerate",
      1050008,
      "Generate new backup recovery codes",
    ),
  ])

  const grid = screen.getByTestId(
    "ory/screen/settings/group/recovery_code/codes",
  )
  const usedLabel = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date("2026-08-18T12:00:03Z"))
  expect(grid).not.toHaveTextContent("Secret was used at")
  expect(grid).toHaveTextContent(`Used ${usedLabel}`)
})

test("should show the remaining count from the settings node before reveal", () => {
  renderWithLookupSecretNodes([
    textNode("lookup_secret_remaining", {
      id: 1050025,
      text: "You have 8 of 12 backup recovery codes left.",
      type: "info",
      context: { remaining_codes: 8, total_codes: 12 },
    }),
    buttonNode("lookup_secret_reveal", 1050007, "Reveal backup recovery codes"),
    buttonNode("lookup_secret_disable", 1050016, "Disable this method"),
  ])

  expect(screen.getByText("8 of 12").parentElement).toHaveTextContent(
    /^8 of 12 codes left$/,
  )
})
