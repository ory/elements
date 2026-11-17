// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, LoginFlowFromJSON } from "@ory/client-fetch"
import { fireEvent, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import loginFlow from "../../.stub-responses/login/1fa/none/initial-form.json"
import { defaultConfiguration } from "../tests/jest/test-utils"
import { getOryComponents } from "../theme/default"
import {
  readLastIdentifier,
  rememberLastIdentifier,
} from "../util/lastIdentifier"
import { OryProvider } from "./provider"

beforeEach(() => {
  window.sessionStorage.clear()
  rememberLastIdentifier("a@example.com")
})

afterEach(() => {
  jest.restoreAllMocks()
})

function provider() {
  return (
    <OryProvider
      flowType={FlowType.Login}
      flow={LoginFlowFromJSON(loginFlow)}
      config={defaultConfiguration}
      components={getOryComponents()}
    >
      <form data-testid="native-form" />
    </OryProvider>
  )
}

function dispatchFormData(form: HTMLElement, formData: unknown) {
  const event = new Event("formdata")
  Object.defineProperty(event, "formData", { value: formData })
  fireEvent(form, event)
}

const credentialFields = [
  "passkey_login",
  "passkey_register",
  "webauthn_login",
  "webauthn_register",
]
credentialFields.forEach((field) => {
  test(`should forget the identifier when a native submission carries ${field}`, () => {
    render(provider())
    const data = new FormData()
    data.set(field, "credential")

    dispatchFormData(screen.getByTestId("native-form"), data)

    expect(readLastIdentifier()).toBeUndefined()
  })

  test(`should keep the identifier when ${field} is empty`, () => {
    render(provider())
    const data = new FormData()
    data.set(field, "")

    dispatchFormData(screen.getByTestId("native-form"), data)

    expect(readLastIdentifier()).toBe("a@example.com")
  })
})

test("should keep the identifier for a form without a credential", () => {
  render(provider())
  const data = new FormData()
  data.set("identifier", "a@example.com")
  data.set("method", "password")
  data.set("passkey_settings_register", "credential")

  dispatchFormData(screen.getByTestId("native-form"), data)

  expect(readLastIdentifier()).toBe("a@example.com")
})
;[undefined, null, { passkey_login: "credential" }].forEach((formData) => {
  test(`should keep the identifier when formdata is ${JSON.stringify(formData)}`, () => {
    render(provider())

    dispatchFormData(screen.getByTestId("native-form"), formData)

    expect(readLastIdentifier()).toBe("a@example.com")
  })
})

test("should forget the identifier when a later entry carries a credential", () => {
  render(provider())
  const data = new FormData()
  data.append("passkey_login", "")
  data.append("passkey_login", "credential")

  dispatchFormData(screen.getByTestId("native-form"), data)

  expect(readLastIdentifier()).toBeUndefined()
})

test("should keep the identifier for native submissions after unmount", () => {
  const { unmount } = render(provider())
  unmount()
  render(<form data-testid="unmounted-form" />)
  const data = new FormData()
  data.set("passkey_login", "credential")

  dispatchFormData(screen.getByTestId("unmounted-form"), data)

  expect(readLastIdentifier()).toBe("a@example.com")
})

test("should not register a formdata listener during server rendering", () => {
  const addEventListener = jest.spyOn(document, "addEventListener")

  renderToString(provider())

  expect(
    addEventListener.mock.calls.filter(([type]) => type === "formdata"),
  ).toHaveLength(0)
  expect(readLastIdentifier()).toBe("a@example.com")
})
