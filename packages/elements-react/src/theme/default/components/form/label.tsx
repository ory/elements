// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  FlowType,
  getNodeLabel,
  instanceOfUiText,
  UiNodeInputAttributes,
} from "@ory/client-fetch"
import {
  messageTestId,
  OryNodeLabelProps,
  OryResendCodeStatus,
  useComponents,
  useOryConfiguration,
  useOryFlow,
  useResendCode,
} from "@ory/elements-react"
import { useEffect, useMemo, useState } from "react"
import { useIntl } from "react-intl"
import { resendCodeLabelId, resolveLabel } from "../../../../util/nodes"
import { cn } from "../../utils/cn"
import { initFlowUrl } from "../../utils/url"
import { kratosMessages } from "../../../../util/i18n/generated/kratosMessages"
import CheckIcon from "../../assets/icons/check.svg"

export function DefaultLabel({
  node,
  children,
  attributes,
  fieldError,
}: OryNodeLabelProps) {
  const intl = useIntl()
  const label = getNodeLabel(node)
  const { Message } = useComponents()
  const isCodeInput = attributes.name === "code" && node.group === "code"

  return (
    <div className="flex flex-col gap-1 antialiased">
      {(label || isCodeInput) && (
        <span className="inline-flex justify-between">
          {label && (
            <label
              {...messageTestId(label)}
              className="leading-normal text-input-foreground-primary"
              htmlFor={attributes.name}
              data-testid={`ory/form/node/input/label/${attributes.name}`}
            >
              {resolveLabel(label, intl)}
            </label>
          )}
          <LabelAction attributes={attributes} />
          {isCodeInput && <ResendCodeButton />}
        </span>
      )}
      {children}
      {node.messages.map((message) => (
        <Message.Content key={message.id} message={message} />
      ))}
      {fieldError && instanceOfUiText(fieldError) && (
        <Message.Content message={fieldError} />
      )}
    </div>
  )
}

const sentConfirmationMs = 5000

function useSentConfirmation(status: OryResendCodeStatus) {
  const [previousStatus, setPreviousStatus] = useState(status)
  const [expired, setExpired] = useState(false)
  if (status !== previousStatus) {
    setPreviousStatus(status)
    setExpired(false)
  }

  useEffect(() => {
    if (status !== "sent") {
      return
    }
    const timer = setTimeout(() => setExpired(true), sentConfirmationMs)
    return () => clearTimeout(timer)
  }, [status])

  return status === "sent" && !expired
}

function ResendCodeButton() {
  const intl = useIntl()
  const { resendCode, resendCodeNode, resendCodeStatus } = useResendCode()
  const showSent = useSentConfirmation(resendCodeStatus)

  if (resendCodeNode?.attributes.node_type !== "input") {
    return null
  }

  const sentMessage = intl.formatMessage({
    id: "forms.resend-code.sent",
    defaultMessage: "Code sent",
  })

  return (
    <>
      <button
        type="button"
        name={resendCodeNode.attributes.name}
        value={resendCodeNode.attributes.value}
        onClick={showSent ? undefined : resendCode}
        aria-disabled={resendCodeStatus === "sending" || showSent || undefined}
        data-loading={resendCodeStatus === "sending"}
        className={cn(
          "transition-colors",
          showSent
            ? "inline-flex cursor-default items-center gap-1 text-interface-foreground-validation-success"
            : "cursor-pointer text-button-link-brand-brand underline hover:text-button-link-brand-brand-hover loading:pointer-events-none loading:animate-busy-dim loading:cursor-wait",
        )}
      >
        {showSent ? (
          <>
            <CheckIcon size={16} aria-hidden="true" className="shrink-0" />
            {sentMessage}
          </>
        ) : (
          intl.formatMessage(kratosMessages[resendCodeLabelId])
        )}
      </button>
      {/* Always rendered, so screen readers register the region before its text changes. */}
      <span role="status" className="sr-only">
        {showSent && sentMessage}
      </span>
    </>
  )
}

type LabelActionProps = {
  attributes: UiNodeInputAttributes
}

function LabelAction({ attributes }: LabelActionProps) {
  const intl = useIntl()
  const { flowType, flow, formState } = useOryFlow()
  const config = useOryConfiguration()

  const action = useMemo(() => {
    if (
      flowType === FlowType.Login &&
      config.project.recovery_enabled &&
      !flow.refresh
    ) {
      if (formState.current === "provide_identifier") {
        if (attributes.name === "identifier") {
          return {
            message: intl.formatMessage({
              id: "forms.label.recover-account",
              defaultMessage: "Recover Account",
            }),
            href: initFlowUrl(config.sdk.url, "recovery", flow),
            testId: "recover-account",
          }
        }
      } else if (attributes.type === "password") {
        return {
          message: intl.formatMessage({
            id: "forms.label.forgot-password",
            defaultMessage: "Forgot Password?",
          }),
          href: initFlowUrl(config.sdk.url, "recovery", flow),
          testId: "forgot-password",
        }
      }
    }
  }, [
    attributes,
    config.project.recovery_enabled,
    flow,
    flowType,
    intl,
    config.sdk.url,
    formState,
  ])

  return action ? (
    <a
      href={action.href}
      className="text-button-link-brand-brand underline transition-colors hover:text-button-link-brand-brand-hover"
      data-testid={`ory/screen/login/action/${action.testId}`}
    >
      {action.message}
    </a>
  ) : null
}
