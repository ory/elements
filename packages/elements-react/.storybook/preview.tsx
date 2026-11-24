// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import type { Decorator, Preview } from "@storybook/react-vite"
import { merge } from "lodash"
import "../src/theme/default/global.css"
import "./global.css"
import MockDate from "mockdate"

const preview: Preview = {
  parameters: {
    backgrounds: {
      options: {
        light: { name: "light", value: "#f5f5f5" },
        dark: { name: "dark", value: "#333333" },
      },
    },
    actions: { argTypesRegex: "^on[A-Z].*" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },

    a11y: {
      config: {},
      /*
       * Axe's options parameter
       * See https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#options-parameter
       * to learn more about the available options.
       */
      options: {
        // TODO: try to meet "wcag2aaa" (error messages are don't have enough contrast)
        // runOnly: ["wcag2a", "wcag2aa", "best-practice"],
      },
    },
  },

  initialGlobals: {
    backgrounds: {
      value: "light",
    },
  },
}

const withProviders: Decorator = (Story, context) => {
  const { locale } = context.globals

  return (
    <Story
      args={merge(
        {},
        {
          config: {
            intl: {
              locale: locale && typeof locale === "string" ? locale : "en",
            },
          },
        },
        context.args,
      )}
    />
  )
}

const withMockDate: Decorator = (Story, { parameters }) => {
  MockDate.reset()
  if (parameters.date instanceof Date) {
    MockDate.set(parameters.date)
  }
  return <Story />
}

const originalFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(
    input instanceof Request ? input.url : String(input),
    window.location.href,
  )
  if (url.pathname === "/self-service/logout/browser") {
    return Promise.resolve(
      Response.json({
        logout_url:
          "http://localhost:0000/self-service/logout?token=ory_lo_XXXXXXXXX",
        logout_token: "ory_lo_XXXXXXXXX",
      }),
    )
  }
  return originalFetch(input, init)
}

// export decorators for storybook to wrap your stories in
export const decorators = [withProviders, withMockDate]

export const globalTypes = {
  locale: {
    name: "Locale",
    description: "Internationalization locale",
    toolbar: {
      icon: "globe",
      items: [
        { value: "en", title: "English" },
        { value: "de", title: "German" },
        { value: "sv", title: "Swedish" },
        { value: "fr", title: "French" },
        { value: "es", title: "Spanish" },
      ],
      showName: true,
    },
  },
}

export default preview
