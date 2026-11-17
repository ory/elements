// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  FlowType,
  UiNode,
  UiNodeGroupEnum,
  UiTextTypeEnum,
} from "@ory/client-fetch"
import {
  CardHeaderTextOptions,
  useCardHeaderText,
} from "../constructCardHeader"
import { renderHook } from "@testing-library/react"
import { PropsWithChildren } from "react"
import { IntlProvider } from "../../../../context/intl-context"
import { OryLocales } from "../../../../locales"

console.error = jest.fn()

const password: UiNode = {
  group: "password",
  type: "text",
  attributes: {
    node_type: "input",
    name: "password",
    type: "password",
    value: "",
    disabled: false,
  },
  messages: [],
  meta: {},
}

const oidc: UiNode = {
  group: "oidc",
  type: "text",
  attributes: {
    node_type: "input",
    name: "oidc",
    type: "hidden",
    value: "",
    disabled: false,
  },
  messages: [],
  meta: {},
}

const code: UiNode = {
  group: "code",
  type: "text",
  attributes: {
    node_type: "input",
    name: "code",
    type: "text",
    value: "",
    disabled: false,
  },
  messages: [],
  meta: {},
}

const passkey: UiNode = {
  group: "passkey",
  type: "text",
  attributes: {
    node_type: "input",
    name: "passkey",
    type: "text",
    value: "",
    disabled: false,
  },
  messages: [],
  meta: {},
}

const aal2Nodes: Record<string, UiNode> = {
  webauthn: {
    group: "webauthn",
    type: "input",
    attributes: {
      node_type: "input",
      name: "webauthn_login",
      type: "hidden",
      value: "",
      disabled: false,
    },
    messages: [],
    meta: {},
  },
  totp: {
    group: "totp",
    type: "input",
    attributes: {
      node_type: "input",
      name: "totp_code",
      type: "text",
      value: "",
      disabled: false,
    },
    messages: [],
    meta: {},
  },
  lookup_secret: {
    group: "lookup_secret",
    type: "input",
    attributes: {
      node_type: "input",
      name: "lookup_secret",
      type: "text",
      value: "",
      disabled: false,
    },
    messages: [],
    meta: {},
  },
}

const defaultGroup: UiNode = {
  group: "default",
  type: "input",
  attributes: {
    node_type: "input",
    name: "traits.email",
    type: "text",
    value: "",
    disabled: false,
    label: {
      text: "Email",
      type: UiTextTypeEnum.Info,
      id: 9999,
    },
  },
  messages: [],
  meta: {
    label: {
      text: "Email",
      type: UiTextTypeEnum.Info,
      id: 9999,
    },
  },
}

const identifierFirst: UiNode = {
  group: "identifier_first",
  type: "input",
  attributes: {
    node_type: "input",
    name: "identifier_first",
    type: "text",
    value: "",
    disabled: false,
  },
  messages: [],
  meta: {
    label: {
      text: "Email",
      type: UiTextTypeEnum.Info,
      id: 9999,
    },
  },
}

const identifierFirstPhone: UiNode = {
  group: "identifier_first",
  type: "input",
  attributes: {
    node_type: "input",
    name: "identifier_first",
    type: "text",
    value: "",
    disabled: false,
  },
  messages: [],
  meta: {
    label: {
      text: "Phone number",
      type: UiTextTypeEnum.Info,
      id: 9999,
    },
  },
}

const profileSubmit: UiNode = {
  type: "input",
  group: "profile",
  attributes: {
    name: "method",
    type: "submit",
    value: "profile",
    disabled: false,
    node_type: "input",
  },
  messages: [],
  meta: {
    label: {
      id: 1040001,
      text: "Sign up",
      type: "info",
    },
  },
}

const combinations = {
  oidc,
  code,
  passkey,
  webauthn: aal2Nodes.webauthn,
  defaultGroup,
  identifierFirst,
  password,
  identifierFirstPhone,
  default_and_password: [defaultGroup, password],
  default_and_code: [defaultGroup, code],
  default_and_oidc: [defaultGroup, oidc],
  default_and_passkeys: [defaultGroup, passkey],
  default_and_webauthn: [defaultGroup, aal2Nodes.webauthn],
  idenfier_first_and_oidc: [identifierFirst, oidc],
  profile_first_registration: [defaultGroup, profileSubmit],
}

const wrapper =
  (lang: string) =>
  ({ children }: PropsWithChildren) => (
    <IntlProvider locale={lang}>{children}</IntlProvider>
  )

