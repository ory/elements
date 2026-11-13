// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

"use client"
import { FlowType } from "@ory/client-fetch"
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import {
  defaultLastUsedMethodStorage,
  LastUsedMethod,
  LastUsedMethodStorage,
  readLastUsedMethod,
  recordLastUsedMethod,
  removeDefaultLastUsedMethodState,
} from "../util/last-used-method"
import { identifierFromUiNodes } from "../util/nodes"
import { useOryConfiguration } from "./config"
import { useOryFlow } from "./flow-context"

type LastUsedMethodContextValue = {
  /**
   * The method to mark on the current screen, once it has been read.
   */
  hint: LastUsedMethod | undefined
  /**
   * The identifier the current login screen carries, if any.
   */
  knownIdentifier: string | undefined
  /**
   * Records the method the user chose. Never rejects, and does nothing when
   * the current flow must not record.
   */
  record: (entry: LastUsedMethod, identifier?: string) => Promise<void>
}

const LastUsedMethodContext = createContext<LastUsedMethodContextValue>({
  hint: undefined,
  knownIdentifier: undefined,
  record: () => Promise.resolve(),
})

type HintRead = { key: string; identifier?: string }

function hintReadFor(
  readsHint: boolean,
  onSelectMethod: boolean,
  knownIdentifier: string | undefined,
): HintRead | undefined {
  if (!readsHint) {
    return undefined
  }
  // Once the identifier is known, only its own entry may show, so a shared
  // device never shows another person's choice.
  if (knownIdentifier !== undefined) {
    return { key: `identifier:${knownIdentifier}`, identifier: knownIdentifier }
  }
  // The method selection screen follows the identifier step, so the device
  // record could belong to someone else.
  if (onSelectMethod) {
    return undefined
  }
  return { key: "global" }
}

type LastUsedMethodProviderProps = PropsWithChildren<{
  storage?: LastUsedMethodStorage
}>

/**
 * Reads and records the last used login method when the project enables
 * `show_last_used_method`. Must be rendered inside the flow provider.
 *
 * @param props - The children, and the storage to use instead of
 * `window.localStorage`.
 * @internal
 */
export function LastUsedMethodProvider({
  children,
  storage: customStorage,
}: LastUsedMethodProviderProps) {
  const { project } = useOryConfiguration()
  const { flowType, flow, formState } = useOryFlow()

  const enabled = project.show_last_used_method === true
  const usesDefaultStorage = customStorage === undefined
  const storage = customStorage ?? defaultLastUsedMethodStorage

  const isLogin = flowType === FlowType.Login
  const isSecondFactor = isLogin && flow.requested_aal === "aal2"
  const onSelectMethod = formState.current === "select_method"
  const knownIdentifier = isLogin
    ? identifierFromUiNodes(flow.ui.nodes)
    : undefined

  useEffect(() => {
    if (!enabled && usesDefaultStorage) {
      removeDefaultLastUsedMethodState()
    }
  }, [enabled, usesDefaultStorage])

  const read = hintReadFor(
    enabled && isLogin && !isSecondFactor,
    onSelectMethod,
    knownIdentifier,
  )
  const readKey = read?.key
  const readIdentifier = read?.identifier
  const [loaded, setLoaded] = useState<{
    key: string
    hint: LastUsedMethod | undefined
  }>()

  useEffect(() => {
    if (readKey === undefined) {
      return
    }
    let current = true
    const load = async () => {
      const hint = await readLastUsedMethod(storage, readIdentifier)
      if (current) {
        setLoaded({ key: readKey, hint })
      }
    }
    void load()
    return () => {
      current = false
    }
  }, [readKey, readIdentifier, storage])

  // A result read for another screen or identifier is never shown, not even
  // for the render before the next read finishes.
  const hint =
    loaded !== undefined && loaded.key === readKey ? loaded.hint : undefined

  const records =
    enabled &&
    (flowType === FlowType.Registration || (isLogin && !isSecondFactor))
  const record = useCallback(
    (entry: LastUsedMethod, identifier?: string) =>
      records
        ? recordLastUsedMethod(storage, entry, identifier)
        : Promise.resolve(),
    [records, storage],
  )

  const value = useMemo(
    () => ({ hint, knownIdentifier, record }),
    [hint, knownIdentifier, record],
  )

  return (
    <LastUsedMethodContext.Provider value={value}>
      {children}
    </LastUsedMethodContext.Provider>
  )
}

/**
 * Returns the last used login method state of the current flow. Outside
 * `OryProvider`, it shows nothing and records nothing.
 *
 * @returns The hint for the current screen, the identifier the current login
 * screen carries, and the function that records a chosen method.
 * @internal
 */
export function useLastUsedMethodContext(): LastUsedMethodContextValue {
  return useContext(LastUsedMethodContext)
}

/**
 * Returns a function that records a passkey or WebAuthn choice, with the
 * identifier the current login screen carries. The function does not wait for
 * the record, which never rejects. It does nothing when the current flow must
 * not record.
 *
 * @returns The function to call right before the WebAuthn prompt starts. It
 * records `passkey` unless it is given `webauthn`.
 * @internal
 */
export function useOryRecordPasskeyChoice(): (
  method?: "passkey" | "webauthn",
) => void {
  const { knownIdentifier, record } = useLastUsedMethodContext()
  return useCallback(
    (method: "passkey" | "webauthn" = "passkey") => {
      void record({ method }, knownIdentifier)
    },
    [knownIdentifier, record],
  )
}

/**
 * Returns the login method the user chose last time on this device, for the
 * current login screen:
 *
 * - On any screen that carries an identifier, including a form that shows the
 *   entered identifier again after an error, only the method last used with
 *   that identifier.
 * - On `select_method` without an identifier, nothing.
 * - Otherwise, the last method used on this device. This covers an empty
 *   first screen, in both identifier-first and one-step logins.
 *
 * @example
 * ```tsx
 * import { useLastUsedMethod } from "@ory/elements-react"
 *
 * function LastUsedHint() {
 *   const lastUsed = useLastUsedMethod()
 *   if (lastUsed?.method !== "oidc") {
 *     return null
 *   }
 *   return <p>You signed in with {lastUsed.provider} last time.</p>
 * }
 * ```
 *
 * @returns The last used method. `undefined` while it loads, when there is
 * none, when `show_last_used_method` is off, outside login flows, and on
 * second factor screens.
 * @group Hooks
 */
export function useLastUsedMethod(): LastUsedMethod | undefined {
  return useLastUsedMethodContext().hint
}
