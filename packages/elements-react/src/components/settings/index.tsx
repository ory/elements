// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OryNodeButtonButtonProps } from "../../types"
import {
  OryRecoveryCode,
  OryRecoveryCodesUsage,
} from "../../util/recovery-codes"
import {
  UiNodeImage,
  UiNodeInput,
  UiNodeText,
} from "../../util/utilFixSDKTypesHelper"

export * from "./settings-card"

/**
 * Props for the recovery codes section of the settings flow.
 */
export type OrySettingsRecoveryCodesProps = {
  /** @deprecated Use the `label` of each entry in `recoveryCodes` instead. */
  codes: string[]
  /**
   * The revealed recovery codes, spent and unspent, in display order. Empty
   * until the user reveals or regenerates the codes.
   *
   * `label` is the text to show: the code itself, or a localized label such as
   * "Used Aug 18" for a spent code. Labels are not unique, because codes spent
   * on the same day share a label, so key rendered entries by index.
   */
  recoveryCodes: (OryRecoveryCode & { label: string })[]
  /**
   * How many codes are left. After the user reveals the codes, it is counted
   * from them. Undefined while regenerated codes await confirmation, and before
   * the user reveals the codes when Ory sends no count.
   */
  usage: OryRecoveryCodesUsage | undefined
  regenerateButton: UiNodeInput | undefined
  revealButton: UiNodeInput | undefined
  onRegenerate: () => void
  onReveal: () => void
  isSubmitting: boolean
}

export type OrySettingsTotpProps = {
  totpImage: UiNodeImage | undefined
  totpSecret: UiNodeText | undefined
  totpInput: UiNodeInput | undefined
  totpUnlink: UiNodeInput | undefined
  onUnlink: () => void
  isSubmitting: boolean
}

/**
 * Props for a button used in the settings flow
 */
export type OryNodeSettingsButton = {
  /** @deprecated - use buttonProps.onClick */
  onClick: () => void
  buttonProps: OryNodeButtonButtonProps
} & UiNodeInput

export type OrySettingsSsoProps = {
  linkButtons: OryNodeSettingsButton[]
  unlinkButtons: OryNodeSettingsButton[]
  isSubmitting: boolean
}

export type OrySettingsWebauthnProps = {
  nameInput: UiNodeInput
  triggerButton: OryNodeSettingsButton
  removeButtons: OryNodeSettingsButton[]
  isSubmitting: boolean
}

export type OrySettingsPasskeyProps = {
  triggerButton: OryNodeSettingsButton
  removeButtons: OryNodeSettingsButton[]
  isSubmitting: boolean
}

export type OrySettingsDeviceauthnProps = {
  removeButtons: OryNodeSettingsButton[]
  isSubmitting: boolean
}
