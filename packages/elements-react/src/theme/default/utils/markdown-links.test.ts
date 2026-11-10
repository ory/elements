// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { parseMarkdownLinks } from "./markdown-links"

test("should return a single text segment when there is no link", () => {
  expect(parseMarkdownLinks("Accept the terms")).toEqual([
    { type: "text", value: "Accept the terms" },
  ])
})

test("should parse a single markdown link", () => {
  expect(parseMarkdownLinks("[terms](https://example.com/t)")).toEqual([
    { type: "link", text: "terms", url: "https://example.com/t" },
  ])
})

test("should keep surrounding text around a link", () => {
  expect(parseMarkdownLinks("See [terms](https://x.io/t) now")).toEqual([
    { type: "text", value: "See " },
    { type: "link", text: "terms", url: "https://x.io/t" },
    { type: "text", value: " now" },
  ])
})

test("should parse multiple links", () => {
  expect(parseMarkdownLinks("[a](https://a.io) and [b](https://b.io)")).toEqual(
    [
      { type: "link", text: "a", url: "https://a.io" },
      { type: "text", value: " and " },
      { type: "link", text: "b", url: "https://b.io" },
    ],
  )
})

const plainTextLabels: [string, string][] = [
  ["empty link text", "[](https://a.io)"],
  ["an empty url", "[a]()"],
  ["a missing closing parenthesis", "[a](https://a.io"],
  ["a space between the brackets and the parentheses", "[a] (https://a.io)"],
  ["an unterminated bracket", "see [terms"],
]
plainTextLabels.forEach(([name, label]) => {
  test(`should keep a label with ${name} as plain text`, () => {
    expect(parseMarkdownLinks(label)).toEqual([{ type: "text", value: label }])
  })
})

test("should allow an opening bracket inside the link text", () => {
  expect(parseMarkdownLinks("[[a](https://a.io)")).toEqual([
    { type: "link", text: "[a", url: "https://a.io" },
  ])
})

test("should allow parentheses inside the link text", () => {
  expect(parseMarkdownLinks("[(a)](https://a.io)")).toEqual([
    { type: "link", text: "(a)", url: "https://a.io" },
  ])
})

test("should end the url at the first closing parenthesis", () => {
  expect(parseMarkdownLinks("[a](https://a.io))")).toEqual([
    { type: "link", text: "a", url: "https://a.io" },
    { type: "text", value: ")" },
  ])
})

const longLabels: [string, string][] = [
  ["unterminated brackets", "[".repeat(1_000_000)],
  [
    "opening brackets that share one closing bracket",
    "[".repeat(1_000_000) + "]",
  ],
  ["links with a missing closing parenthesis", "[a](".repeat(250_000)],
]
longLabels.forEach(([name, label]) => {
  test(`should parse a long label of ${name} in linear time`, () => {
    const start = performance.now()
    const segments = parseMarkdownLinks(label)
    const elapsed = performance.now() - start
    expect(segments).toEqual([{ type: "text", value: label }])
    expect(elapsed).toBeLessThan(500)
  })
})
