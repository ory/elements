// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiNode } from "@ory/client-fetch"
import { useOryFlow } from "../../context"
import { useResendCodeContext } from "../../context/resend-code"
import { useOryFormSubmit } from "./useOryFormSubmit"
import { computeDefaultValues } from "./form-helpers"
import { FormValues } from "../../types"
import { flowHasErrors } from "../../util/flowHasErrors"
import { resendCodeLabelId } from "../../util/nodes"
import { useCallback, useEffect, useState } from "react"
import { useFormContext } from "react-hook-form"

/**
 * The status of the last code resend in the current flow.
 *
 * - `idle`: Ory has not confirmed a resend, the last resend failed, the user
 *   tried to submit the form after starting it, or the flow changed after it.
 * - `sending`: a resend is in flight.
 * - `sent`: Ory confirmed the last resend, the user has not tried to submit the
 *   form since starting it, and the flow has not changed since it.
 */
export type OryResendCodeStatus = "idle" | "sending" | "sent"

function findResendNode(nodes: UiNode[]) {
  return nodes.find(
    (n) =>
      n.meta.label?.id === resendCodeLabelId &&
      "type" in n.attributes &&
      n.attributes.type === "submit",
  )
}

// Kratos's verification body has a single address field, `email`, and treats
// a value without an `@` as a phone number.
function resendFieldName(nodeName: string) {
  return nodeName === "sms" ? "email" : nodeName
}

/**
 * useResendCode provides a callback to trigger a code resend in the current flow.
 *
 * You may use this hook to implement a "Resend Code" button in your forms.
 *
 * If the current flow does not support code resending, `resendCodeNode` will be `undefined` and `resendCode` will be a no-op.
 *
 * `resendCodeStatus` reports the last resend: `"sending"` while it is in flight, `"sent"` once Ory confirmed it, and `"idle"` otherwise.
 * It returns to `"idle"` when the resend fails, when the flow changes, or when the user tries to submit the form during or after the resend, whether or not that submit succeeds.
 * While the status is `"sending"`, `resendCode` does nothing.
 *
 * Example:
 * ```tsx
 * const { resendCode, resendCodeNode, resendCodeStatus } = useResendCode();
 *
 * if (!resendCodeNode) {
 *   return null;
 * }
 *
 * return (
 *   <>
 *     <span role="status">
 *       {resendCodeStatus === "sent" && "Code resent."}
 *     </span>
 *     <button type="button" onClick={resendCode}>
 *       Resend Code
 *     </button>
 *   </>
 * );
 * ```
 *
 * @returns the callback to trigger a code resend, the resend node, and the status of the last resend
 * @group Hooks
 */
export function useResendCode() {
  const flowContainer = useOryFlow()
  const { watch } = useFormContext()
  const resendCodeNode = findResendNode(flowContainer.flow.ui.nodes)
  const { onSubmit: formSubmit } = useOryFormSubmit()
  const { sending, resolved, resend } = useResendCodeContext()
  const [turnstileResponse, setTurnstileResponse] = useState<
    string | undefined
  >()

  // This workaround ensures that CAPTCHA response token is also included when resending the code.
  const captchaVerificationValue = watch("transient_payload")
    ?.captcha_turnstile_response as string | undefined
  useEffect(() => {
    if (captchaVerificationValue) {
      setTurnstileResponse(captchaVerificationValue)
    }
  }, [captchaVerificationValue])

  const handleResend = useCallback(() => {
    const hiddenFields = flowContainer.flow.ui.nodes
      .filter(
        (n) =>
          n.attributes.node_type === "input" &&
          (n.attributes.type === "hidden" || n.group === "default"),
      )
      .map((n) => {
        if (
          n.attributes.node_type === "input" &&
          n.attributes.name ===
            "transient_payload.captcha_turnstile_response" &&
          turnstileResponse
        ) {
          n.attributes.value = turnstileResponse
        }
        return n
      })

    const hiddenData = computeDefaultValues({
      active: flowContainer.flow.active,
      ui: { nodes: hiddenFields },
    })

    if (resendCodeNode?.attributes && "name" in resendCodeNode.attributes) {
      const data: FormValues = {
        code: undefined,
        [resendFieldName(resendCodeNode.attributes.name)]:
          resendCodeNode.attributes.value,
        method: "code",
      }
      resend(() => formSubmit({ ...hiddenData, ...data }))
    }
  }, [
    flowContainer.flow.active,
    flowContainer.flow.ui.nodes,
    formSubmit,
    resend,
    resendCodeNode?.attributes,
    turnstileResponse,
  ])

  let resendCodeStatus: OryResendCodeStatus = "idle"
  if (sending) {
    resendCodeStatus = "sending"
  } else if (
    resolved?.flow === flowContainer.flow &&
    !flowHasErrors(resolved.flow.ui) &&
    !flowContainer.formState.isSubmitting
  ) {
    resendCodeStatus = "sent"
  }

  return {
    resendCode: handleResend,
    resendCodeNode,
    resendCodeStatus,
  }
}
