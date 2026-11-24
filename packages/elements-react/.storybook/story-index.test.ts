/**
 * @jest-environment node
 */
// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import storyIds from "./story-ids.json"

const FIXTURE = path.join(__dirname, "story-ids.json")

// Storybook ships ESM only, so the index is built in a separate Node process.
const BUILD_INDEX = `
const { buildIndex } = await import("storybook/internal/core-server")
const index = await buildIndex({ configDir: process.argv[1], disableTelemetry: true })
console.log(JSON.stringify(Object.keys(index.entries).sort()))
`

/**
 * Story ids are the keys Chromatic files its baselines under, so a story that
 * changes id silently loses its history. `story-ids.json` lists every id
 * Storybook currently produces — adding, removing or renaming a story has to
 * show up as a diff there and be approved together with the Chromatic run.
 *
 * Regenerate with `UPDATE_STORY_IDS=1 pnpm exec nx run @ory/elements-react:test`.
 */
test("every story keeps the id its Chromatic baseline is filed under", () => {
  const output = execFileSync(
    process.execPath,
    ["--input-type=module", "-e", BUILD_INDEX, __dirname],
    { cwd: __dirname, encoding: "utf8" },
  )
  const ids: unknown = JSON.parse(output.trim().split("\n").pop() ?? "[]")

  if (process.env.UPDATE_STORY_IDS) {
    fs.writeFileSync(FIXTURE, `${JSON.stringify(ids, null, 2)}\n`)
    return
  }

  expect(ids).toEqual(storyIds)
}, 120_000)
