## 1.5.0

### Minor Changes

- **Forget the remembered identifier.** Ory Elements remembers the identifier from the first login step to pre-fill the recovery form. It now removes it once the user signs in, and the new `forgetLastIdentifier()` export lets apps remove it themselves, for example on logout.
- **Last used sign-in method.** The login screen can mark the social sign-in or SSO button that the user chose last time on this device with a "Last used" badge. Turn it on with `show_last_used_method: true` in `config.project`. It is off by default. The badge shows only in login flows and never on second-factor screens. On a login screen that doesn't show an identifier yet, the badge marks the provider last used by anyone on this device. Once the screen shows an identifier, for example after the user submits it, the badge marks only the provider last used with that identifier, so a person never sees another person's choice for their own identifier.
  
  Login and registration record the method the user chooses. By default, the record is kept in one `localStorage` key, `ory_elements_last_used_method`. It holds a random per-device salt, the last method, and up to five salted, truncated SHA-256 fingerprints of identifiers with their methods. The identifier itself is never stored. While the setting is off, nothing is read or written, and the key is removed unless `lastUsedMethodStorage` is set. If storage or crypto fails, no badge shows and the form works as before.
  
  - `OryProvider`, `Login`, and `Registration` accept `lastUsedMethodStorage`, a `LastUsedMethodStorage` with async `get` and `set`, to keep the record elsewhere. Pass the same object to both `Login` and `Registration`, or to every `OryProvider` that renders a login or registration flow. A flow without it uses `localStorage`.
  - `useLastUsedMethod()` returns the `LastUsedMethod` (a `LastUsedMethodName` and, for `oidc` and `saml`, the provider) for the current login screen.
  - `OryNodeSsoButtonProps.isLastUsed` is `true` on the button of the last used provider, so a custom `Node.SsoButton` can show its own badge.
  - `OnSubmitHandlerProps.onRecordLastUsedMethod` lets a custom submit handler record the chosen method.
