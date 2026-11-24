// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import type { StorybookConfig } from "@storybook/react-vite"

import { createRequire } from "node:module"
import path from "path"
import { mergeConfig } from "vite"
import svgr from "vite-plugin-svgr"
import {
  snapshotIndexer,
  snapshotStoriesPlugin,
} from "./snapshot-stories/index"

// vite-plugin-require is CommonJS, so an ES import gets its exports object, not the plugin.
const vitePluginRequire: typeof import("vite-plugin-require").default =
  createRequire(import.meta.url)("vite-plugin-require").default

const config: StorybookConfig = {
  stories: ["../**/*.stories.@(ts|tsx)", "../.stub-responses/**/*.json"],
  experimental_indexers: (indexers = []) => [snapshotIndexer, ...indexers],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  staticDirs: ["./public"],

  viteFinal: (config) => {
    return mergeConfig(config, {
      plugins: [
        snapshotStoriesPlugin(),
        vitePluginRequire(),
        svgr({
          include: "**/*.svg",
          svgrOptions: {
            svgProps: {
              width: "{props?.width ? props.width : props?.size ?? 20}",
              height: "{props?.height ? props.height : props?.size ?? 20}",
            },
          },
        }),
      ],
      resolve: {
        alias: [
          {
            find: "$snapshots",
            replacement: path.resolve(
              import.meta.dirname,
              "../.stub-responses",
            ),
          },
          {
            find: "@ory/elements-react",
            replacement: path.resolve(import.meta.dirname, "../src"),
          },
        ],
      },
    })
  },
}

export default config
