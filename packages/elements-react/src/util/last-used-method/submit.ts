// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LAST_USED_METHOD_REDIRECT_WAIT_MS, settleWithin } from "./store"
import { LastUsedMethod, LastUsedMethodName } from "./types"

type RecordLastUsedMethod = (entry: LastUsedMethod) => Promise<void>

const singleSignOnMethods = ["oidc", "saml"] as const

const acceptedBeforeNextStepMethods = ["password", "code"] as const

const confirmedMethods = ["password", "code", "passkey", "webauthn"] as const

function isOneOf<T extends LastUsedMethodName>(
  method: string,
  methods: readonly T[],
): method is T {
  return methods.some((candidate) => candidate === method)
}

async function recordWithin(
  record: RecordLastUsedMethod,
  entry: LastUsedMethod,
): Promise<void> {
  let pending: Promise<void>
  try {
    pending = record(entry)
  } catch {
    return
  }
  await settleWithin(pending, LAST_USED_METHOD_REDIRECT_WAIT_MS)
}

/**
 * Returns the step that records a submission before the browser follows a
 * `browser_location_change_required` response: a single sign-on submission on
 * its way to the identity provider, or a password or code submission that the
 * server accepted before it sends the browser to the next step, such as a
 * second factor or an OAuth2 login challenge.
 *
 * @param body - The submitted body.
 * @param record - Records the method, if the caller provided it.
 * @returns A step that waits at most `LAST_USED_METHOD_REDIRECT_WAIT_MS` and
 * never rejects, or `undefined` for other methods.
 */
export function recordBeforeBrowserLocationChange(
  body: { method: string; provider?: string },
  record: RecordLastUsedMethod | undefined,
): (() => Promise<void>) | undefined {
  const { method, provider } = body
  if (!record) {
    return undefined
  }
  if (isOneOf(method, singleSignOnMethods)) {
    return () => recordWithin(record, { method, provider })
  }
  if (isOneOf(method, acceptedBeforeNextStepMethods)) {
    return () => recordWithin(record, { method })
  }
  return undefined
}

/**
 * Records a password, code, passkey or WebAuthn submission that the server
 * accepted. Waits at most `LAST_USED_METHOD_REDIRECT_WAIT_MS` and never
 * rejects. Other methods are not recorded.
 *
 * @param method - The submitted method.
 * @param record - Records the method, if the caller provided it.
 */
export async function recordConfirmedMethod(
  method: string,
  record: RecordLastUsedMethod | undefined,
): Promise<void> {
  if (record && isOneOf(method, confirmedMethods)) {
    await recordWithin(record, { method })
  }
}
