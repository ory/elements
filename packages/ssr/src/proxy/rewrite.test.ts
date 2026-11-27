// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OryProxyOptions } from "./proxy"
import { rewriteUrls } from "./rewrite"

describe("rewriteUrls", () => {
  const config: Pick<OryProxyOptions, "project"> = {
    project: {
      recovery_ui_url: "/custom/recovery",
      registration_ui_url: "/custom/registration",
      login_ui_url: "/custom/login",
      verification_ui_url: "/custom/verification",
      settings_ui_url: "/custom/settings",
      error_ui_url: "/custom/error",
      default_locale: "en",
      default_redirect_url: "/",
      locale_behavior: "force_default",
      name: "Ory Next.js App Router Example",
      registration_enabled: true,
      verification_enabled: true,
      recovery_enabled: true,
    },
  }

  it("should rewrite URLs based on config overrides", () => {
    const source = "https://example.com/ui/login"
    const matchBaseUrl = "https://example.com"
    const selfUrl = "https://self.com"
    const result = rewriteUrls(source, matchBaseUrl, selfUrl, config)
    expect(result).toBe("https://self.com/custom/login")
  })

  it("should replace base URL with self URL", () => {
    const source = "https://example.com/some/path"
    const matchBaseUrl = "https://example.com"
    const selfUrl = "https://self.com"
    const result = rewriteUrls(source, matchBaseUrl, selfUrl, config)
    expect(result).toBe("https://self.com/some/path")
  })

  describe("OAuth2 and OpenID Connect URLs", () => {
    const matchBaseUrl = "https://example.com"
    const selfUrl = "https://self.com"

    it.each([
      "https://example.com/oauth2/auth?client_id=c&login_verifier=v&state=s",
      "https://example.com/oauth2/auth?client_id=c&consent_verifier=v",
      "https://example.com/oauth2/sessions/logout?logout_verifier=v",
      "https://example.com/oauth2/fallbacks/error?error=e",
      "https://example.com/oauth2/token",
      "https://example.com/oauth2",
      "https://example.com/.well-known/openid-configuration",
      "https://example.com/.well-known/jwks.json",
      "https://example.com/userinfo",
      "https://example.com/userinfo#fragment",
      '{"url":"https://example.com/oauth2"}',
      "<a href='https://example.com/.well-known/openid-configuration'>",
      "[discovery](https://example.com/userinfo)",
      "https://example.com/.well-known/oauth-authorization-server",
    ])("keeps %s on the Ory origin", (source) => {
      expect(rewriteUrls(source, matchBaseUrl, selfUrl, config)).toBe(source)
    })

    it.each([
      [
        "https://example.com/oauth2-callback",
        "https://self.com/oauth2-callback",
      ],
      ["https://example.com/oauth2x/auth", "https://self.com/oauth2x/auth"],
      ["https://example.com/userinfos", "https://self.com/userinfos"],
      [
        "https://example.com/oauth2+callback",
        "https://self.com/oauth2+callback",
      ],
      ["https://example.com/oauth2;v=1", "https://self.com/oauth2;v=1"],
      ["https://example.com/userinfo@x", "https://self.com/userinfo@x"],
      ["https://example.com/oauth2%2Dx", "https://self.com/oauth2%2Dx"],
      [
        "https://example.com/.well-known/ory/webauthn.js",
        "https://self.com/.well-known/ory/webauthn.js",
      ],
    ])("still rewrites %s, which only shares a prefix", (source, expected) => {
      expect(rewriteUrls(source, matchBaseUrl, selfUrl, config)).toBe(expected)
    })

    it("rewrites Kratos URLs and keeps OAuth2 URLs in the same JSON body", () => {
      const source = JSON.stringify({
        error: { id: "browser_location_change_required", code: 422 },
        redirect_browser_to:
          "https://example.com/oauth2/auth?client_id=c&login_verifier=v&redirect_uri=https%3A%2F%2Fclient.example.org%2Fcb",
        ui: {
          action: "https://example.com/self-service/login?flow=f",
        },
      }).replace(/&/g, "\\u0026")

      const result = JSON.parse(
        rewriteUrls(source, matchBaseUrl, selfUrl, config),
      )

      expect(result.redirect_browser_to).toBe(
        "https://example.com/oauth2/auth?client_id=c&login_verifier=v&redirect_uri=https%3A%2F%2Fclient.example.org%2Fcb",
      )
      expect(result.ui.action).toBe(
        "https://self.com/self-service/login?flow=f",
      )
    })

    it("rewrites each URL on its own when one URL carries another in its query", () => {
      expect(
        rewriteUrls(
          "https://example.com/self-service/login/browser?return_to=https://example.com/oauth2/auth?client_id=c",
          matchBaseUrl,
          selfUrl,
          config,
        ),
      ).toBe(
        "https://self.com/self-service/login/browser?return_to=https://example.com/oauth2/auth?client_id=c",
      )
    })

    it("leaves percent-encoded Ory URLs unchanged", () => {
      const source =
        "https://example.com/self-service/login/browser?return_to=https%3A%2F%2Fexample.com%2Foauth2%2Fauth%3Fclient_id%3Dc"
      expect(rewriteUrls(source, matchBaseUrl, selfUrl, config)).toBe(
        "https://self.com/self-service/login/browser?return_to=https%3A%2F%2Fexample.com%2Foauth2%2Fauth%3Fclient_id%3Dc",
      )
    })

    it("keeps OAuth2 URLs when the self URL contains replacement patterns", () => {
      expect(
        rewriteUrls(
          "https://example.com/self-service/login https://example.com/oauth2/auth",
          matchBaseUrl,
          "https://self.com/$&",
          config,
        ),
      ).toBe(
        "https://self.com/$&/self-service/login https://example.com/oauth2/auth",
      )
    })
  })
})
