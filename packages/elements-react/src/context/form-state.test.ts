// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, UiNodeGroupEnum, UiText } from "@ory/client-fetch"
import { act, renderHook } from "@testing-library/react"
import { OryFlowContainer } from "../util"
import {
  formStateReducer,
  initFormStateMachine,
  useFormStateReducer,
} from "./form-state"

const init = {
  flowType: FlowType.Login,
  flow: { ui: { nodes: [] } },
} as unknown as OryFlowContainer

beforeEach(() => {
  console.log = jest.fn()
  console.warn = jest.fn()
  console.error = jest.fn()
})
test('should initialize with "provide_identifier" state', () => {
  const { result } = renderHook(() => useFormStateReducer(init))

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: false,
  })
})

test('should initialize with "settings" state for settings flows', () => {
  const { result } = renderHook(() =>
    useFormStateReducer({
      flowType: FlowType.Settings,
    } as unknown as OryFlowContainer),
  )

  const [state] = result.current
  expect(state).toEqual({
    current: "settings",
    isReady: true,
    isSubmitting: false,
  })
})

test('should transition to "method_active" state when "action_select_method" is dispatched', () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "action_select_method",
      method: UiNodeGroupEnum.Code,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "method_active",
    method: UiNodeGroupEnum.Code,
    isReady: true,
    isSubmitting: false,
  })
})

const activeMethods = ["link_recovery", "code_recovery", "code"]

activeMethods.forEach((activeMethod) => {
  test(`should parse state from flow on "action_flow_update" with active method = ${activeMethod}`, () => {
    const { result } = renderHook(() => useFormStateReducer(init))
    const [, dispatch] = result.current

    const mockFlow = {
      flowType: FlowType.Login,
      flow: {
        active: activeMethod,
        ui: { nodes: [] }, // Assuming nodes structure
      },
    } as unknown as OryFlowContainer

    act(() => {
      dispatch({
        type: "action_flow_update",
        flow: mockFlow,
      })
    })

    const [state] = result.current
    expect(state).toMatchSnapshot()
  })
})

test(`should parse state from flow on "action_flow_update" provide_identifier`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "",
      ui: { nodes: [] }, // Assuming nodes structure
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should parse state from flow on "action_flow_update" if password has validation error`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "",
      ui: {
        nodes: [
          {
            attributes: {
              autocomplete: "new-password",
              disabled: false,
              name: "password",
              node_type: "input",
              required: true,
              type: "password",
            },
            group: "password",
            messages: [
              {
                context: {
                  actual_length: 2,
                  min_length: 8,
                },
                id: 4000032,
                text: "The password must be at least 8 characters long, but got 2.",
                type: "error",
              },
            ],
            meta: {
              label: {
                id: 1070001,
                text: "Password",
                type: "info",
              },
            },
            type: "input",
          },
        ],
      }, // Assuming nodes structure
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "method_active",
    method: "password",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should ignore validation message on default group nodes`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "",
      ui: {
        nodes: [
          {
            attributes: {
              autocomplete: "email",
              disabled: false,
              name: "traits.email",
              node_type: "input",
              required: true,
              type: "email",
              value: "fdghj",
            },
            group: "default",
            messages: [
              {
                context: {
                  reason: '"fdghj" is not valid "email"',
                },
                id: 4000001,
                text: '"fdghj" is not valid "email"',
                type: "error",
              },
            ],
            meta: {
              label: {
                context: {
                  title: "E-Mail",
                },
                id: 1070002,
                text: "E-Mail",
                type: "info",
              },
            },
            type: "input",
          },
        ],
      }, // Assuming nodes structure
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should parse state from flow on "action_flow_update" when choosing method on registration`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Registration,
    flow: {
      active: "",
      ui: {
        nodes: [
          {
            attributes: {
              name: "screen",
              value: "previous",
            },
          },
        ],
      }, // Assuming nodes structure
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "select_method",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should parse state from flow on "action_flow_update" when choosing method on login`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "",
      ui: {
        nodes: [
          {
            group: "identifier_first",
            attributes: {
              name: "identifier",
              type: "hidden",
            },
          },
        ],
      }, // Assuming nodes structure
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "select_method",
    isReady: true,
    isSubmitting: false,
  })
})
;[(FlowType.Recovery, FlowType.Verification)].forEach((flowType) => {
  test(`should parse state from flow on "action_flow_update" ${flowType} provide_identifier`, () => {
    const { result } = renderHook(() => useFormStateReducer(init))
    const [, dispatch] = result.current

    const mockFlow = {
      flowType: FlowType.Recovery,
      flow: {
        state: "choose_method",
        active: "code",
        ui: { nodes: [] }, // Assuming nodes structure
      },
    } as unknown as OryFlowContainer

    act(() => {
      dispatch({
        type: "action_flow_update",
        flow: mockFlow,
      })
    })

    const [state] = result.current
    expect(state).toEqual({
      current: "provide_identifier",
      isReady: true,
      isSubmitting: false,
    })
  })

  test(`should parse state from flow on "action_flow_update" ${flowType} flow active`, () => {
    const { result } = renderHook(() => useFormStateReducer(init))
    const [, dispatch] = result.current

    const mockFlow = {
      flowType: FlowType.Recovery,
      flow: {
        state: "sent_email",
        active: "code",
        ui: { nodes: [] }, // Assuming nodes structure
      },
    } as unknown as OryFlowContainer

    act(() => {
      dispatch({
        type: "action_flow_update",
        flow: mockFlow,
      })
    })

    const [state] = result.current
    expect(state).toEqual({
      current: "method_active",
      method: "code",
      isReady: true,
      isSubmitting: false,
    })
  })
})

