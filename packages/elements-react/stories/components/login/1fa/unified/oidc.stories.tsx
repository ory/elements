// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LoginFlowFromJSON } from "@ory/client-fetch"
import type { Meta, StoryObj } from "@storybook/react-vite"
import {
  config,
  lastUsedMethodStorage,
  listOnlySsoProviders,
} from "../../../../utils"
import { Login } from "../../../../../src/theme/default"

const oidcNodes = LoginFlowFromJSON(
  require("$snapshots/login/1fa/unified/oidc/with-password/initial-form.json"),
)

const meta = {
  title: "Ory Elements/Login/First Factor/Unified/OIDC",
  component: Login,
  parameters: {
    layout: "centered",
  },
} satisfies Meta<typeof Login>

export default meta

type Story = StoryObj<typeof meta>

const lastUsedConfig = {
  ...config,
  project: { ...config.project, show_last_used_method: true },
}

export const OneSocialButton: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
    ]),
    config,
  },
}

export const TwoSocialButtons: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
    ]),
    config,
  },
}

export const TwoSocialButtonsLastUsed: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
    ]),
    config: lastUsedConfig,
    lastUsedMethodStorage: lastUsedMethodStorage({
      method: "oidc",
      provider: "google",
    }),
  },
}

export const ThreeSocialButtons: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
      "github",
    ]),
    config,
  },
}

export const FourSocialButtons: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
      "github",
      "linkedin",
    ]),
    config,
  },
}

export const FourSocialButtonsLastUsed: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
      "github",
      "linkedin",
    ]),
    config: lastUsedConfig,
    lastUsedMethodStorage: lastUsedMethodStorage({
      method: "oidc",
      provider: "github",
    }),
  },
}

export const FiveSocialButtons: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
      "github",
      "linkedin",
      "auth0",
    ]),
    config,
  },
}

export const SixSocialButtons: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
      "github",
      "linkedin",
      "auth0",
      "apple",
    ]),
    config,
  },
}

export const SevenSocialButtons: Story = {
  args: {
    flow: listOnlySsoProviders(LoginFlowFromJSON(oidcNodes), "oidc", [
      "google",
      "x",
      "github",
      "linkedin",
      "auth0",
      "apple",
      "microsoft",
    ]),
    config,
  },
}

export const AllButtons: Story = {
  args: {
    flow: LoginFlowFromJSON(oidcNodes),
    config,
  },
}

export const AllButtonsPasswordDisabled: Story = {
  args: {
    flow: LoginFlowFromJSON(
      require("$snapshots/login/1fa/unified/oidc/standalone/initial-form.json"),
    ),
    config,
  },
}