describe("constructCardHeaderText", () => {
  for (const lang of Object.keys(OryLocales)) {
    describe("language=" + lang, () => {
      for (const flowType of [
        FlowType.Login,
        FlowType.Registration,
        FlowType.Verification,
        FlowType.Recovery,
        FlowType.Settings,
      ] as const) {
        describe("flowType=" + flowType, () => {
          for (const refresh of [true, false]) {
            // Yes, it doesn't make sense to test other flows with refresh enabled, but it doesn't hurt, and typescript is dumb here.
            describe("refresh=" + refresh, () => {
              const opts = {
                flowType,
                flow: { refresh },
              }
              for (const [key, value] of Object.entries(combinations)) {
                describe("combination=" + key, () => {
                  test("constructCardHeaderText", () => {
                    const res = renderHook(
                      () =>
                        useCardHeaderText(
                          {
                            nodes: Array.isArray(value) ? value : [value],
                            action: "",
                            method: "",
                          },
                          opts as CardHeaderTextOptions,
                        ),
                      { wrapper: wrapper(lang) },
                    )
                    expect(res.result.current).toMatchSnapshot()
                  })
                })
              }
            })
          }
        })
      }

      test("constructCardHeaderText on account linking", () => {
        const res = renderHook(
          () =>
            useCardHeaderText(
              {
                nodes: [defaultGroup],
                action: "",
                method: "",
                messages: [
                  {
                    id: 1010016,
                    text: "",
                    type: "error",
                    context: {
                      duplicateIdentifier: "duplicateIdentifier",
                      provider: "provider",
                    },
                  },
                ],
              },
              { flowType: FlowType.Login, flow: { refresh: false } },
            ),
          { wrapper: wrapper(lang) },
        )
        expect(res.result.current).toMatchSnapshot()
      })

      test("constructCardHeaderText on 2fa login - multi", () => {
        const res = renderHook(
          () =>
            useCardHeaderText(
              {
                nodes: Object.values(aal2Nodes),
                action: "",
                method: "POST",
                messages: [
                  { id: 1010004, text: "", type: "info", context: {} },
                ],
              },
              {
                flowType: FlowType.Login,
                flow: { refresh: false, requested_aal: "aal2" },
                formState: {
                  current: "select_method",
                  isReady: true,
                  isSubmitting: false,
                },
              },
            ),
          { wrapper: wrapper(lang) },
        )
        expect(res.result.current).toMatchSnapshot()
      })

      for (const method of ["webauthn", "totp", "lookup_secret"]) {
        test(`constructCardHeaderText on 2fa login - ${method}`, () => {
          const res = renderHook(
            () =>
              useCardHeaderText(
                {
                  nodes: [aal2Nodes[method]],
                  action: "",
                  method: "POST",
                  messages: [
                    { id: 1010004, text: "", type: "info", context: {} },
                  ],
                },
                {
                  flowType: FlowType.Login,
                  flow: { refresh: false, requested_aal: "aal2" },
                  formState: {
                    current: "method_active",
                    method: method as UiNodeGroupEnum,
                    isReady: true,
                    isSubmitting: false,
                  },
                },
              ),
            { wrapper: wrapper(lang) },
          )
          expect(res.result.current).toMatchSnapshot()
        })
      }

      test("constructCardHeaderText on consent screen", () => {
        const res = renderHook(
          () =>
            useCardHeaderText(
              {
                nodes: [],
                action: "",
                method: "",
                messages: [],
              },
              {
                flowType: FlowType.OAuth2Consent,
                flow: {
                  consent_request: {
                    challenge: "consent-challenge",
                    client: { client_name: "Client Test" },
                  },
                  session: { id: "session-id" },
                },
              },
            ),
          { wrapper: wrapper(lang) },
        )
        expect(res.result.current).toMatchSnapshot()
      })
    })
  }

  describe("messageId on refresh and aal2 login flows", () => {
    const codeSentFormState = {
      current: "method_active",
      method: "code" as UiNodeGroupEnum,
      isReady: true,
      isSubmitting: false,
    } as const

    const selectMethodFormState = {
      current: "select_method",
      isReady: true,
      isSubmitting: false,
    } as const

    test("should set messageId to 1010025 on refresh login when the code was sent", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            { nodes: [code], action: "", method: "POST", messages: [] },
            {
              flowType: FlowType.Login,
              flow: { refresh: true },
              formState: codeSentFormState,
            },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current).toEqual({
        title: "Reauthenticate",
        description:
          "A code was sent to your address. If you didn't receive it, please try again.",
        messageId: "1010025",
      })
    })

    test("should set messageId to 1010025 on aal2 login when the code was sent", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            { nodes: [code], action: "", method: "POST", messages: [] },
            {
              flowType: FlowType.Login,
              flow: { refresh: false, requested_aal: "aal2" },
              formState: codeSentFormState,
            },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current).toEqual({
        title: "Second factor authentication",
        description:
          "A code was sent to your address. If you didn't receive it, please try again.",
        messageId: "1010025",
      })
    })

    test("should not set messageId on refresh login before the code is sent", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            { nodes: [code], action: "", method: "POST", messages: [] },
            {
              flowType: FlowType.Login,
              flow: { refresh: true },
              formState: selectMethodFormState,
            },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current.messageId).toBeUndefined()
      expect(res.result.current.title).toBe("Reauthenticate")
    })

    test("should not set messageId on aal2 login before the code is sent", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            { nodes: [code], action: "", method: "POST", messages: [] },
            {
              flowType: FlowType.Login,
              flow: { refresh: false, requested_aal: "aal2" },
              formState: selectMethodFormState,
            },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current.messageId).toBeUndefined()
      expect(res.result.current.title).toBe("Second factor authentication")
    })

    test("should not set messageId on refresh login when no code node is present", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            { nodes: [password], action: "", method: "POST", messages: [] },
            {
              flowType: FlowType.Login,
              flow: { refresh: true },
              formState: codeSentFormState,
            },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current.messageId).toBeUndefined()
    })
  })

  describe("recovery codes reminder after a backup-code login", () => {
    function reminderHeader(remaining: number) {
      return renderHook(
        () =>
          useCardHeaderText(
            {
              nodes: [aal2Nodes.lookup_secret],
              action: "",
              method: "POST",
              messages: [],
            },
            {
              flowType: FlowType.Login,
              flow: { refresh: false, requested_aal: "aal2" },
              formState: {
                current: "recovery_codes_reminder",
                usage: { remaining, total: 12 },
                onContinue: () => {},
                isReady: true,
                isSubmitting: false,
              },
            },
          ),
        { wrapper: wrapper("en") },
      ).result.current
    }

    test("should warn about low backup codes with 2 codes left", () => {
      expect(reminderHeader(2)).toEqual({
        title: "You're running low on backup codes",
        description:
          "You have 2 backup recovery codes left. Generate new ones so you don't get locked out of your account.",
      })
    })

    test("should use the singular with 1 code left", () => {
      expect(reminderHeader(1)).toEqual({
        title: "You're running low on backup codes",
        description:
          "You have 1 backup recovery code left. Generate new ones so you don't get locked out of your account.",
      })
    })

    test("should say the last code was used with 0 codes left", () => {
      expect(reminderHeader(0)).toEqual({
        title: "That was your last backup code",
        description:
          "You have no backup recovery codes left. Generate new ones so you don't get locked out of your account.",
      })
    })
  })

  describe("verification code-sent message follows the delivery channel", () => {
    test("should use the phone message when the SMS code-sent message is present", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            {
              nodes: [code],
              action: "",
              method: "POST",
              messages: [
                {
                  id: 1080004,
                  type: UiTextTypeEnum.Info,
                  text: "ignored — looked up by id",
                },
              ],
            },
            { flowType: FlowType.Verification },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current).toEqual({
        title: "Verify your account",
        description:
          "A text message containing a verification code has been sent to the phone number you provided. If you have not received a text message, check the spelling of the number and make sure to use the number you registered with.",
        messageId: "1080004",
      })
    })

    test("should use the email message when the email code-sent message is present", () => {
      const res = renderHook(
        () =>
          useCardHeaderText(
            {
              nodes: [code],
              action: "",
              method: "POST",
              messages: [
                {
                  id: 1080003,
                  type: UiTextTypeEnum.Info,
                  text: "ignored — looked up by id",
                },
              ],
            },
            { flowType: FlowType.Verification },
          ),
        { wrapper: wrapper("en") },
      )
      expect(res.result.current).toEqual({
        title: "Verify your account",
        description:
          "An email containing a verification code has been sent to the email address you provided. If you have not received an email, check the spelling of the address and make sure to use the address you registered with.",
        messageId: "1080003",
      })
    })
  })
})