test("should throw error for unknown recovery state", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Recovery,
    flow: { id: "unknown", active: null, ui: { nodes: [] } },
  } as unknown as OryFlowContainer

  expect(() =>
    act(() => {
      dispatch({
        type: "action_flow_update",
        flow: mockFlow,
      })
    }),
  ).toThrow("Unknown form state")
})

test("should throw error for unrecognized flow", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: "unknown" as FlowType, // Intentional to simulate an unexpected flow
    flow: { id: "unknown", active: null, ui: { nodes: [] } },
  } as unknown as OryFlowContainer

  expect(() =>
    act(() => {
      dispatch({
        type: "action_flow_update",
        flow: mockFlow,
      })
    }),
  ).toThrow("Unknown form state")
})

for (const activeMethod of ["identifier_first", "default"]) {
  test(`should ignore ${activeMethod} group in active field`, () => {
    const { result } = renderHook(() => useFormStateReducer(init))
    const [, dispatch] = result.current

    const mockFlow = {
      flowType: FlowType.Login,
      flow: { id: "unknown", active: activeMethod, ui: { nodes: [] } },
    } as unknown as OryFlowContainer

    act(() => {
      dispatch({
        type: "action_flow_update",
        flow: mockFlow,
      })
    })

    const [state] = result.current
    expect(state).toEqual({
      current: "provide_identifier",
      isReady: true,
      isSubmitting: false,
    })
  })
}

