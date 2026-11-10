// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiText } from "@ory/client-fetch"
import { useIntl } from "react-intl"
import { resolveLabel } from "../../../../util/nodes"
import { parseMarkdownLinks } from "../../utils/markdown-links"

type CheckboxLabelProps = {
  label?: UiText
}

export function computeLabelElements(labelText: string) {
  return parseMarkdownLinks(labelText).map((segment, index) =>
    segment.type === "link" ? (
      <a
        key={index}
        href={segment.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-button-link-brand-brand underline hover:text-button-link-brand-brand-hover"
      >
        {segment.text}
      </a>
    ) : (
      segment.value
    ),
  )
}

export function CheckboxLabel({ label }: CheckboxLabelProps) {
  const intl = useIntl()
  if (!label) {
    return null
  }

  const labelText = resolveLabel(label, intl)

  return <>{computeLabelElements(labelText)}</>
}
