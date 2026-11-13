// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  FlowType,
  LoginFlowFromJSON,
  RecoveryFlowFromJSON,
  RegistrationFlowFromJSON,
  UiNodeGroupEnum,
} from "@ory/client-fetch"
import { act, renderHook, waitFor } from "@testing-library/react"
import { PropsWithChildren } from "react"
import loginProvideIdentifier from "../../.stub-responses/login/1fa/identifier_first/oidc/standalone/initial-form.json"
import loginOneStep from "../../.stub-responses/login/1fa/unified/oidc/with-password/initial-form.json"
import loginOneStepMissingEmail from "../../.stub-responses/login/1fa/unified/password/missing-email.json"
import loginOneStepWrongCredentials from "../../.stub-responses/login/1fa/unified/password/wrong-credentials.json"
import loginSecondFactor from "../../.stub-responses/login/2fa/all-methods/initial-form.json"
import recoveryInitial from "../../.stub-responses/recovery/code/initial-form.json"
import registrationInitial from "../../.stub-responses/registration/one-step/oidc/initial-form.json"
import {
  defaultConfiguration,
  memoryLastUsedMethodStorage,
  selectMethodFlow,
  settle,
} from "../tests/jest/test-utils"
import { getOryComponents } from "../theme/default"
import { OryFlowContainer, ProjectConfiguration } from "../util"
import {
  LastUsedMethod,
  LastUsedMethodStorage,
  defaultLastUsedMethodStorage,
  readLastUsedMethod,
  recordLastUsedMethod,
} from "../util/last-used-method"
import { LAST_USED_METHOD_STORAGE_KEY } from "../util/last-used-method/state"
import { useOryFlow } from "./flow-context"
import { useLastUsedMethod, useLastUsedMethodContext } from "./last-used-method"
import { OryProvider } from "./provider"

beforeEach(() => {
  window.localStorage.clear()
})

const google: LastUsedMethod = { method: "oidc", provider: "google" }
const github: LastUsedMethod = { method: "oidc", provider: "github" }

const provideIdentifierFlow: OryFlowContainer = {
  flowType: FlowType.Login,
  flow: LoginFlowFromJSON(loginProvideIdentifier),
}

const oneStepFlow: OryFlowContainer = {
  flowType: FlowType.Login,
  flow: LoginFlowFromJSON(loginOneStep),
}

const oneStepMissingEmailFlow: OryFlowContainer = {
  flowType: FlowType.Login,
  flow: LoginFlowFromJSON(loginOneStepMissingEmail),
}

const oneStepWrongCredentialsFlow: OryFlowContainer = {
  flowType: FlowType.Login,
  flow: LoginFlowFromJSON(loginOneStepWrongCredentials),
}

const secondFactorFlow: OryFlowContainer = {
  flowType: FlowType.Login,
  flow: LoginFlowFromJSON(loginSecondFactor),
}

const registrationFlow: OryFlowContainer = {
  flowType: FlowType.Registration,
  flow: RegistrationFlowFromJSON(registrationInitial),
}

const recoveryFlow: OryFlowContainer = {
  flowType: FlowType.Recovery,
  flow: RecoveryFlowFromJSON(recoveryInitial),
}

function renderLastUsedMethod(
  flow: OryFlowContainer,
  {
    storage,
    project = { show_last_used_method: true },
  }: {
    storage?: LastUsedMethodStorage
    project?: Partial<ProjectConfiguration>
  } = {},
) {
  const config = {
    ...defaultConfiguration,
    project: { ...defaultConfiguration.project, ...project },
  }
  const components = getOryComponents()
  return renderHook(
    () => ({
      hint: useLastUsedMethod(),
      context: useLastUsedMethodContext(),
      flow: useOryFlow(),
    }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <OryProvider
          {...flow}
          config={config}
          components={components}
          lastUsedMethodStorage={storage}
        >
          {children}
        </OryProvider>
      ),
    },
  )
}

test("should not call the adapter when show_last_used_method is false", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google)
  storage.get.mockClear()
  storage.set.mockClear()

  const { result } = renderLastUsedMethod(provideIdentifierFlow, {
    storage,
    project: { show_last_used_method: false },
  })
  await act(() => result.current.context.record(github))
  await settle()

  expect(result.current.hint).toBeUndefined()
  expect(storage.get).not.toHaveBeenCalled()
  expect(storage.set).not.toHaveBeenCalled()
})

test("should remove the default storage key when disabled", () => {
  window.localStorage.setItem(LAST_USED_METHOD_STORAGE_KEY, "stored")

  renderLastUsedMethod(provideIdentifierFlow, {
    project: { show_last_used_method: false },
  })

  expect(window.localStorage.getItem(LAST_USED_METHOD_STORAGE_KEY)).toBeNull()
})

