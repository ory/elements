// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, LoginFlowFromJSON } from "@ory/client-fetch"
import { render, screen, within } from "@testing-library/react"
import loginOidc from "../../../../../.stub-responses/login/1fa/identifier_first/oidc/standalone/initial-form.json"
import { OryProvider } from "../../../../context/provider"
import { defaultConfiguration } from "../../../../tests/jest/test-utils"
import { isUiNodeInput } from "../../../../util/utilFixSDKTypesHelper"
import { getOryComponents } from "../default-components"
import { DefaultButtonSocial, DefaultSocialButtonContainer } from "./sso"

jest.mock("../../provider-logos", () => ({
  __esModule: true,
  default: {},
}))

const pillTestId = "ory/form/node/sso/last-used"

function ssoNodes(providers: string[]) {
  return LoginFlowFromJSON(loginOidc)
    .ui.nodes.filter(isUiNodeInput)
    .filter(
      (node) =>
        node.group === "oidc" &&
        providers.includes(String(node.attributes.value)),
    )
}

function renderSocialButtons({
  providers,
  lastUsed = {},
  showLastUsedMethod = true,
  badgeLabel,
}: {
  providers: string[]
  lastUsed?: Record<string, boolean | undefined>
  showLastUsedMethod?: boolean
  badgeLabel?: string
}) {
  const nodes = ssoNodes(providers)
  const flow = LoginFlowFromJSON(loginOidc)

  return render(
    <OryProvider
      flowType={FlowType.Login}
      flow={{ ...flow, ui: { ...flow.ui, nodes } }}
      config={{
        ...defaultConfiguration,
        project: {
          ...defaultConfiguration.project,
          show_last_used_method: showLastUsedMethod,
        },
        intl: {
          locale: "en",
          customTranslations: badgeLabel
            ? { en: { "login.last-used-badge": badgeLabel } }
            : undefined,
        },
      }}
      components={getOryComponents()}
      lastUsedMethodStorage={{
        get: () => new Promise(() => {}),
        set: () => Promise.resolve(),
      }}
    >
      <DefaultSocialButtonContainer nodes={nodes}>
        {nodes.map((node) => (
          <DefaultButtonSocial
            key={String(node.attributes.value)}
            node={node}
            attributes={node.attributes}
            provider={String(node.attributes.value)}
            isSubmitting={false}
            buttonProps={{
              type: "submit",
              name: node.attributes.name,
              value: String(node.attributes.value),
              onClick: () => {},
            }}
            isLastUsed={lastUsed[String(node.attributes.value)]}
          />
        ))}
      </DefaultSocialButtonContainer>
    </OryProvider>,
  )
}

function socialButton(name: string) {
  return screen.getByRole("button", { name: `Sign in with ${name}` })
}

test("should render the pill on the matching button with two providers", () => {
  renderSocialButtons({
    providers: ["google", "github"],
    lastUsed: { google: true, github: false },
  })

  const google = socialButton("Google")
  const pill = within(google).getByTestId(pillTestId)
  expect(pill).toHaveTextContent("Last used")
  expect(google).toHaveAccessibleDescription("Last used")
  expect(within(google).getByText("Sign in with Google")).toBeVisible()
  expect(screen.getAllByTestId(pillTestId)).toHaveLength(1)
  expect(socialButton("GitHub")).not.toHaveAccessibleDescription()
})

test("should render the pill on the matching button with four providers", () => {
  renderSocialButtons({
    providers: ["google", "github", "x", "linkedin"],
    lastUsed: { github: true },
  })

  const github = socialButton("GitHub")
  const pill = within(github).getByTestId(pillTestId)
  expect(pill).toHaveTextContent("Last used")
  expect(github).toHaveAccessibleDescription("Last used")
  expect(within(github).queryByText("Sign in with GitHub")).toBeNull()
  expect(screen.getAllByTestId(pillTestId)).toHaveLength(1)
})

test("should show a custom badge label on the pill and in the accessible description", () => {
  const badgeLabel = "Zuletzt auf diesem Gerät verwendet"
  const iconOnly = renderSocialButtons({
    providers: ["google", "github", "x", "linkedin"],
    lastUsed: { github: true },
    badgeLabel,
  })
  const iconOnlyPill = within(socialButton("GitHub")).getByTestId(pillTestId)
  expect(iconOnlyPill).toHaveTextContent(badgeLabel)
  expect(socialButton("GitHub")).toHaveAccessibleDescription(badgeLabel)
  iconOnly.unmount()

  renderSocialButtons({
    providers: ["google", "github"],
    lastUsed: { google: true },
    badgeLabel,
  })
  const labeledPill = within(socialButton("Google")).getByTestId(pillTestId)
  expect(labeledPill).toHaveTextContent(badgeLabel)
  expect(socialButton("Google")).toHaveAccessibleDescription(badgeLabel)
})

test("should not render the pill when isLastUsed is false or undefined", () => {
  renderSocialButtons({
    providers: ["google", "github"],
    lastUsed: { google: false },
  })

  expect(socialButton("Google")).toBeInTheDocument()
  expect(socialButton("GitHub")).toBeInTheDocument()
  expect(screen.queryByTestId(pillTestId)).toBeNull()
})
