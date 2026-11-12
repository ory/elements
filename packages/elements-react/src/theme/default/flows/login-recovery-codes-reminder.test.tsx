// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LoginFlowFromJSON } from "@ory/client-fetch"
import {
  Node,
  OryCard,
  OryForm,
  OryNodeButtonProps,
  useOryFlow,
} from "@ory/elements-react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import loginFlow from "../../../../.stub-responses/login/2fa/lookup_secret/initial-form.json"
import { fakeJsonResponse } from "../../../tests/jest/fake-response"
import { defaultConfiguration } from "../../../tests/jest/test-utils"
import { useCardHeaderText } from "../utils/constructCardHeader"
import { Login } from "./login"

// jsdom only implements same-document navigation, so the targets are fragments
// of the test page and `location.href` shows the URL that was assigned.
const returnTo = "http://localhost/#return-to"
const settingsUiUrl = "http://localhost/#settings"

const config = {
  ...defaultConfiguration,
  project: {
    ...defaultConfiguration.project,
    hide_ory_branding: true,
    settings_ui_url: settingsUiUrl,
  },
}

// The default header calls `useSession`, and Jest maps
// `@ory/elements-react/client` to the core entry point, which lacks it.
function CardHeader() {
  const context = useOryFlow()
  const { title } = useCardHeaderText(context.flow.ui, context)
  return <h2>{title}</h2>
}

const components = { Card: { Header: CardHeader } }

const reminderTitle = "You're running low on backup codes"

beforeEach(async () => {
  const raw = fakeJsonResponse({
    session: { id: "session-id" },
    continue_with: [
      { action: "redirect_browser_to", redirect_browser_to: returnTo },
    ],
    lookup_secret: { remaining_codes: 2, total_codes: 12 },
  })
  jest
    .spyOn(await import("../../../util/client"), "frontendClient")
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    .mockReturnValue({
      createBrowserLogoutFlow: jest.fn().mockResolvedValue({
        logout_url: "http://localhost/#logout",
        logout_token: "logout-token",
      }),
      updateLoginFlowRaw: jest
        .fn()
        .mockResolvedValue({ raw, value: () => raw.json() }),
    } as any)
})

afterEach(() => {
  jest.restoreAllMocks()
  window.history.replaceState(null, "", "/")
})

function renderLogin(
  children?: React.ReactNode,
  overrides: typeof components & {
    Node?: { Button?: React.ComponentType<OryNodeButtonProps> }
  } = components,
) {
  render(
    <Login
      flow={LoginFlowFromJSON(loginFlow)}
      config={config}
      components={overrides}
    >
      {children}
    </Login>,
  )
}

function submitBackupCode() {
  fireEvent.change(screen.getByTestId("ory/form/node/input/lookup_secret"), {
    target: { value: "k3x9q2mf" },
  })
  fireEvent.click(screen.getByTestId("ory/form/node/button/method"))
}

test("should remind about low backup codes and continue to the login's redirect", async () => {
  renderLogin()
  expect(
    await screen.findByTestId("ory/screen/login/action/logout"),
  ).toBeInTheDocument()

  submitBackupCode()

  expect(
    await screen.findByRole("heading", { name: reminderTitle }),
  ).toBeInTheDocument()
  expect(window.location.href).toBe("http://localhost/")
  expect(
    screen.getAllByRole("button").map((button) => button.textContent),
  ).toEqual(["Generate new codes", "Continue"])
  expect(screen.queryAllByRole("link")).toEqual([])

  fireEvent.click(screen.getByTestId("ory/form/node/button/reminder_continue"))

  expect(window.location.href).toBe(returnTo)
})

test("should send the user to the settings UI to generate new codes", async () => {
  renderLogin()
  submitBackupCode()
  await screen.findByRole("heading", { name: reminderTitle })

  fireEvent.click(
    screen.getByTestId("ory/form/node/button/lookup_secret_reminder_generate"),
  )

  expect(window.location.href).toBe(settingsUiUrl)
})

function IntentButton({ node, buttonProps, intent }: OryNodeButtonProps) {
  return (
    <button
      {...buttonProps}
      data-testid={`ory/form/node/button/${node.attributes.name}`}
      data-intent={intent}
    >
      {node.meta.label?.text}
    </button>
  )
}

test("should make generating new codes the primary action", async () => {
  renderLogin(undefined, { ...components, Node: { Button: IntentButton } })
  submitBackupCode()
  await screen.findByRole("heading", { name: reminderTitle })

  expect(
    screen.getByRole("button", { name: "Generate new codes" }),
  ).toHaveAttribute("data-intent", "primary")
  expect(screen.getByRole("button", { name: "Continue" })).toHaveAttribute(
    "data-intent",
    "secondary",
  )
})

function CustomLoginForm() {
  const { flow } = useOryFlow()
  return (
    <OryCard>
      <OryForm>
        {flow.ui.nodes.map((node, index) => (
          <Node key={index} node={node} />
        ))}
      </OryForm>
    </OryCard>
  )
}

test("should follow the login's redirect right away when the login renders custom children", async () => {
  renderLogin(<CustomLoginForm />)
  submitBackupCode()

  await waitFor(() => expect(window.location.href).toBe(returnTo))
  expect(
    screen.queryByTestId("ory/form/node/button/reminder_continue"),
  ).not.toBeInTheDocument()
})
