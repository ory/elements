// Copyright © 2025 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  AuthenticatorAssuranceLevel,
  FlowType,
  LoginFlow,
  LogoutFlow,
  OAuth2Client,
  UiContainer,
  UiNodeGroupEnum,
} from "@ory/client-fetch"
import * as oryFlow from "@ory/elements-react"
import {
  ConsentFlow,
  FlowContextValue,
  FormState,
  FormStateProvideIdentifier,
} from "@ory/elements-react"
import { render, screen } from "@testing-library/react"
import React from "react"
import { IntlProvider } from "react-intl"
import enMessages from "../../../../locales/en.json"
import { defaultConfiguration } from "../../../../tests/jest/test-utils"
import * as uiUtils from "../../../../util/ui"
import * as logout from "../../utils/logout"
import { DefaultCardFooter } from "./footer"

// Define interfaces for our mock options and returns
interface MockOptions {
  flowType?:
    | FlowType.Login
    | FlowType.Registration
    | FlowType.Recovery
    | FlowType.Verification
    | FlowType.Settings
    | FlowType.OAuth2Consent
  refresh?: boolean
  requestedAal?: AuthenticatorAssuranceLevel | undefined
  formState?: FormState
  registrationEnabled?: boolean
  hideRegistrationLink?: boolean
  authMethods?: string[]
  visibleAuthMethods?: string[]
  hasSsoNodes?: boolean
  returnTo?: string
  hasLogout?: boolean
  didLoadLogout?: boolean
}

// Mock the necessary hooks
jest.mock("@ory/elements-react", (): unknown => ({
  ...jest.requireActual("@ory/elements-react"),
  useOryFlow: jest.fn(),
  useOryConfiguration: jest.fn(),
  useComponents: jest.fn(
    (): {
      Node: {
        Button: React.FC<{ attributes: { value: string }; node: unknown }>
        Checkbox: React.FC<{ attributes: unknown; node: unknown }>
      }
    } => ({
      Node: {
        Button: ({ attributes }) => <button>{attributes.value}</button>,
        Checkbox: () => <input type="checkbox" />,
      },
    }),
  ),
}))

jest.mock("../../utils/logout", () => ({
  useClientLogout: jest.fn(),
}))

jest.mock("../../../../util/ui", (): unknown => ({
  ...jest.requireActual("../../../../util/ui"),
  nodesToAuthMethodGroups: jest.fn(),
  useNodeGroupsWithVisibleNodes: jest.fn((): UiNodeGroupEnum[] => []),
  visibleAuthMethodGroups: jest.fn((): UiNodeGroupEnum[] => []),
  hasSingleSignOnNodes: jest.fn((): boolean => false),
}))

