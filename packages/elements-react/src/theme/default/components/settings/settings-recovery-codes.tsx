// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OrySettingsRecoveryCodesProps } from "@ory/elements-react"
import { FormattedMessage } from "react-intl"
import { omitInputAttributes } from "../../../../util/omitAttributes"
import Download from "../../assets/icons/download.svg"
import Eye from "../../assets/icons/eye.svg"
import Refresh from "../../assets/icons/refresh.svg"
import { cn } from "../../utils/cn"
import { DefaultHorizontalDivider } from "../form/horizontal-divider"

export function DefaultSettingsRecoveryCodes({
  recoveryCodes,
  usage,
  regenerateButton,
  revealButton,
  onRegenerate,
  onReveal,
  isSubmitting,
}: OrySettingsRecoveryCodesProps) {
  const unusedCodes = recoveryCodes.flatMap((code) =>
    code.used ? [] : [code.code],
  )

  const onDownload = () => {
    const element = document.createElement("a")
    const file = new Blob([unusedCodes.join("\n")], {
      type: "text/plain",
    })
    element.href = URL.createObjectURL(file)
    element.download = "recovery-codes.txt"
    document.body.appendChild(element)
    element.click()
  }

  const hasCodes = recoveryCodes.length > 0

  return (
    <div className="flex flex-col gap-8">
      {hasCodes && <DefaultHorizontalDivider />}
      <div className="flex justify-between gap-4">
        <span className="text-interface-foreground-default-tertiary">
          {usage ? (
            <FormattedMessage
              id="settings.lookup_secret.remaining"
              defaultMessage="<b>{remaining} of {total}</b> codes left"
              description="The number of unused backup recovery codes, such as 9 of 12 codes left."
              values={{
                remaining: usage.remaining,
                total: usage.total,
                // FormattedMessage renders rich text parts as an array, so the element needs a key.
                b: (chunks) => (
                  <b
                    key="count"
                    className="font-semibold text-interface-foreground-default-primary"
                  >
                    {chunks}
                  </b>
                ),
              }}
            />
          ) : (
            revealButton && "Reveal recovery codes"
          )}
        </span>
        <div className="flex gap-2">
          {regenerateButton && hasCodes && (
            <button
              {...omitInputAttributes(regenerateButton.attributes)}
              type="submit"
              className="ml-auto"
              onClick={onRegenerate}
              disabled={isSubmitting}
              data-loading={isSubmitting}
            >
              <Refresh
                size={24}
                className="text-button-link-default-secondary hover:text-button-link-default-secondary-hover"
              />
            </button>
          )}
          {revealButton && (
            <>
              <button
                {...revealButton.attributes}
                type="submit"
                className="ml-auto"
                onClick={onReveal}
                title="Reveal recovery codes"
              >
                <Eye
                  size={24}
                  className="text-button-link-default-secondary hover:text-button-link-default-secondary-hover"
                />
              </button>
            </>
          )}
          {unusedCodes.length > 0 && (
            <button
              onClick={onDownload}
              type="button"
              className="ml-auto"
              data-testid="ory/screen/settings/group/recovery_code/download"
              title="Download recovery codes"
            >
              <Download
                size={24}
                className="text-button-link-default-secondary hover:text-button-link-default-secondary-hover"
              />
            </button>
          )}
        </div>
      </div>
      {hasCodes ? (
        <div className="rounded-general border-interface-border-default-primary bg-interface-background-default-secondary p-6">
          <div
            className="grid grid-cols-2 flex-wrap gap-4 text-sm text-interface-foreground-default-primary sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
            data-testid="ory/screen/settings/group/recovery_code/codes"
          >
            {recoveryCodes.map((code, index) => (
              <p
                key={index}
                data-used={code.used}
                className={cn(
                  code.used && "text-interface-foreground-default-tertiary",
                )}
              >
                {code.label}
              </p>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