describe("consent header for a client resolved from a metadata document", () => {
  const header = (client: Record<string, unknown>) =>
    renderHook(
      () =>
        useCardHeaderText(
          { nodes: [], action: "", method: "", messages: [] },
          {
            flowType: FlowType.OAuth2Consent,
            flow: {
              consent_request: { challenge: "consent-challenge", client },
              session: {
                id: "session-id",
                identity: {
                  id: "identity-id",
                  schema_id: "default",
                  schema_url: "https://example.com/schema",
                  traits: { email: "user@example.com" },
                },
              },
            },
          },
        ),
      { wrapper: wrapper("en") },
    ).result.current

  test("names the host serving the document", () => {
    const text = header({
      client_id: "https://chatgpt.com/oauth/codex/abc/client.json",
      client_name: "Codex",
    })
    expect(text.title).toBe("Authorize Codex")
    expect(text.description).toBe(
      "An application served from chatgpt.com wants to access information associated with your account user@example.com.",
    )
  })

  test("falls back to the host when the document names no client", () => {
    const text = header({
      client_id: "https://chatgpt.com/oauth/codex/abc/client.json",
    })
    expect(text.title).toBe("Authorize chatgpt.com")
  })

  test("names no host for a client with a plain http ID", () => {
    const text = header({
      client_id: "http://app.example.com/client.json",
      client_name: "Example",
    })
    expect(text.title).toBe("Authorize Example")
    expect(text.description).not.toContain("app.example.com")
  })

  test("falls back to the client ID for a stored client without a name", () => {
    expect(header({ client_id: "abcd" }).title).toBe("Authorize abcd")
  })
})
