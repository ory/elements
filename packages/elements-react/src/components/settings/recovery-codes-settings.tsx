// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiNode } from "@ory/client-fetch"
import { useFormContext } from "react-hook-form"
import { useIntl } from "react-intl"
import { useComponents } from "../../context"
import {
  isUiNodeInput,
  isUiNodeText,
  UiNodeInput,
  UiNodeText,
} from "../../util/utilFixSDKTypesHelper"
import { Node } from "../form/nodes/node"
import {
  settingsCardDescriptions,
  settingsCardTitles,
} from "../../util/i18n/settingsCardMessages"
import {
  formatUsedRecoveryCode,
  parseRecoveryCodes,
  recoveryCodesUsage,
} from "../../util/recovery-codes"

const getRegenerateNode = (nodes: UiNode[]): UiNodeInput | undefined =>
  nodes.find(
    (node): node is UiNodeInput =>
      "name" in node.attributes &&
      node.attributes.name === "lookup_secret_regenerate" &&
      isUiNodeInput(node),
  )

const getRevealNode = (nodes: UiNode[]): UiNodeInput | undefined =>
  nodes.find(
    (node): node is UiNodeInput =>
      "name" in node.attributes &&
      node.attributes.name === "lookup_secret_reveal" &&
      isUiNodeInput(node),
  )

const getRecoveryCodes = (nodes: UiNode[]): UiNodeText | undefined =>
  nodes.find(
    (node): node is UiNodeText =>
      "id" in node.attributes &&
      node.attributes.id === "lookup_secret_codes" &&
      isUiNodeText(node),
  )

const getDisableNode = (nodes: UiNode[]): UiNodeInput | undefined =>
  nodes.find(
    (node): node is UiNodeInput =>
      "name" in node.attributes &&
      node.attributes.name === "lookup_secret_disable" &&
      isUiNodeInput(node),
  )

const getConfirmNode = (nodes: UiNode[]): UiNodeInput | undefined =>
  nodes.find(
    (node): node is UiNodeInput =>
      "name" in node.attributes &&
      node.attributes.name === "lookup_secret_confirm" &&
      isUiNodeInput(node),
  )

interface HeadlessSettingsRecoveryCodesProps {
  nodes: UiNode[]
}

export function OrySettingsRecoveryCodes({
  nodes,
}: HeadlessSettingsRecoveryCodesProps) {
  const { Card, Form } = useComponents()
  const intl = useIntl()

  const codesNode = getRecoveryCodes(nodes)
  const revealNode = getRevealNode(nodes)
  const regenerateNode = getRegenerateNode(nodes)
  const disableNode = getDisableNode(nodes)
  const confirmNode = getConfirmNode(nodes)
  const { setValue, formState } = useFormContext()

  const recoveryCodes = parseRecoveryCodes(codesNode).map((code) => ({
    ...code,
    label: code.used ? formatUsedRecoveryCode(intl, code.usedAt) : code.code,
  }))
  const codes = recoveryCodes.map((code) => code.label)
  const usage = recoveryCodesUsage(nodes)

  const onRegenerate = () => {
    if (regenerateNode?.attributes.node_type === "input") {
      setValue(regenerateNode?.attributes.name, "true")
      setValue("method", "lookup_secret")
    }
  }

  const onReveal = () => {
    if (revealNode?.attributes.node_type === "input") {
      setValue(revealNode?.attributes.name, "true")
      setValue("method", "lookup_secret")
    }
  }

  const footerNode = disableNode ?? regenerateNode ?? confirmNode

  return (
    <>
      <Card.SettingsSectionContent
        title={intl.formatMessage(settingsCardTitles.lookup_secret)}
        description={intl.formatMessage(settingsCardDescriptions.lookup_secret)}
      >
        <Form.RecoveryCodesSettings
          codes={codes}
          recoveryCodes={recoveryCodes}
          usage={usage}
          revealButton={revealNode}
          regenerateButton={regenerateNode}
          onRegenerate={onRegenerate}
          onReveal={onReveal}
          isSubmitting={formState.isSubmitting}
        />
      </Card.SettingsSectionContent>
      <Card.SettingsSectionFooter>
        {footerNode && <Node node={footerNode} />}
      </Card.SettingsSectionFooter>
    </>
  )
}
