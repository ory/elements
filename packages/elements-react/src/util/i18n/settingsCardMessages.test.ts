// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiNode, UiNodeGroupEnum } from "@ory/client-fetch"
import { settingsCardMessages } from "./settingsCardMessages"

const passwordSubmit = (labelId: number) =>
  ({
    type: "input",
    group: UiNodeGroupEnum.Password,
    attributes: {
      node_type: "input",
      name: "method",
      type: "submit",
      value: "password",
    },
    messages: [],
    meta: { label: { id: labelId, text: "", type: "info" } },
  }) as unknown as UiNode

test("should offer to set a password when the identity has none", () => {
  const { title, description } = settingsCardMessages(
    UiNodeGroupEnum.Password,
    [passwordSubmit(1050026)],
  )
  expect(title.id).toBe("settings.password.set.title")
  expect(description.id).toBe("settings.password.set.description")
})

test("should offer to change an existing password", () => {
  const { title, description } = settingsCardMessages(
    UiNodeGroupEnum.Password,
    [passwordSubmit(1070003)],
  )
  expect(title.id).toBe("settings.password.title")
  expect(description.id).toBe("settings.password.description")
})
