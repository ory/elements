// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  FlowType,
  handleContinueWith,
  LoginFlow,
  loginUrl,
  UpdateLoginFlowBody,
} from "@ory/client-fetch"
import { OnSubmitHandlerProps } from "./submitHandler"
import { LoginFlowContainer } from "./flowContainer"
import { frontendClient } from "./client"
import { replaceWindowFlowId } from "./internal"
import { OryElementsConfiguration } from "../context"
import { handleFlowError } from "./sdk-helpers"
import { flowHasErrors } from "./flowHasErrors"
import { forgetLastIdentifier, rememberLastIdentifier } from "./lastIdentifier"
import {
  recordBeforeBrowserLocationChange,
  recordConfirmedMethod,
} from "./last-used-method"
import {
  OryRecoveryCodesUsage,
  readLookupSecretUsage,
  recoveryCodesReminderThreshold,
} from "./recovery-codes"

type OnSubmitLoginProps = OnSubmitHandlerProps<UpdateLoginFlowBody> & {
  onRecoveryCodesLow?: (
    usage: OryRecoveryCodesUsage,
    proceed: () => void,
  ) => void
}

/**
 * Use this method to submit a login flow. This method is used in the `onSubmit` handler of the login form.
 *
 * @param config - The configuration object.
 * @param flow - The flow object.
 * @param setFlowContainer - This method is used to update the flow container when a validation error occurs, for example.
 * @param body - The form values to submit.
 * @param onRedirect - This method is used to redirect the user to a different page.
 * @param onRecoveryCodesLow - Called instead of the redirect after a backup-code login that left few codes. Call `proceed` to redirect.
 */
export async function onSubmitLogin(
  { flow }: LoginFlowContainer,
  config: OryElementsConfiguration,
  {
    setFlowContainer,
    body,
    onRedirect,
    onSuccess,
    onValidationError,
    onError,
    onRecordLastUsedMethod,
    onRecoveryCodesLow,
  }: OnSubmitLoginProps,
) {
  if (!config.sdk.url) {
    throw new Error(
      "[@ory/elements-react] The Ory SDK URL is missing from the configuration. Set `sdk.url` in the `config` prop or the environment variable `NEXT_PUBLIC_ORY_SDK_URL`. See https://www.ory.com/docs/elements/guides/configuration#base-url",
    )
  }

  const method = String(body.method)

  if (body.method === "identifier_first" && body.identifier) {
    rememberLastIdentifier(body.identifier)
  }

  await frontendClient(config.sdk.url, config.sdk.options ?? {})
    .updateLoginFlowRaw({
      flow: flow.id,
      updateLoginFlowBody: body,
    })
    .then(async (res) => {
      forgetLastIdentifier()
      const pendingUsage =
        method === "lookup_secret" && onRecoveryCodesLow
          ? readLookupSecretUsage(res.raw)
          : undefined
      const body = await res.value()

      await onSuccess?.({
        flowType: FlowType.Login,
        method,
        session: body.session,
        flow,
      })

      await recordConfirmedMethod(method, onRecordLastUsedMethod)

      const proceed = () => {
        const didContinueWith = handleContinueWith(body.continue_with, {
          onRedirect,
        })

        if (!didContinueWith) {
          // We did not receive a valid continue_with, but the state flow is still a success. In this case we re-initialize
          // the registration flow which will redirect the user to the default url.
          onRedirect(loginUrl(config), true)
        }
      }

      const usage = pendingUsage ? await pendingUsage : undefined
      if (
        onRecoveryCodesLow &&
        usage &&
        usage.remaining <= recoveryCodesReminderThreshold
      ) {
        onRecoveryCodesLow(usage, proceed)
        return
      }

      proceed()
      return
    })
    .catch(
      handleFlowError({
        onRestartFlow: (useFlowId?: string) => {
          if (useFlowId) {
            replaceWindowFlowId(useFlowId)
          } else {
            onRedirect(loginUrl(config), true)
          }
        },
        onValidationError: async (body: LoginFlow) => {
          if (flowHasErrors(body.ui)) {
            await onValidationError?.({
              flowType: FlowType.Login,
              flow: body,
            })
          }
          setFlowContainer({
            flow: body,
            flowType: FlowType.Login,
          })
        },
        onRedirect,
        config,
        flowType: FlowType.Login,
        onError,
        beforeBrowserLocationChange: async () => {
          if (method !== "passkey" && method !== "webauthn") {
            forgetLastIdentifier()
          }
          await recordBeforeBrowserLocationChange(
            body,
            onRecordLastUsedMethod,
          )?.()
        },
      }),
    )
}