test(`should parse select_method from account linking flow`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "",
      ui: {
        nodes: [],
        messages: [
          {
            id: 1010016,
            text: "",
            type: "error",
          } satisfies UiText,
        ],
      }, // Assuming nodes structure
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "select_method",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should keep current method active on "action_flow_update" if a method is already selected`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "action_select_method",
      method: "totp",
    })
  })

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "identifier_first",
      ui: {
        nodes: [],
        messages: [
          {
            id: 4000006,
            text: "",
            type: "error",
          } satisfies UiText,
        ],
      },
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "method_active",
    method: "totp",
    isReady: true,
    isSubmitting: false,
  })
})

test("should set isSubmitting to true on form_submit_start", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "form_submit_start",
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: true,
  })
})

test("should set isSubmitting to false on form_submit_end when not redirecting", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "form_submit_start",
    })
  })

  act(() => {
    dispatch({
      type: "form_submit_end",
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: false,
  })
})

test("should keep isSubmitting true on form_submit_end when page_redirect was dispatched", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "form_submit_start",
    })
  })

  act(() => {
    dispatch({
      type: "page_redirect",
    })
  })

  act(() => {
    dispatch({
      type: "form_submit_end",
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: true,
  })
})

test("should set isSubmitting to true on page_redirect", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "page_redirect",
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: true,
  })
})

test("should preserve current state and method on page_redirect", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "action_select_method",
      method: UiNodeGroupEnum.Password,
    })
  })

  act(() => {
    dispatch({
      type: "page_redirect",
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "method_active",
    method: UiNodeGroupEnum.Password,
    isReady: true,
    isSubmitting: true,
  })
})

test("should end the submit and the redirect on page_redirect_end", () => {
  const { result } = renderHook(() => useFormStateReducer(init))

  act(() => {
    result.current[1]({ type: "form_submit_start" })
  })
  act(() => {
    result.current[1]({ type: "page_redirect" })
  })
  act(() => {
    result.current[1]({ type: "page_redirect_end" })
  })

  expect(result.current[0]).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: false,
  })

  act(() => {
    result.current[1]({ type: "form_submit_start" })
  })
  act(() => {
    result.current[1]({ type: "form_submit_end" })
  })

  expect(result.current[0].isSubmitting).toBe(false)
})

test("should show the recovery codes reminder and end submitting", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const onContinue = jest.fn()

  act(() => {
    result.current[1]({ type: "form_submit_start" })
  })
  act(() => {
    result.current[1]({
      type: "action_show_recovery_codes_reminder",
      usage: { remaining: 2, total: 12 },
      onContinue,
    })
  })

  expect(result.current[0]).toEqual({
    current: "recovery_codes_reminder",
    usage: { remaining: 2, total: 12 },
    onContinue,
    isReady: true,
    isSubmitting: false,
  })

  const redirecting = formStateReducer(
    formStateReducer(initFormStateMachine(init), { type: "page_redirect" }),
    {
      type: "action_show_recovery_codes_reminder",
      usage: { remaining: 0, total: 12 },
      onContinue,
    },
  )
  expect(redirecting.lifecycle).toEqual({
    isSubmitting: false,
    isRedirecting: false,
    loadingInputs: [],
  })
})

test("should set isReady to false on when input loading", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "form_input_loading",
      group: "captcha",
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "provide_identifier",
    isReady: false,
    isSubmitting: false,
  })
})

test("should set isReady to true only when all inputs are ready", () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  act(() => {
    dispatch({
      type: "form_input_loading",
      group: "captcha",
    })
  })

  act(() => {
    dispatch({
      type: "form_input_loading",
      group: "identifier_first",
    })
  })

  expect(result.current[0]).toEqual({
    current: "provide_identifier",
    isReady: false,
    isSubmitting: false,
  })

  act(() => {
    dispatch({
      type: "form_input_ready",
      input: "captcha",
    })
  })

  expect(result.current[0]).toEqual({
    current: "provide_identifier",
    isReady: false,
    isSubmitting: false,
  })

  act(() => {
    dispatch({
      type: "form_input_ready",
      input: "identifier_first",
    })
  })

  expect(result.current[0]).toEqual({
    current: "provide_identifier",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should skip the method chooser when the only other method has hidden nodes only`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  // An identifier-first login flow where the identity has a password credential
  // and passkey conditional UI enabled: the passkey group carries only hidden
  // plumbing nodes, so password is the only method the user can see.
  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "identifier_first",
      state: "choose_method",
      requested_aal: "aal1",
      refresh: false,
      ui: {
        nodes: [
          {
            type: "input",
            group: "identifier_first",
            attributes: {
              name: "identifier",
              type: "hidden",
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "default",
            attributes: {
              name: "csrf_token",
              type: "hidden",
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "password",
            attributes: {
              name: "password",
              type: "password",
              required: true,
              disabled: false,
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "passkey",
            attributes: {
              name: "passkey_login",
              type: "hidden",
              node_type: "input",
              onload_trigger: "oryPasskeyLoginAutocompleteInit",
            },
          },
          {
            type: "input",
            group: "passkey",
            attributes: {
              name: "passkey_challenge",
              type: "hidden",
              node_type: "input",
            },
          },
        ],
      },
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "method_active",
    method: "password",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should show the method chooser when the passkey group has a visible button`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "identifier_first",
      state: "choose_method",
      requested_aal: "aal1",
      refresh: false,
      ui: {
        nodes: [
          {
            type: "input",
            group: "identifier_first",
            attributes: {
              name: "identifier",
              type: "hidden",
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "password",
            attributes: {
              name: "password",
              type: "password",
              required: true,
              disabled: false,
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "passkey",
            attributes: {
              name: "passkey_login_trigger",
              type: "button",
              node_type: "input",
            },
          },
        ],
      },
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "select_method",
    isReady: true,
    isSubmitting: false,
  })
})

test(`should show the method chooser when SSO providers accompany a single visible method`, () => {
  const { result } = renderHook(() => useFormStateReducer(init))
  const [, dispatch] = result.current

  // SSO buttons only render on the chooser screen, so the shortcut must not
  // fire when the flow offers SSO providers next to a single credential method.
  const mockFlow = {
    flowType: FlowType.Login,
    flow: {
      active: "identifier_first",
      state: "choose_method",
      requested_aal: "aal1",
      refresh: false,
      ui: {
        nodes: [
          {
            type: "input",
            group: "identifier_first",
            attributes: {
              name: "identifier",
              type: "hidden",
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "password",
            attributes: {
              name: "password",
              type: "password",
              required: true,
              disabled: false,
              node_type: "input",
            },
          },
          {
            type: "input",
            group: "oidc",
            attributes: {
              name: "provider",
              type: "submit",
              value: "google",
              disabled: false,
              node_type: "input",
            },
          },
        ],
      },
    },
  } as unknown as OryFlowContainer

  act(() => {
    dispatch({
      type: "action_flow_update",
      flow: mockFlow,
    })
  })

  const [state] = result.current
  expect(state).toEqual({
    current: "select_method",
    isReady: true,
    isSubmitting: false,
  })
})

describe('"action_clear_active_method"', () => {
  const identifierFirstNodes = [
    {
      type: "input",
      group: "default",
      attributes: {
        name: "csrf_token",
        type: "hidden",
        value: "csrf",
        node_type: "input",
      },
      messages: [],
      meta: {},
    },
    {
      type: "input",
      group: "oidc",
      attributes: {
        name: "provider",
        type: "submit",
        value: "google",
        node_type: "input",
      },
      messages: [],
      meta: {},
    },
    {
      type: "input",
      group: "identifier_first",
      attributes: {
        name: "identifier",
        type: "text",
        node_type: "input",
      },
      messages: [],
      meta: {},
    },
    {
      type: "input",
      group: "identifier_first",
      attributes: {
        name: "method",
        type: "submit",
        value: "identifier_first",
        node_type: "input",
      },
      messages: [],
      meta: {},
    },
  ]

  const identifierFirstLogin = (active?: string) =>
    ({
      flowType: FlowType.Login,
      flow: { active, ui: { nodes: identifierFirstNodes } },
    }) as unknown as OryFlowContainer

  test("should return to the identifier step of an identifier-first login", () => {
    const flow = identifierFirstLogin("oidc")
    const { result } = renderHook(() => useFormStateReducer(flow))
    expect(result.current[0]).toMatchObject({
      current: "method_active",
      method: "oidc",
    })

    act(() => {
      result.current[1]({ type: "action_clear_active_method" })
    })

    expect(result.current[0]).toEqual({
      current: "provide_identifier",
      isReady: true,
      isSubmitting: false,
    })
  })

  test("should return to the method chooser on an aal2 login", () => {
    const flow = {
      flowType: FlowType.Login,
      flow: {
        requested_aal: "aal2",
        ui: {
          nodes: [
            {
              type: "input",
              group: "totp",
              attributes: {
                name: "totp_code",
                type: "text",
                node_type: "input",
              },
              messages: [],
              meta: {},
            },
            {
              type: "input",
              group: "lookup_secret",
              attributes: {
                name: "lookup_secret",
                type: "text",
                node_type: "input",
              },
              messages: [],
              meta: {},
            },
          ],
        },
      },
    } as unknown as OryFlowContainer
    const { result } = renderHook(() => useFormStateReducer(flow))

    act(() => {
      result.current[1]({
        type: "action_select_method",
        method: UiNodeGroupEnum.Totp,
      })
    })
    act(() => {
      result.current[1]({ type: "action_clear_active_method" })
    })

    expect(result.current[0]).toEqual({
      current: "select_method",
      isReady: true,
      isSubmitting: false,
    })
  })

  test("should return to the method chooser when linking accounts", () => {
    const flow = {
      flowType: FlowType.Login,
      flow: {
        ui: {
          nodes: [
            {
              type: "input",
              group: "password",
              attributes: {
                name: "password",
                type: "password",
                node_type: "input",
              },
              messages: [],
              meta: {},
            },
            {
              type: "input",
              group: "passkey",
              attributes: {
                name: "passkey_login_trigger",
                type: "button",
                node_type: "input",
              },
              messages: [],
              meta: {},
            },
          ],
          messages: [{ id: 1010016, type: "info", text: "Link accounts" }],
        },
      },
    } as unknown as OryFlowContainer
    const { result } = renderHook(() => useFormStateReducer(flow))

    act(() => {
      result.current[1]({
        type: "action_select_method",
        method: UiNodeGroupEnum.Password,
      })
    })
    act(() => {
      result.current[1]({ type: "action_clear_active_method" })
    })

    expect(result.current[0]).toEqual({
      current: "select_method",
      isReady: true,
      isSubmitting: false,
    })
  })

  test("should not reopen the previously selected method on the next flow update", () => {
    const flow = identifierFirstLogin()
    const { result } = renderHook(() => useFormStateReducer(flow))

    act(() => {
      result.current[1]({
        type: "action_select_method",
        method: UiNodeGroupEnum.Oidc,
      })
    })
    act(() => {
      result.current[1]({ type: "action_clear_active_method" })
    })
    act(() => {
      result.current[1]({ type: "action_flow_update", flow })
    })

    expect(result.current[0]).toEqual({
      current: "provide_identifier",
      isReady: true,
      isSubmitting: false,
    })
  })
})

describe("formStateReducer", () => {
  const linkingAccounts = {
    flowType: FlowType.Login,
    flow: {
      active: "",
      ui: { nodes: [], messages: [{ id: 1010016, type: "info", text: "" }] },
    },
  } as unknown as OryFlowContainer

  test("should not mutate the previous state", () => {
    const before = initFormStateMachine(init)
    const snapshot = JSON.parse(JSON.stringify(before)) as unknown

    formStateReducer(before, { type: "form_input_loading", group: "captcha" })
    formStateReducer(before, { type: "page_redirect" })
    formStateReducer(before, { type: "action_select_method", method: "code" })

    expect(before).toEqual(snapshot)
  })

  test("should not lose an update when two inputs report ready in one tick", () => {
    const { result } = renderHook(() => useFormStateReducer(init))

    act(() => {
      result.current[1]({ type: "form_input_loading", group: "captcha" })
      result.current[1]({ type: "form_input_loading", group: "webauthn" })
    })
    expect(result.current[0].isReady).toBe(false)

    act(() => {
      result.current[1]({ type: "form_input_ready", input: "captcha" })
      result.current[1]({ type: "form_input_ready", input: "webauthn" })
    })
    expect(result.current[0].isReady).toBe(true)
  })

  test("should stay submitting when the redirect is dispatched in the same tick as the submit end", () => {
    const { result } = renderHook(() => useFormStateReducer(init))

    act(() => {
      result.current[1]({ type: "form_submit_start" })
      result.current[1]({ type: "page_redirect" })
      result.current[1]({ type: "form_submit_end" })
    })

    expect(result.current[0].isSubmitting).toBe(true)
  })

  test("should keep the lifecycle on screen transitions", () => {
    let state = initFormStateMachine(init)
    state = formStateReducer(state, {
      type: "form_input_loading",
      group: "captcha",
    })
    state = formStateReducer(state, { type: "form_submit_start" })
    const lifecycle = state.lifecycle

    state = formStateReducer(state, {
      type: "action_select_method",
      method: "password",
    })
    expect(state.lifecycle).toBe(lifecycle)

    state = formStateReducer(state, { type: "action_clear_active_method" })
    expect(state.lifecycle).toBe(lifecycle)
  })

  test("should clear the active method against the latest flow", () => {
    let state = initFormStateMachine(init)
    state = formStateReducer(state, {
      type: "action_flow_update",
      flow: linkingAccounts,
    })
    state = formStateReducer(state, {
      type: "action_select_method",
      method: "password",
    })
    state = formStateReducer(state, { type: "action_clear_active_method" })

    expect(state.screen).toEqual({ current: "select_method" })
  })
})