test("should not touch a custom adapter when disabled", async () => {
  window.localStorage.setItem(LAST_USED_METHOD_STORAGE_KEY, "stored")
  const storage = memoryLastUsedMethodStorage()

  const { result } = renderLastUsedMethod(selectMethodFlow("dev@ory.dev"), {
    storage,
    project: {},
  })
  await act(() => result.current.context.record(google, "dev@ory.dev"))
  await settle()

  expect(result.current.hint).toBeUndefined()
  expect(storage.get).not.toHaveBeenCalled()
  expect(storage.set).not.toHaveBeenCalled()
  expect(window.localStorage.getItem(LAST_USED_METHOD_STORAGE_KEY)).toBe(
    "stored",
  )
})

test("should read the default storage when enabled without an adapter", async () => {
  await recordLastUsedMethod(defaultLastUsedMethodStorage, google)

  const { result } = renderLastUsedMethod(provideIdentifierFlow)

  await waitFor(() => expect(result.current.hint).toEqual(google))
  expect(
    window.localStorage.getItem(LAST_USED_METHOD_STORAGE_KEY),
  ).not.toBeNull()
})

test("should expose the global record on provide_identifier", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "dev@ory.dev")
  await recordLastUsedMethod(storage, github)

  const { result } = renderLastUsedMethod(provideIdentifierFlow, { storage })

  expect(result.current.flow.formState.current).toBe("provide_identifier")
  expect(result.current.context.knownIdentifier).toBeUndefined()
  await waitFor(() => expect(result.current.hint).toEqual(github))
})

test("should expose the identifier's record on select_method", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "dev@ory.dev")
  await recordLastUsedMethod(storage, github, "someone@example.com")

  const { result } = renderLastUsedMethod(selectMethodFlow("dev@ory.dev"), {
    storage,
  })

  expect(result.current.flow.formState.current).toBe("select_method")
  expect(result.current.context.knownIdentifier).toBe("dev@ory.dev")
  await waitFor(() => expect(result.current.hint).toEqual(google))
})

test("should expose nothing on select_method for an identifier without an entry", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "alice@example.com")
  storage.get.mockClear()

  const { result } = renderLastUsedMethod(selectMethodFlow("bob@example.com"), {
    storage,
  })
  await waitFor(() => expect(storage.get).toHaveBeenCalled())
  await settle()

  expect(result.current.context.knownIdentifier).toBe("bob@example.com")
  expect(result.current.hint).toBeUndefined()
})

test("should expose the global record on the first screen of a one-step login", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "dev@ory.dev")
  await recordLastUsedMethod(storage, github)

  const { result } = renderLastUsedMethod(oneStepFlow, { storage })

  expect(result.current.flow.formState.current).toBe("provide_identifier")
  expect(result.current.context.knownIdentifier).toBeUndefined()
  await waitFor(() => expect(result.current.hint).toEqual(github))
})

test("should show nothing for a one-step re-render whose identifier has no entry", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "alice@example.com")
  storage.get.mockClear()

  const { result } = renderLastUsedMethod(oneStepWrongCredentialsFlow, {
    storage,
  })
  await waitFor(() => expect(storage.get).toHaveBeenCalled())
  await settle()

  expect(result.current.flow.formState.current).toBe("provide_identifier")
  expect(result.current.context.knownIdentifier).toBe("wrong-email@example.org")
  expect(result.current.hint).toBeUndefined()
})

test("should show the echoed identifier's own entry on a one-step re-render", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "wrong-email@example.org")
  await recordLastUsedMethod(storage, github, "alice@example.com")

  const { result } = renderLastUsedMethod(oneStepWrongCredentialsFlow, {
    storage,
  })

  expect(result.current.flow.formState.current).toBe("provide_identifier")
  await waitFor(() => expect(result.current.hint).toEqual(google))
})

test("should keep the identifier tier after selecting a method", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "alice@example.com")
  storage.get.mockClear()

  const bob = renderLastUsedMethod(selectMethodFlow("bob@example.com"), {
    storage,
  })
  await waitFor(() => expect(storage.get).toHaveBeenCalled())
  await settle()
  act(() => {
    bob.result.current.flow.dispatchFormState({
      type: "action_select_method",
      method: UiNodeGroupEnum.Password,
    })
  })
  await settle()

  expect(bob.result.current.flow.formState.current).toBe("method_active")
  expect(bob.result.current.context.knownIdentifier).toBe("bob@example.com")
  expect(bob.result.current.hint).toBeUndefined()

  const alice = renderLastUsedMethod(selectMethodFlow("alice@example.com"), {
    storage,
  })
  await waitFor(() => expect(alice.result.current.hint).toEqual(google))
  act(() => {
    alice.result.current.flow.dispatchFormState({
      type: "action_select_method",
      method: UiNodeGroupEnum.Password,
    })
  })
  await settle()

  expect(alice.result.current.flow.formState.current).toBe("method_active")
  expect(alice.result.current.hint).toEqual(google)
})

