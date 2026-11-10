// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

export type LabelSegment =
  | { type: "text"; value: string }
  | { type: "link"; text: string; url: string }

// Parses labels that may contain markdown links `[text](url)` into ordered
// segments. The link text ends at the first "]" and the url at the first ")".
export function parseMarkdownLinks(label: string): LabelSegment[] {
  const segments: LabelSegment[] = []
  let lastIndex = 0
  let pos = 0

  for (
    let open = label.indexOf("[", pos);
    open !== -1;
    open = label.indexOf("[", pos)
  ) {
    const textStart = open + 1
    const close = label.indexOf("]", textStart)
    if (close === -1) {
      break
    }
    // Every "[" before this "]" shares it as its closing bracket, so a failed
    // candidate resumes the scan after it and no span is searched twice.
    pos = close + 1
    if (close === textStart || label[close + 1] !== "(") {
      continue
    }
    const urlStart = close + 2
    const paren = label.indexOf(")", urlStart)
    if (paren === -1) {
      break
    }
    if (paren === urlStart) {
      continue
    }
    if (open > lastIndex) {
      segments.push({ type: "text", value: label.slice(lastIndex, open) })
    }
    segments.push({
      type: "link",
      text: label.slice(textStart, close),
      url: label.slice(urlStart, paren),
    })
    lastIndex = paren + 1
    pos = lastIndex
  }

  if (lastIndex < label.length) {
    segments.push({ type: "text", value: label.slice(lastIndex) })
  }
  return segments
}