- Backup recovery codes show how many are left, and users are reminded to generate new codes when they run low.
  
  - **Used codes.** After the user reveals their recovery codes in the settings flow, each used code shows "Used" and a short date, such as "Used Aug 18", instead of the raw text that Ory Kratos Identities sends. The downloaded file contains only unused codes.
  - **Remaining codes.** The recovery codes section in the settings flow shows how many codes are left, such as "9 of 12 codes left".
  - **Reminder after a backup code login.** When a login with a backup recovery code leaves 3 or fewer codes, `OrySelfServiceFlowCard` shows a reminder before it follows the login's redirect, except for logins that continue an OAuth2 login challenge. **Generate new codes** opens the settings UI, and **Continue** follows the redirect. The reminder is the new `recovery_codes_reminder` form state (`FormStateRecoveryCodesReminder`), entered through the `action_show_recovery_codes_reminder` action. If you pass `<Login>` your own children that don't render `OrySelfServiceFlowCard`, no reminder appears, and the login redirects as before.
  - **Custom recovery codes components.** `OrySettingsRecoveryCodesProps` has two new props: `recoveryCodes` lists each code, whether and when it was used, and the label to show for it, and `usage` holds how many codes are left. `codes` is deprecated in favor of the labels in `recoveryCodes`. It still has one entry per code, but entries can repeat, because codes used on the same day share a label. If your component uses `codes` entries as React keys, key them by index instead. If your component offers a download, build the file from the unused entries in `recoveryCodes`, not from `codes`, which now contains labels such as "Used Aug 18".
  - **Button intent.** `OryNodeButtonProps` has a new optional `intent` prop, `"primary"` or `"secondary"`, that says which action a button is. The reminder's buttons set it. If you replace `Node.Button`, style the button by `intent` when it is set.
  - **Recovery code helpers.** `parseRecoveryCodes` reads the codes from the `lookup_secret_codes` node, and `recoveryCodesUsage` returns how many codes are left. Use them to build your own recovery codes component.
  - **Custom card headers and form state handling.** The reminder card takes its title and text from `Card.Header`. If you replace `Card.Header`, render a title and text for the `recovery_codes_reminder` form state, or the card shows only its two buttons. If your code switches over every value of `formState.current`, add a case for `recovery_codes_reminder`.
  
  The reminder, and the count before the user reveals the codes, need an Ory Kratos Identities version that reports the count. With an older version, the section shows "Reveal recovery codes" as before until the user reveals the codes, and no reminder appears. See [Remaining codes](https://www.ory.com/docs/network/kratos/mfa/lookup-secrets#remaining-codes).
- One-time code screens confirm that a code was resent.
  
  On screens where users enter a one-time code, the **Resend code** link now shows
  that a new code was sent. While the request is in progress, the link is dimmed.
  After Ory sends the new code, the link reads "Code sent" with a check mark for
  five seconds, and screen readers announce it. Then it reads **Resend code**
  again. Clicks on the link do nothing while it is dimmed or reads "Code sent".
  
  Verification screens that Ory opens for a phone number, such as after sign-up or
  after a user changes their phone number, now have a working **Resend code**
  link. Before, users on these screens could not request a new code.
  
  Custom components can read the same state from `useResendCode()`. Its new
  `resendCodeStatus` value is `"sending"` while a resend is in progress, `"sent"`
  once Ory has confirmed it, and `"idle"` otherwise. Code that uses `resendCode`
  and `resendCodeNode` keeps working without changes.
  
  When a resend request fails, the error is logged to the console with the
  `[@ory/elements-react]` prefix. It no longer surfaces as an unhandled promise
  rejection.

### Patch Changes

- Passkey sign-in no longer submits the login form twice. When a user started a passkey login before Ory's WebAuthn script had finished loading, passkey autocomplete still started afterwards and submitted the form a second time, which left the user on an error page or without a session. A passkey login now cancels any passkey autocomplete that was requested before it. If passkey autocomplete fails to start, Ory Elements logs an error to the browser console instead of throwing, and the passkey button keeps working.
- `@ory/elements-react/theme/tailwind` can be imported again. Earlier releases declared the entry point but left its files out of the package, so importing it failed with a "module not found" error. It exports the Tailwind theme values, such as `colors`, `backgroundColor`, and `borderRadius`, that reference the default theme's CSS variables.

## 1.4.0

### Minor Changes

- **Login throttling.** When brute-force protection refuses a login, the pre-built forms show "Too many failed login attempts. Please try again in 30 seconds." (4010012) instead of the generic rate-limit message. The `rate_limited` event that `onError` receives carries the Ory error as `body`. For a throttled login, `body.error.id` is `login_throttled` and `body.error.details.retry_after` holds the seconds until the user can try again.
  
  Translations of a message whose context holds a `<name>_unix` timestamp can use `{<name>_unix_until_relative}`, the time left until that timestamp as a localized relative time such as "in 5 minutes".

- **Smaller bundles.** The package ships one module per source file instead of one bundle per entry point. The core, `./client`, and `./theme` entries share a single copy of each module, and bundlers can drop the modules an app does not use. The First Load JS of a Next.js login page drops from 1.19 MB to 670 kB. The `./client` and `./theme` ESM entries also load in plain Node.js.

### Patch Changes

- The password and one-time code fields keep their value while a successful login redirects, instead of emptying before the page changes. Failed submissions still clear them.

## 1.3.0

### Minor Changes

- Changes since 1.2.1.
  
  **New**
  
  - **The Ory URL comes from the flow.** `OryProvider`, `Error`, and `Consent` use the `ory_base_url` attached to a flow, error, or consent request ahead of `config.sdk.url`. The framework adapters (`@ory/nextjs`, `@ory/react-router`, `@ory/tanstack-start`) attach it on the server, so a page renders `<Login flow={flow} config={config} />` without passing the URL separately. Without the field, nothing changes. See [Configuration](https://www.ory.com/docs/elements/guides/configuration).
  - **Rate limits.** A `429 Too Many Requests` response no longer leaves the form frozen. The pre-built forms show a rate-limit message, and `onError` receives a `rate_limited` event:
  
    ```tsx
    <Login
      flow={flow}
      config={config}
      onError={(event) => {
        if (event.type === "rate_limited") {
          // Back off before letting the user retry.
        }
      }}
    />
    ```
  
  - **Form busy state.** Forms render `aria-busy` and `data-busy="hydrating" | "submitting"` from the server render on, and the default theme dims the controls while a form is busy. Custom `Form.Root` components read the same state with [`useOryFormBusy()`](https://www.ory.com/docs/elements/reference/@ory/elements-react/functions/useOryFormBusy).
  - **CAPTCHA.** The submit button stays enabled while Turnstile runs, and a submit waits for the token instead.
  - **Device authentication.** The settings flow shows a device authentication section. Replace it through `Form.DeviceauthnSettings` in `components`.
  - **Requested resources on the consent screen.** The OAuth2 consent screen lists the resource URLs the client requests. See [User login and consent flow](https://www.ory.com/docs/oauth2-oidc/custom-login-consent/flow).
  - **One-time code format.** The code input follows the configured code length and alphabet. See [One-time code format](https://www.ory.com/docs/identities/sign-in/code-format).
  - **Recovery prefill.** The recovery form is prefilled with the email or phone number entered at the identifier step of the login. The value is kept in `sessionStorage` and never appears in a URL. See [Pre-filled recovery address](https://www.ory.com/docs/elements/guides/recovery-prefill).
  - **Translations.** A key missing from a locale renders the English default instead of the key. Custom translations are merged in a single pass and also apply to Kratos messages with an empty list context. Adds the organization SSO messages, "You must accept this to continue." (4000047), and "Please set up a second authentication factor to continue." (1050024). See [Use custom translations](https://www.ory.com/docs/elements/guides/internationalization).
  - **Agent guides.** The package ships version-matched guides for coding agents and a map of its override slots in `agents/`.
  - Accepts any `@ory/client-fetch` 1.x release from 1.22.65.
  
  **Fixes**
  
  - "Choose another method" in an identifier-first login returns to the identifier step instead of a chooser that only showed SSO buttons.
  - Sign-up traits entered before choosing a social provider are kept.
  - The login form is enabled again when the user cancels the Sign in with Apple sheet on iOS, iPadOS, or Safari on macOS.
  - The form ref is attached to the default password input on React 18.
  - The phone verification screen shows the correct instruction.
  - A required consent checkbox that is left unchecked shows "You must accept this to continue." instead of "must be equal to constant true".
  - Script nodes and the Turnstile script load with the page's CSP nonce.
  - In the OAuth2 device flow, the consent screen no longer says that authorizing redirects to the client, and the error page shows device authorization errors. See [Device authorization](https://www.ory.com/docs/oauth2-oidc/device-authorization).
  - The identifier button no longer receives an `inputmode` attribute.

## 1.0.0-rc.5 (2025-05-16)

### 🩹 Fixes

- properly detect OIDC account linking ([#538](https://github.com/ory/elements/pull/538))

### ❤️ Thank You

- Jonas Hungershausen

## 1.0.0-rc.4 (2025-05-15)

### 🩹 Fixes

- properly handle missing fields in OIDC registration ([#534](https://github.com/ory/elements/pull/534))
- incorrect if branching in handle error ([#533](https://github.com/ory/elements/pull/533))
- re-enable method chooser on mfa method active screens ([#530](https://github.com/ory/elements/pull/530))

### ❤️ Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-rc.3 (2025-05-09)

### 🩹 Fixes

- captcha reloading and duplication ([#518](https://github.com/ory/elements/pull/518))
- ⚠️  rework configuration management ([#515](https://github.com/ory/elements/pull/515))
- add missing testids to method selector and checkbox ([#517](https://github.com/ory/elements/pull/517))

### ⚠️  Breaking Changes

- ⚠️  rework configuration management ([#515](https://github.com/ory/elements/pull/515))

### ❤️ Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-rc.2 (2025-04-30)

### 🚀 Features

- method translation for totp, code, webauthn ([#500](https://github.com/ory/elements/pull/500))
- add all missing stories ([#480](https://github.com/ory/elements/pull/480))
- preview deployments for example apps ([#488](https://github.com/ory/elements/pull/488))
- add back button to settings page ([#464](https://github.com/ory/elements/pull/464))

### 🩹 Fixes

- ⚠️  align configuration types to Ory Network APIs ([#423](https://github.com/ory/elements/pull/423))
- sort captcha before submit button ([#507](https://github.com/ory/elements/pull/507))
- cors credentials in default client ([#508](https://github.com/ory/elements/pull/508))
- back button should return to application ([#465](https://github.com/ory/elements/pull/465))
- adjust design of generic OIDC provider ([#492](https://github.com/ory/elements/pull/492))
- use proper id for react element arrays ([#495](https://github.com/ory/elements/pull/495))
- add test id to header messages ([#489](https://github.com/ory/elements/pull/489))
- re-add missing error message when no methods provided ([#460](https://github.com/ory/elements/pull/460))
- resend not working for registration ([#468](https://github.com/ory/elements/pull/468))
- add missing color class to registration footer ([#473](https://github.com/ory/elements/pull/473))
- resend not working for registration ([#467](https://github.com/ory/elements/pull/467))

### ⚠️  Breaking Changes

- ⚠️  align configuration types to Ory Network APIs ([#423](https://github.com/ory/elements/pull/423))

### ❤️ Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-rc.1 (2025-04-21)

### 🩹 Fixes

- re-add missing error message when no methods provided ([#460](https://github.com/ory/elements/pull/460))
- resend not working for registration ([#468](https://github.com/ory/elements/pull/468))
- add missing color class to registration footer ([#473](https://github.com/ory/elements/pull/473))
- resend not working for registration ([#467](https://github.com/ory/elements/pull/467))

### ❤️ Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-rc.0 (2025-04-17)

### 🚀 Features

- add missing translations for de, es and fr ([#456](https://github.com/ory/elements/pull/456))

### 🩹 Fixes

- correctly set input field value ([#447](https://github.com/ory/elements/pull/447))
- add missing settings padding ([#446](https://github.com/ory/elements/pull/446))
- always omit conflicting keys ([#444](https://github.com/ory/elements/pull/444))

### ❤️ Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.46 (2025-04-16)

### 🩹 Fixes

- missing hidden field regression ([#439](https://github.com/ory/elements/pull/439))
- use correct testid ([#438](https://github.com/ory/elements/pull/438))

### ❤️  Thank You

- hackerman @aeneasr

## 1.0.0-next.45 (2025-04-15)

### 🩹 Fixes

- add missing test id to scope checkbox label ([#437](https://github.com/ory/elements/pull/437))
- add missing captcha group to all methods ([#432](https://github.com/ory/elements/pull/432))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.44 (2025-04-10)

### 🩹 Fixes

- use currentColor in eye icons ([#433](https://github.com/ory/elements/pull/433))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.43 (2025-04-10)

### 🚀 Features

- add missing French translations ([#401](https://github.com/ory/elements/pull/401))

### 🩹 Fixes

- two-step registration back button ([#428](https://github.com/ory/elements/pull/428))
- resolve wcag2aa color contrast issues ([#367](https://github.com/ory/elements/pull/367))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen
- Jordan Labrosse

## 1.0.0-next.41 (2025-04-07)

### 🩹 Fixes

- resolve wcag2aa color contrast issues ([#367](https://github.com/ory/elements/pull/367))

### ❤️  Thank You

- Jonas Hungershausen
- Jordan Labrosse

## 1.0.0-next.40 (2025-04-02)

### 🚀 Features

- support SAML-native ([#395](https://github.com/ory/elements/pull/395))

### ❤️  Thank You

- hackerman @aeneasr

## 1.0.0-next.39 (2025-03-25)

### 🚀 Features

- add SAML group handling ([#390](https://github.com/ory/elements/pull/390))

### ❤️  Thank You

- hackerman @aeneasr

## 1.0.0-next.38 (2025-03-24)

### 🩹 Fixes

- hide registration link again ([#387](https://github.com/ory/elements/pull/387))

### ❤️  Thank You

- hackerman @aeneasr

## 1.0.0-next.37 (2025-03-12)

### 🩹 Fixes

- correctly render test id for error card ([#386](https://github.com/ory/elements/pull/386))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.36 (2025-03-12)

### 🩹 Fixes

- handle error messages for selected methods ([#385](https://github.com/ory/elements/pull/385))

### ❤️  Thank You

- Pierre Caillaud @pcaillaudm

## 1.0.0-next.35 (2025-03-12)

### 🚀 Features

- add more intelligent error screen ([#383](https://github.com/ory/elements/pull/383))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.34 (2025-03-12)

### 🩹 Fixes

- use correct import paths ([#384](https://github.com/ory/elements/pull/384))

### ❤️  Thank You

- hackerman @aeneasr

## 1.0.0-next.33 (2025-03-07)

### 🚀 Features

- add password toggle to input ([#378](https://github.com/ory/elements/pull/378))

### 🩹 Fixes

- validation message regression ([#380](https://github.com/ory/elements/pull/380))

### ❤️  Thank You

- Jonas Hungershausen
- Pierre Caillaud @pcaillaudm

## 1.0.0-next.32 (2025-03-06)

### 🚀 Features

- use method selector in 2fa login ([#377](https://github.com/ory/elements/pull/377))

### ❤️  Thank You

- Pierre Caillaud @pcaillaudm

## 1.0.0-next.31 (2025-03-06)

### 🚀 Features

- support captchas natively in new and old elements ([#372](https://github.com/ory/elements/pull/372))

### 🩹 Fixes

- center text on OIDC buttons and debounce state update ([#366](https://github.com/ory/elements/pull/366))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.30 (2025-03-05)

### 🩹 Fixes

- show possible OIDC connections on login method selector ([#362](https://github.com/ory/elements/pull/362))
- add correct x/twitter OIDC logo ([#364](https://github.com/ory/elements/pull/364))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.29 (2025-02-27)

### 🩹 Fixes

- remove untranslated aria label from auth list item ([#365](https://github.com/ory/elements/pull/365))
- spacing in auth method list ([#359](https://github.com/ory/elements/pull/359))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.28 (2025-02-20)

### 🩹 Fixes

- safari click handler and redirect handling ([#361](https://github.com/ory/elements/pull/361))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.27 (2025-02-18)

### 🩹 Fixes

- translate {property} in missing property validation message ([#357](https://github.com/ory/elements/pull/357))
- invisible LinkedIn icon ([#355](https://github.com/ory/elements/pull/355))
- in initFlowUrl carry over login challenge ([#347](https://github.com/ory/elements/pull/347))
- define a fallback font stack ([#349](https://github.com/ory/elements/pull/349))
- show correct OIDC provider logo ([#350](https://github.com/ory/elements/pull/350))
- brand logic in social sign in icon ([#348](https://github.com/ory/elements/pull/348))

### ❤️  Thank You

- Henning Perl @hperl
- Jonas Hungershausen

## 1.0.0-next.26 (2025-02-18)

### 🩹 Fixes

- translate {property} in missing property validation message ([#357](https://github.com/ory/elements/pull/357))
- invisible LinkedIn icon ([#355](https://github.com/ory/elements/pull/355))
- in initFlowUrl carry over login challenge ([#347](https://github.com/ory/elements/pull/347))
- show correct OIDC provider logo ([#350](https://github.com/ory/elements/pull/350))

### ❤️  Thank You

- Henning Perl @hperl
- Jonas Hungershausen

## 1.0.0-next.25 (2025-01-29)

### 🚀 Features

- expose get flow factory ([#333](https://github.com/ory/elements/pull/333))

### 🩹 Fixes

- make OIDC remove button loading state specific ([#339](https://github.com/ory/elements/pull/339))
- only show loading indicator on clicked button ([#335](https://github.com/ory/elements/pull/335))
- don't short circuit code method selector ([#336](https://github.com/ory/elements/pull/336))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.24 (2025-01-22)

### 🩹 Fixes

- only show loading indicator on clicked button ([#335](https://github.com/ory/elements/pull/335))
- don't short circuit code method selector ([#336](https://github.com/ory/elements/pull/336))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.23 (2025-01-21)

### 🩹 Fixes

- don't short circuit code method selector ([#336](https://github.com/ory/elements/pull/336))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.3 (2025-01-21)

### 🚀 Features

- expose get flow factory ([#333](https://github.com/ory/elements/pull/333))

### ❤️  Thank You

- hackerman @aeneasr

## 1.0.0-next.21 (2025-01-18)

This was a version bump only for @ory/elements-react to align it with other projects, there were no code changes.

## 1.0.0-next.20 (2025-01-16)

### 🚀 Features

- handle state transition edge cases ([f2e4023](https://github.com/ory/elements/commit/f2e4023))
- user experience improvements and e2e test coverage ([f68744c](https://github.com/ory/elements/commit/f68744c))
- do not show two-step selector if only one method exists ([6453673](https://github.com/ory/elements/commit/6453673))

### 🩹 Fixes

- better validation for code method ([b0d8e2c](https://github.com/ory/elements/commit/b0d8e2c))

### ❤️  Thank You

- aeneasr @aeneasr

## 1.0.0-next.19 (2024-12-31)

### 🩹 Fixes

- properly handle form submits in settings flow ([#322](https://github.com/ory/elements/pull/322))

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.18 (2024-12-30)

### 🚀 Features

- add page and app router examples ([#307](https://github.com/ory/elements/pull/307))
- ⚠️  add getServerSession and SessionProvider ([#309](https://github.com/ory/elements/pull/309))
- add @ory/nextjs package ([#303](https://github.com/ory/elements/pull/303))

### 🩹 Fixes

- align font sizes to design & use updated variable names ([#318](https://github.com/ory/elements/pull/318))
- properly set default value for checkboxes ([#314](https://github.com/ory/elements/pull/314))
- passkey and webauthn in settings flow ([#317](https://github.com/ory/elements/pull/317))

### ⚠️  Breaking Changes

- ⚠️  add getServerSession and SessionProvider ([#309](https://github.com/ory/elements/pull/309))

### ❤️  Thank You

- hackerman @aeneasr
- Jonas Hungershausen

## 1.0.0-next.17 (2024-11-27)


### 🚀 Features

- allow overriding OIDC logos

- enable proper account linking flows

- **core:** add react-hook form resolver


### 🩹 Fixes

- handle recovery brute force protection


### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.16 (2024-11-26)


### 🚀 Features

- allow overriding of field messages

- add test ids to components


### 🩹 Fixes

- use --font-sans CSS variable for font

- registration & login flow form states

- missing resend button on login & registration

- password validation error form state

- current identifier button overflowing on long values


### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.15 (2024-11-18)


### 🩹 Fixes

- use --font-sans CSS variable for font

- registration & login flow form states


### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.14 (2024-11-08)


### 🚀 Features

- force OIDC account selection on settings


### 🩹 Fixes

- redirect to login if session expired during settings


### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.13 (2024-11-05)


### 🩹 Fixes

- ⚠️  move useSession hook to /client entry point

- oidc linking & unlinking form properties

- hide two step registration message

- implement component merging instead of usign lodash

- replace translation merge with custom function


#### ⚠️  Breaking Changes

- ⚠️  move useSession hook to /client entry point

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.12 (2024-10-29)


### 🚀 Features

- add elements v1 packages

- add useSession hook

- add page header component with user menu

- support links in checkbox/boolean nodes

- add settings flow components


### 🩹 Fixes

- use correct node to detect two step registration

- use translations in more missing places

- short-circuit code login on two step card

- duplicate resend button on recovery & verification


### ❤️  Thank You

- Jonas Hungershausen
- Miłosz

## 1.0.0-next.11 (2024-10-22)

Breaking Changes: This update includes breaking changes to the naming of some variables and functions. Please refer to [Advisory: ory elements‐react upgrade guide to v1.0.0‐next.11](https://github.com/ory/elements/wiki/Advisory:-ory-elements%E2%80%90react-upgrade-guide-to-v1.0.0%E2%80%90next.11) for more information.


### 🚀 Features

- add elements v1 packages

- add useSession hook

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.10 (2024-10-14)


### 🩹 Fixes

- add missing translations in all places


### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.9 (2024-10-10)


### 🩹 Fixes

- add missing swedish translations


### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.8 (2024-10-07)


### 🩹 Fixes

- ⚠️  remove ory-default-theme class

- remove capitalize class from messages


#### ⚠️  Breaking Changes

- ⚠️  remove ory-default-theme class

### ❤️  Thank You

- Jonas Hungershausen

## 1.0.0-next.7 (2024-09-27)

### 🚀 Features

- add two-step login card

### 🩹 Fixes

- registration text in swedish translation

- show identifier_first node in card header

### ❤️ Thank You

- Jonas Hungershausen

## 1.0.0-next.6 (2024-09-18)

### 🩹 Fixes

- **intl:** export locales object from package root

### ❤️ Thank You

- Jonas Hungershausen

## 1.0.0-next.5 (2024-09-17)

### 🚀 Features

- @testing-library/react based tests

- **theme:** show resend code button on top of code input

### 🩹 Fixes

- **core:** use SDK instead of HTML form submissions

- **core:** use empty strings instead of undefined default values

- **core:** code form submission precendence

- ⚠️ **theme:** scope css classes with .ory-default-theme

- **theme:** social sign in button styling

- **intl:** use correct abbreveation for swedish locale

- **core:** passkey script discovery

#### ⚠️ Breaking Changes

- ⚠️ **theme:** scope css classes with .ory-default-theme

### ❤️ Thank You

- Jonas Hungershausen
- Miłosz