test("should expose the global record on a method_active screen without an identifier", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "dev@ory.dev")
  await recordLastUsedMethod(storage, github)

  const { result } = renderLastUsedMethod(oneStepMissingEmailFlow, {
    storage,
  })

  expect(result.current.flow.formState.current).toBe("method_active")
  expect(result.current.context.knownIdentifier).toBeUndefined()
  await waitFor(() => expect(result.current.hint).toEqual(github))
})

test("should treat an empty identifier on select_method as unknown", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google)
  storage.get.mockClear()

  const { result } = renderLastUsedMethod(selectMethodFlow(""), { storage })
  await settle()

  expect(result.current.flow.formState.current).toBe("select_method")
  expect(result.current.context.knownIdentifier).toBeUndefined()
  expect(result.current.hint).toBeUndefined()
  expect(storage.get).not.toHaveBeenCalled()
})

async function gatedStorage() {
  const records = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(records, google, "alice@example.com")
  const releases: (() => void)[] = []
  const storage: LastUsedMethodStorage = {
    get: (key) =>
      new Promise((resolve) => releases.push(() => resolve(records.get(key)))),
    set: records.set,
  }
  return { storage, releases }
}

test("should discard a read that a screen change superseded", async () => {
  const { storage, releases } = await gatedStorage()

  const { result } = renderLastUsedMethod(provideIdentifierFlow, { storage })
  await waitFor(() => expect(releases).toHaveLength(1))
  act(() => {
    result.current.flow.setFlowContainer(selectMethodFlow("bob@example.com"))
  })
  await waitFor(() => expect(releases).toHaveLength(2))
  releases[1]()
  await settle()
  releases[0]()
  await settle()

  expect(result.current.flow.formState.current).toBe("select_method")
  expect(result.current.hint).toBeUndefined()
})

test("should hide the device record as soon as the identifier is known", async () => {
  const { storage, releases } = await gatedStorage()

  const { result } = renderLastUsedMethod(provideIdentifierFlow, { storage })
  await waitFor(() => expect(releases).toHaveLength(1))
  releases[0]()
  await waitFor(() => expect(result.current.hint).toEqual(google))
  act(() => {
    result.current.flow.setFlowContainer(selectMethodFlow("bob@example.com"))
  })

  expect(result.current.flow.formState.current).toBe("select_method")
  expect(result.current.hint).toBeUndefined()
})

test("should expose nothing in registration flows", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google)
  storage.get.mockClear()

  const { result } = renderLastUsedMethod(registrationFlow, { storage })
  await settle()

  expect(result.current.hint).toBeUndefined()
  expect(storage.get).not.toHaveBeenCalled()
})

test("should expose nothing for aal2 login flows", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "dev@ory.dev")
  storage.get.mockClear()

  const { result } = renderLastUsedMethod(secondFactorFlow, { storage })
  await settle()

  expect(result.current.flow.formState.current).toBe("select_method")
  expect(result.current.hint).toBeUndefined()
  expect(storage.get).not.toHaveBeenCalled()
})

test("should not record for aal2 login flows", async () => {
  const storage = memoryLastUsedMethodStorage()

  const { result } = renderLastUsedMethod(secondFactorFlow, { storage })
  await act(async () => {
    await result.current.context.record({ method: "totp" as never })
    await result.current.context.record({ method: "webauthn" })
  })

  expect(storage.set).not.toHaveBeenCalled()
})

test("should record in login flows when enabled", async () => {
  const storage = memoryLastUsedMethodStorage()

  const { result } = renderLastUsedMethod(selectMethodFlow("dev@ory.dev"), {
    storage,
  })
  await act(() => result.current.context.record(google, "dev@ory.dev"))

  await expect(readLastUsedMethod(storage)).resolves.toEqual(google)
  await expect(readLastUsedMethod(storage, "dev@ory.dev")).resolves.toEqual(
    google,
  )
})

test("should record in registration flows when enabled", async () => {
  const storage = memoryLastUsedMethodStorage()

  const { result } = renderLastUsedMethod(registrationFlow, { storage })
  await act(() => result.current.context.record(google))

  expect(storage.set).toHaveBeenCalled()
  await expect(readLastUsedMethod(storage)).resolves.toEqual(google)
})

test("should not record in recovery flows", async () => {
  const storage = memoryLastUsedMethodStorage()

  const { result } = renderLastUsedMethod(recoveryFlow, { storage })
  await act(() => result.current.context.record({ method: "code" }))

  expect(storage.set).not.toHaveBeenCalled()
})
