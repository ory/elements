---
"@ory/elements-react": minor
---

**Last used sign-in method.** The login screen can mark the social sign-in or SSO button that the user chose last time on this device with a "Last used" badge. Turn it on with `show_last_used_method: true` in `config.project`. It is off by default. The badge shows only in login flows and never on second-factor screens. On a login screen that doesn't show an identifier yet, the badge marks the provider last used by anyone on this device. Once the screen shows an identifier, for example after the user submits it, the badge marks only the provider last used with that identifier, so a person never sees another person's choice for their own identifier.

Login and registration record the method the user chooses. By default, the record is kept in one `localStorage` key, `ory_elements_last_used_method`. It holds a random per-device salt, the last method, and up to five salted, truncated SHA-256 fingerprints of identifiers with their methods. The identifier itself is never stored. While the setting is off, nothing is read or written, and the key is removed unless `lastUsedMethodStorage` is set. If storage or crypto fails, no badge shows and the form works as before.

- `OryProvider`, `Login`, and `Registration` accept `lastUsedMethodStorage`, a `LastUsedMethodStorage` with async `get` and `set`, to keep the record elsewhere. Pass the same object to both `Login` and `Registration`, or to every `OryProvider` that renders a login or registration flow. A flow without it uses `localStorage`.
- `useLastUsedMethod()` returns the `LastUsedMethod` (a `LastUsedMethodName` and, for `oidc` and `saml`, the provider) for the current login screen.
- `OryNodeSsoButtonProps.isLastUsed` is `true` on the button of the last used provider, so a custom `Node.SsoButton` can show its own badge.
- `OnSubmitHandlerProps.onRecordLastUsedMethod` lets a custom submit handler record the chosen method.