describe("DefaultCardFooter", () => {
  describe("LoginCardFooter", () => {
    beforeEach(() => {
      jest.clearAllMocks()
    })

    const setupMocks = (options: MockOptions = {}) => {
      const {
        flowType = FlowType.Login,
        refresh = false,
        requestedAal = undefined,
        formState = {
          current: "provide_identifier",
        } as FormStateProvideIdentifier,
        registrationEnabled = true,
        hideRegistrationLink = false,
        authMethods = [],
        visibleAuthMethods = authMethods,
        hasSsoNodes = false,
        returnTo = "https://example.com",
        hasLogout = false,
        didLoadLogout = false,
      } = options

      jest.spyOn(oryFlow, "useOryConfiguration").mockReturnValue({
        project: {
          ...defaultConfiguration.project,
          registration_enabled: registrationEnabled,
          hide_registration_link: hideRegistrationLink,
        },
        sdk: {
          url: "https://example.com",
          frontend: {} as any,
        },
      })

      jest.spyOn(oryFlow, "useOryFlow").mockReturnValue({
        flowType,
        flow: {
          ui: {
            nodes: [],
            action: "https://example.com/action",
            method: "POST",
          } as UiContainer,
          refresh,
          requested_aal: requestedAal,
          return_to: returnTo,
        } as LoginFlow,
        formState: formState,
      } as FlowContextValue)

      jest.spyOn(logout, "useClientLogout").mockReturnValue({
        logoutFlow: hasLogout
          ? ({ logout_url: "https://logout.com" } as LogoutFlow)
          : undefined,
        didLoad: didLoadLogout,
      })

      // Mock nodesToAuthMethodGroups with proper typing
      jest
        .spyOn(uiUtils, "nodesToAuthMethodGroups")
        .mockReturnValue(authMethods as UiNodeGroupEnum[])

      jest
        .spyOn(uiUtils, "visibleAuthMethodGroups")
        .mockReturnValue(visibleAuthMethods as UiNodeGroupEnum[])

      jest.spyOn(uiUtils, "hasSingleSignOnNodes").mockReturnValue(hasSsoNodes)
    }

    const renderWithIntl = (ui: React.ReactNode) => {
      return render(
        <IntlProvider locale="en" messages={enMessages}>
          {ui}
        </IntlProvider>,
      )
    }

    it("renders null if flow type is not login", () => {
      setupMocks({ flowType: FlowType.Registration })
      renderWithIntl(<DefaultCardFooter />)
      expect(screen.queryByText(/Sign up/i)).not.toBeInTheDocument()
    })

    it("renders registration link when in provide_identifier state", () => {
      setupMocks({
        registrationEnabled: true,
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/action/register"),
      ).toBeInTheDocument()
    })

    it("does not render registration link when registration is disabled", () => {
      setupMocks({
        registrationEnabled: false,
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.queryByTestId("ory/screen/login/action/register"),
      ).not.toBeInTheDocument()
    })

    it("does not render registration link when hide_registration_link is true", () => {
      setupMocks({
        registrationEnabled: true,
        hideRegistrationLink: true,
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.queryByTestId("ory/screen/login/action/register"),
      ).not.toBeInTheDocument()
    })

    it("renders registration link when hide_registration_link is undefined (default false)", () => {
      setupMocks({
        registrationEnabled: true,
        // hideRegistrationLink intentionally omitted — defaults to false (show)
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/action/register"),
      ).toBeInTheDocument()
    })

    it("renders logout link when flow.refresh is true", () => {
      setupMocks({ refresh: true, hasLogout: true, didLoadLogout: true })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/action/logout"),
      ).toBeInTheDocument()
    })

    it("renders logout link when requested_aal is aal2", () => {
      setupMocks({
        requestedAal: AuthenticatorAssuranceLevel.Aal2,
        hasLogout: true,
        didLoadLogout: true,
        authMethods: ["totp", "code"],
        formState: {
          current: "select_method",
          isReady: true,
          isSubmitting: false,
        },
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/action/logout"),
      ).toBeInTheDocument()
    })

    it("renders method selection link when multiple auth methods exist", () => {
      setupMocks({
        formState: { current: "method_active" } as FormState,
        authMethods: ["password", "totp"],
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/mfa/action/selectMethod"),
      ).toBeInTheDocument()
    })

    it("does not render method selection link when only one auth method is visible", () => {
      setupMocks({
        formState: { current: "method_active" } as FormState,
        authMethods: ["password", "passkey"],
        visibleAuthMethods: ["password"],
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.queryByTestId("ory/screen/login/mfa/action/selectMethod"),
      ).not.toBeInTheDocument()
    })

    it("renders method selection link when SSO providers accompany a single visible auth method", () => {
      setupMocks({
        formState: { current: "method_active" } as FormState,
        authMethods: ["password"],
        visibleAuthMethods: ["password"],
        hasSsoNodes: true,
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/mfa/action/selectMethod"),
      ).toBeInTheDocument()
    })

    it("renders method selection link when multiple auth methods are visible", () => {
      setupMocks({
        formState: { current: "method_active" } as FormState,
        authMethods: ["password", "passkey"],
        visibleAuthMethods: ["password", "passkey"],
      })
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/login/mfa/action/selectMethod"),
      ).toBeInTheDocument()
    })

    it("renders cancel link for code auth method", () => {
      setupMocks({
        formState: {
          current: "method_active",
          method: "code",
        } as FormState,
        authMethods: ["code"],
      })
      renderWithIntl(<DefaultCardFooter />)
      // Updated to match the actual data-testid
      expect(
        screen.getByTestId("ory/screen/login/action/cancel"),
      ).toBeInTheDocument()
    })
  })

  describe("ConsentCardFooter", () => {
    beforeEach(() => {
      jest.clearAllMocks()
    })

    const setupConsentMocks = (requestUrl: string) => {
      jest.spyOn(oryFlow, "useOryFlow").mockReturnValue({
        flowType: FlowType.OAuth2Consent,
        flow: {
          ui: {
            nodes: [],
            action: "https://example.com/action",
            method: "POST",
          } as UiContainer,
          consent_request: {
            challenge: "consent-challenge",
            client: { client_name: "Example App" },
            request_url: requestUrl,
          },
        } as ConsentFlow,
        formState: { current: "provide_identifier" } as FormState,
      } as FlowContextValue)
    }

    const renderWithIntl = (ui: React.ReactNode) =>
      render(
        <IntlProvider locale="en" messages={enMessages}>
          {ui}
        </IntlProvider>,
      )

    it("announces the redirect for a redirect-based flow", () => {
      setupConsentMocks("https://ory.example.com/oauth2/auth?client_id=abcd")
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByTestId("ory/screen/consent/redirect-notice"),
      ).toHaveTextContent("Authorizing will redirect to Example App")
    })

    it("names the host of a client resolved from a metadata document", () => {
      const client = {
        client_id: "https://chatgpt.com/oauth/codex/abc/client.json",
        client_name: "Codex",
      } as OAuth2Client
      jest.spyOn(oryFlow, "useOryFlow").mockReturnValue({
        flowType: FlowType.OAuth2Consent,
        flow: {
          ui: {
            nodes: [],
            action: "https://example.com/action",
            method: "POST",
          } as UiContainer,
          consent_request: {
            challenge: "consent-challenge",
            client,
            request_url: "https://ory.example.com/oauth2/auth?client_id=abcd",
          },
        } as ConsentFlow,
        formState: { current: "provide_identifier" } as FormState,
      } as FlowContextValue)
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.getByText("Make sure you trust Codex (chatgpt.com)"),
      ).toBeInTheDocument()
      expect(screen.queryByText(/described itself/)).not.toBeInTheDocument()
    })

    it("omits the redirect notice for a device flow", () => {
      setupConsentMocks(
        "https://ory.example.com/oauth2/device/verify?client_id=abcd",
      )
      renderWithIntl(<DefaultCardFooter />)
      expect(
        screen.queryByTestId("ory/screen/consent/redirect-notice"),
      ).not.toBeInTheDocument()
      // The rest of the footer still renders, so the missing notice is the
      // only difference.
      expect(
        screen.getByText("Make sure you trust Example App"),
      ).toBeInTheDocument()
    })
  })
})
