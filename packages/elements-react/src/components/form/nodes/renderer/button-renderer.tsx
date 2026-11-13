// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiNodeGroupEnum } from "@ory/client-fetch"
import { useCallback, useEffect } from "react"
import { useFormContext } from "react-hook-form"
import { useDebounceValue } from "usehooks-ts"
import { useComponents, useOryFlow } from "../../../../context"
import { useOryRecordPasskeyChoice } from "../../../../context/last-used-method"
import { useIsOryNativeSubmitBlocked } from "../../../../context/submit-gate"
import { OryNodeButtonButtonProps } from "../../../../types"
import { triggerToWindowCall } from "../../../../util/ui"
import { UiNodeInput } from "../../../../util/utilFixSDKTypesHelper"

type ButtonRendererProps = {
  node: UiNodeInput
}

export function ButtonRenderer({ node }: ButtonRendererProps) {
  const { Node } = useComponents()
  const { formState, setValue } = useFormContext()
  const { formState: oryFormState } = useOryFlow()
  const [clicked, setClicked] = useDebounceValue(false, 100)
  const isNativeSubmitBlocked = useIsOryNativeSubmitBlocked()
  const recordPasskeyChoice = useOryRecordPasskeyChoice()

  const handleClick = useCallback(() => {
    setValue(node.attributes.name, node.attributes.value)
    setClicked(true)
    if (node.attributes.onclickTrigger) {
      if (
        node.group === UiNodeGroupEnum.Passkey ||
        node.group === UiNodeGroupEnum.Webauthn
      ) {
        recordPasskeyChoice(node.group)
      }
      triggerToWindowCall(node.attributes.onclickTrigger)
    }
  }, [node.attributes, node.group, setValue, setClicked, recordPasskeyChoice])

  const buttonProps = {
    type: node.attributes.type === "submit" ? "submit" : "button",
    name: node.attributes.name,
    value: node.attributes.value,
    onClick: handleClick,
    disabled:
      node.attributes.disabled ||
      !formState.isReady ||
      !oryFormState.isReady ||
      oryFormState.isSubmitting ||
      (!!node.attributes.onclickTrigger && isNativeSubmitBlocked),
  } satisfies OryNodeButtonButtonProps

  useEffect(() => {
    if (!oryFormState.isSubmitting && clicked) {
      setClicked(false)
    }
  }, [oryFormState.isSubmitting, setClicked, clicked])

  return (
    <Node.Button
      attributes={node.attributes}
      node={node}
      buttonProps={buttonProps}
      isSubmitting={clicked && oryFormState.isSubmitting}
    />
  )
}

/**
 * Renders the component passed for button nodes.
 *
 * @param props - The properties of the button node to render.
 * @returns A React element representing the button node.
 */
export type ButtonRenderer = typeof ButtonRenderer
