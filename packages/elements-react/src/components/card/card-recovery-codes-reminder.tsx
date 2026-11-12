// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

"use client"

import { UiNodeGroupEnum, UiTextTypeEnum } from "@ory/client-fetch"
import { useState } from "react"
import { useIntl } from "react-intl"
import { useComponents, useOryConfiguration, useOryFlow } from "../../context"
import { FormStateRecoveryCodesReminder } from "../../context/form-state"
import { UiNodeInput } from "../../util/utilFixSDKTypesHelper"
import { OryCard } from "./card"
import { OryCardContent } from "./content"
import { OryCardHeader } from "./header"

const nonKratosLabelId = 9999111

const generateButtonName = "lookup_secret_reminder_generate"
const continueButtonName = "reminder_continue"

function reminderButtonNode(name: string, label: string): UiNodeInput {
  return {
    type: "input",
    group: UiNodeGroupEnum.LookupSecret,
    meta: {
      label: { id: nonKratosLabelId, text: label, type: UiTextTypeEnum.Info },
    },
    attributes: {
      node_type: "input",
      name,
      type: "button",
      value: "",
      disabled: false,
    },
    messages: [],
  }
}

type OryRecoveryCodesReminderCardProps = {
  formState: FormStateRecoveryCodesReminder
}

/**
 * Reminds the user to generate new backup recovery codes after a login that
 * left few codes, before the login's redirect is followed.
 *
 * @param props - The reminder form state.
 * @returns The reminder card.
 */
export function OryRecoveryCodesReminderCard({
  formState,
}: OryRecoveryCodesReminderCardProps) {
  const { Form, Node } = useComponents()
  const {
    dispatchFormState,
    formState: { isSubmitting },
  } = useOryFlow()
  const config = useOryConfiguration()
  const intl = useIntl()
  const [clicked, setClicked] = useState<string>()

  const buttons = [
    {
      intent: "primary" as const,
      node: reminderButtonNode(
        generateButtonName,
        intl.formatMessage({
          id: "login.lookup_secret.reminder.generate",
          defaultMessage: "Generate new codes",
          description:
            "Button on the reminder shown after a login with a backup recovery code. Opens the account settings.",
        }),
      ),
      onClick: () => {
        dispatchFormState({ type: "page_redirect" })
        window.location.assign(config.project.settings_ui_url)
      },
    },
    {
      intent: "secondary" as const,
      node: reminderButtonNode(
        continueButtonName,
        intl.formatMessage({
          id: "login.lookup_secret.reminder.continue",
          defaultMessage: "Continue",
          description:
            "Button on the reminder shown after a login with a backup recovery code. Continues the login.",
        }),
      ),
      onClick: formState.onContinue,
    },
  ]

  return (
    <OryCard>
      <OryCardHeader />
      <OryCardContent>
        <Form.Group>
          {buttons.map(({ intent, node, onClick }) => (
            <Node.Button
              key={node.attributes.name}
              node={node}
              attributes={node.attributes}
              intent={intent}
              isSubmitting={isSubmitting && clicked === node.attributes.name}
              buttonProps={{
                type: "button",
                name: node.attributes.name,
                value: node.attributes.value,
                disabled: isSubmitting,
                onClick: () => {
                  setClicked(node.attributes.name)
                  onClick()
                },
              }}
            />
          ))}
        </Form.Group>
      </OryCardContent>
    </OryCard>
  )
}
