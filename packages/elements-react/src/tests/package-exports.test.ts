/**
 * @jest-environment node
 */
// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { execFileSync, spawnSync } from "child_process"
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "fs"
import { tmpdir } from "os"
import { join } from "path"
import { packageRootOf } from "../../scripts/agent-docs"

const packageRoot = packageRootOf(__filename)

jest.setTimeout(300_000)

type ExportTarget = string | { [condition: string]: ExportTarget }

function exportedFiles(target: ExportTarget): string[] {
  if (typeof target === "string") {
    return [target.replace(/^\.\//, "")]
  }
  return Object.values(target).flatMap(exportedFiles)
}

let unpacked: string
let packed: string[]

beforeAll(() => {
  const workdir = mkdtempSync(join(tmpdir(), "elements-react-pack-"))
  // Packs the dist/ that the build target produced. Rebuilding here would
  // clean dist/ under tasks that read it in parallel, such as api-extractor.
  execFileSync(
    "pnpm",
    ["pack", "--ignore-scripts", "--pack-destination", workdir],
    { cwd: packageRoot, stdio: "pipe" },
  )
  const tarball = readdirSync(workdir).find((file) => file.endsWith(".tgz"))
  if (!tarball) {
    throw new Error(`pnpm pack wrote no tarball to ${workdir}`)
  }

  unpacked = join(workdir, "node_modules", "@ory", "elements-react")
  mkdirSync(unpacked, { recursive: true })
  execFileSync("tar", [
    "xzf",
    join(workdir, tarball),
    "-C",
    unpacked,
    "--strip-components=1",
  ])
  packed = execFileSync("tar", ["tzf", join(workdir, tarball)], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
    .map((file) => file.replace(/^package\//, ""))
})

test("should ship every file the exports map names", () => {
  const manifest = JSON.parse(
    readFileSync(join(packageRoot, "package.json"), "utf8"),
  ) as { exports: Record<string, ExportTarget> }

  const missing = Object.entries(manifest.exports).flatMap(
    ([subpath, target]) =>
      exportedFiles(target)
        .filter((file) => !packed.includes(file))
        .map((file) => `${subpath} -> ${file}`),
  )
  expect(missing).toEqual([])
})

const tailwindKeys = [
  "backgroundColor",
  "borderColor",
  "borderRadius",
  "colors",
  "fill",
  "ringColor",
]

function loadTailwindTheme(script: string, args: string[] = []) {
  const output = execFileSync(process.execPath, [...args, "-e", script], {
    cwd: join(unpacked, "..", "..", ".."),
    encoding: "utf8",
    stdio: "pipe",
  })
  return JSON.parse(output) as Record<string, Record<string, string>>
}

function expectTailwindTheme(theme: Record<string, Record<string, string>>) {
  expect(Object.keys(theme).sort()).toEqual(tailwindKeys)
  expect(theme.colors).toEqual(
    expect.objectContaining({
      "brand-100": "var(--brand-100)",
      "ui-100": "var(--ui-100)",
    }),
  )
  expect(theme.borderRadius).toEqual(
    expect.objectContaining({ buttons: "var(--radius-buttons)" }),
  )
  for (const key of tailwindKeys) {
    for (const value of Object.values(theme[key])) {
      expect(value).toMatch(/^var\(--[\w-]+\)$/)
    }
  }
}

test("should expose the Tailwind theme values from @ory/elements-react/theme/tailwind as ESM", () => {
  expectTailwindTheme(
    loadTailwindTheme(
      `import theme from "@ory/elements-react/theme/tailwind"; console.log(JSON.stringify(theme))`,
      ["--input-type=module"],
    ),
  )
})

test("should expose the Tailwind theme values from @ory/elements-react/theme/tailwind as CommonJS", () => {
  expectTailwindTheme(
    loadTailwindTheme(
      `console.log(JSON.stringify(require("@ory/elements-react/theme/tailwind").default))`,
    ),
  )
})

test("should type the Tailwind theme default export for ESM and CommonJS consumers", () => {
  const consumers = join(unpacked, "..", "..", "..")
  const consumer = `import theme from "@ory/elements-react/theme/tailwind"
const color: string = theme.colors["brand-100"]
const radius: string = theme.borderRadius.buttons
export { color, radius }
`
  writeFileSync(join(consumers, "consumer.mts"), consumer)
  writeFileSync(join(consumers, "consumer.cts"), consumer)

  const tsc = require.resolve("typescript/bin/tsc", { paths: [packageRoot] })
  const result = spawnSync(
    process.execPath,
    [
      tsc,
      "--noEmit",
      "--strict",
      "--module",
      "nodenext",
      "--moduleResolution",
      "nodenext",
      "consumer.mts",
      "consumer.cts",
    ],
    { cwd: consumers, encoding: "utf8" },
  )
  expect(result.stdout + result.stderr).toBe("")
  expect(result.status).toBe(0)
})
