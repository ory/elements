// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, LoginFlowFromJSON } from "@ory/client-fetch"
import { act, render, RenderOptions } from "@testing-library/react"
import { PropsWithChildren, ReactElement } from "react"
import loginSelectMethod from "../../../.stub-responses/login/1fa/identifier_first/oidc/credential-select.json"
import dummyFlow from "../../../.stub-responses/login/1fa/none/initial-form.json"
import { OryFlowComponentOverrides } from "../../components"
import { OryComponentProvider } from "../../context/component"
import { OryFlowProvider } from "../../context/flow-context"
import { getOryComponents } from "../../theme/default"
import { OryClientConfiguration, OryFlowContainer } from "../../util"
import { OryConfigurationProvider } from "../../context"
import { OryFormProvider } from "../../components/form/form-provider"
import { LastUsedMethod } from "../../util/last-used-method"
import { isUiNodeInput } from "../../util/utilFixSDKTypesHelper"

export const defaultConfiguration: OryClientConfiguration = {
  project: {
    login_ui_url: "http://localhost:4455/login",
    recovery_ui_url: "http://localhost:4455/recovery",
    registration_ui_url: "http://localhost:4455/registration",
    verification_ui_url: "http://localhost:4455/verification",
    recovery_enabled: true,
    registration_enabled: true,
    verification_enabled: true,
    name: "test",
    default_redirect_url: "http://localhost:4455",
    error_ui_url: "http://localhost:4455/error",
    settings_ui_url: "http://localhost:4455/settings",
  },
  sdk: {
    url: "http://localhost:4455",
  },
}

type OryProviderProps = {
  components?: OryFlowComponentOverrides
  flow?: OryFlowContainer
} & PropsWithChildren

const OryProvider = ({ children, components, flow }: OryProviderProps) => (
  <OryFlowProvider
    {...(flow ?? {
      flowType: FlowType.Login,
      flow: LoginFlowFromJSON(dummyFlow),
    })}
  >
    <OryComponentProvider components={getOryComponents(components)}>
      <OryConfigurationProvider {...defaultConfiguration}>
        <OryFormProvider>{children}</OryFormProvider>
      </OryConfigurationProvider>
    </OryComponentProvider>
  </OryFlowProvider>
)

export const renderWithOryElements = (
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper"> & OryProviderProps,
) => {
  const { flow, components, ...renderOptions } = options ?? {}
  // Create a closure-capturing wrapper so that `flow` and `components` are
  // forwarded to OryProvider. React Testing Library only passes `children` to
  // the wrapper component, so we cannot pass extra props via `render()`
  // options directly.
  const Wrapper = ({ children }: PropsWithChildren) => (
    <OryProvider flow={flow} components={components}>
      {children}
    </OryProvider>
  )
  return render(ui, { wrapper: Wrapper, ...renderOptions })
}

/**
 * Returns an in-memory last used method storage. `get` and `set` are Jest
 * mocks, and `values` holds what was stored.
 */
export function memoryLastUsedMethodStorage() {
  const values = new Map<string, string>()
  return {
    values,
    get: jest.fn((key: string) => Promise.resolve(values.get(key) ?? null)),
    set: jest.fn((key: string, value: string) => {
      values.set(key, value)
      return Promise.resolve()
    }),
  }
}

/**
 * Returns the identifier-first login flow on its method selection screen for
 * the given identifier.
 */
export function selectMethodFlow(identifier: string): OryFlowContainer {
  const flow = LoginFlowFromJSON(loginSelectMethod)
  return {
    flowType: FlowType.Login,
    flow: {
      ...flow,
      ui: {
        ...flow.ui,
        nodes: flow.ui.nodes.map((node) =>
          isUiNodeInput(node) && node.attributes.name === "identifier"
            ? { ...node, attributes: { ...node.attributes, value: identifier } }
            : node,
        ),
      },
    },
  }
}

/**
 * Lets pending storage reads and digests finish, so that a test can assert
 * that no hint appeared.
 */
export async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
}

/**
 * Returns a record callback that resolves a little later and only then appends
 * the entry to `order`, so that the order shows whether the record was awaited
 * and not only started.
 */
export function recordSettlingLater(order: unknown[]) {
  return jest.fn(
    (entry: LastUsedMethod) =>
      new Promise<void>((resolve) => {
        setTimeout(() => {
          order.push(entry)
          resolve()
        }, 10)
      }),
  )
}
