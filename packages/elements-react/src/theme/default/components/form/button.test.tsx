// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OryNodeButtonProps, UiNodeInput } from "@ory/elements-react"
import { render, screen } from "@testing-library/react"
import { IntlProvider } from "react-intl"
import { buttonStyles, DefaultButton } from "./button"

function renderButton(name: string, intent: OryNodeButtonProps["intent"]) {
  const node = {
    type: "input",
    group: "default",
    attributes: {
      name,
      type: "button",
      value: "",
      disabled: false,
      node_type: "input",
    },
    messages: [],
    meta: {},
  } as unknown as UiNodeInput
  render(
    <IntlProvider locale="en">
      <DefaultButton
        node={node}
        attributes={node.attributes}
        isSubmitting={false}
        intent={intent}
        buttonProps={{ type: "button", name, value: "", onClick: jest.fn() }}
      />
    </IntlProvider>,
  )
  return screen.getByRole("button")
}

const cases: {
  name: string
  intent: OryNodeButtonProps["intent"]
  expected: "primary" | "secondary"
}[] = [
  { name: "method", intent: undefined, expected: "primary" },
  { name: "reminder_continue", intent: undefined, expected: "secondary" },
  { name: "method", intent: "secondary", expected: "secondary" },
  { name: "reminder_continue", intent: "primary", expected: "primary" },
]

cases.forEach(({ name, intent, expected }) => {
  test(`should style ${name} with intent ${intent} as ${expected}`, () => {
    expect(renderButton(name, intent).className).toBe(
      buttonStyles({ intent: expected }),
    )
  })
})
