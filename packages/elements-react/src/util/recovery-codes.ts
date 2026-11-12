// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiNode } from "@ory/client-fetch"
import { defineMessages, IntlShape } from "react-intl"
import {
  isUiNodeInput,
  isUiNodeText,
  UiNodeText,
} from "./utilFixSDKTypesHelper"

/**
 * A backup recovery code shown in the settings flow.
 *
 * Ory does not send the value of a spent code, only when it was used.
 *
 * @group Utilities
 */
export type OryRecoveryCode =
  | {
      used: false
      /** The code the user can enter to sign in. */
      code: string
    }
  | {
      used: true
      /** When the code was used, if Ory sent a valid timestamp. */
      usedAt: Date | undefined
    }

/**
 * How many of the user's backup recovery codes are left.
 *
 * @group Utilities
 */
export type OryRecoveryCodesUsage = {
  /** The number of codes that were not used yet. */
  remaining: number
  /** The number of codes the user has, including spent ones. */
  total: number
}

/**
 * After a backup-code login with this many codes or fewer left, Elements
 * reminds the user to generate new ones.
 */
export const recoveryCodesReminderThreshold = 3

const unusedCodeMessageId = 1050009
const usedCodeMessageId = 1050014

const recoveryCodeMessages = defineMessages({
  used: {
    id: "settings.lookup_secret.used",
    defaultMessage: "Used",
    description: "Shown in place of a backup recovery code that was used.",
  },
  usedAt: {
    id: "settings.lookup_secret.used-at",
    defaultMessage: "Used {date}",
    description:
      "Shown in place of a backup recovery code that was used. {date} is a short date, such as Aug 18.",
  },
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
}

function parseDate(value: unknown): Date | undefined {
  if (typeof value !== "string") {
    return undefined
  }
  const date = new Date(value)
  return isNaN(date.getTime()) ? undefined : date
}

function findTextNode(nodes: UiNode[], id: string): UiNodeText | undefined {
  return nodes.find(
    (node): node is UiNodeText =>
      isUiNodeText(node) && node.attributes.id === id,
  )
}

function toUsage(
  remaining: unknown,
  total: unknown,
): OryRecoveryCodesUsage | undefined {
  if (
    !isCount(remaining) ||
    !isCount(total) ||
    total === 0 ||
    remaining > total
  ) {
    return undefined
  }
  return { remaining, total }
}

/**
 * Parses the codes of the `lookup_secret_codes` node, in the order Ory sent them.
 *
 * To find the node in `flow.ui.nodes`, narrow the nodes with {@link isUiNodeText}.
 *
 * @param node - The `lookup_secret_codes` text node, if the flow has one.
 * @returns The codes, or an empty list if the node is missing.
 *
 * @group Utilities
 */
export function parseRecoveryCodes(
  node: UiNodeText | undefined,
): OryRecoveryCode[] {
  const context: unknown = node?.attributes.text.context
  if (!isRecord(context) || !Array.isArray(context.secrets)) {
    return []
  }

  return context.secrets.flatMap((secret: unknown): OryRecoveryCode[] => {
    if (!isRecord(secret)) {
      return []
    }
    const secretContext = isRecord(secret.context) ? secret.context : {}
    switch (secret.id) {
      case unusedCodeMessageId:
        return typeof secretContext.secret === "string"
          ? [{ used: false, code: secretContext.secret }]
          : []
      case usedCodeMessageId:
        return [{ used: true, usedAt: parseDate(secretContext.used_at) }]
      default:
        return []
    }
  })
}

/**
 * Returns how many recovery codes the user has left.
 *
 * Revealed codes take precedence over the `lookup_secret_remaining` node, so
 * the count always matches the codes on screen.
 *
 * @param nodes - The nodes of the `lookup_secret` group.
 * @returns The usage, or undefined while regenerated codes await confirmation
 * or when Ory sent no usable count.
 *
 * @group Utilities
 */
export function recoveryCodesUsage(
  nodes: UiNode[],
): OryRecoveryCodesUsage | undefined {
  const awaitsConfirmation = nodes.some(
    (node) =>
      isUiNodeInput(node) && node.attributes.name === "lookup_secret_confirm",
  )
  if (awaitsConfirmation) {
    return undefined
  }

  const codesNode = findTextNode(nodes, "lookup_secret_codes")
  if (codesNode) {
    const codes = parseRecoveryCodes(codesNode)
    return toUsage(codes.filter((code) => !code.used).length, codes.length)
  }

  const context: unknown = findTextNode(nodes, "lookup_secret_remaining")
    ?.attributes.text.context
  if (!isRecord(context)) {
    return undefined
  }
  return toUsage(context.remaining_codes, context.total_codes)
}

/**
 * Reads how many recovery codes are left from the `lookup_secret` field of a
 * successful login response.
 *
 * The response is cloned before this function returns, so the caller can read
 * the body right after calling it.
 *
 * @param raw - The raw login response.
 * @returns The usage, or undefined when the response has no valid count.
 */
export function readLookupSecretUsage(
  raw: Response | undefined,
): Promise<OryRecoveryCodesUsage | undefined> {
  let body: Promise<unknown>
  try {
    if (!raw) {
      return Promise.resolve(undefined)
    }
    body = raw.clone().json()
  } catch {
    return Promise.resolve(undefined)
  }

  return body.then(
    (value: unknown) => {
      if (!isRecord(value) || !isRecord(value.lookup_secret)) {
        return undefined
      }
      return toUsage(
        value.lookup_secret.remaining_codes,
        value.lookup_secret.total_codes,
      )
    },
    () => undefined,
  )
}

/**
 * Returns the label shown in place of a spent recovery code, such as "Used Aug 18".
 *
 * @param intl - The intl object from react-intl.
 * @param usedAt - When the code was used.
 * @param now - The current time, which decides whether the year is shown.
 * @returns The localized label.
 */
export function formatUsedRecoveryCode(
  intl: IntlShape,
  usedAt: Date | undefined,
  now: Date = new Date(),
): string {
  if (!usedAt) {
    return intl.formatMessage(recoveryCodeMessages.used)
  }

  // Compares years in the formatter's time zone, which can differ from the runtime's.
  const sameYear =
    intl.formatDate(usedAt, { year: "numeric" }) ===
    intl.formatDate(now, { year: "numeric" })

  return intl.formatMessage(recoveryCodeMessages.usedAt, {
    date: intl.formatDate(usedAt, {
      month: "short",
      day: "numeric",
      ...(sameYear ? {} : { year: "numeric" }),
    }),
  })
}
