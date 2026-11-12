---
"@ory/elements-react": minor
---

Backup recovery codes show how many are left, and users are reminded to generate new codes when they run low.

- **Used codes.** After the user reveals their recovery codes in the settings flow, each used code shows "Used" and a short date, such as "Used Aug 18", instead of the raw text that Ory Kratos Identities sends. The downloaded file contains only unused codes.
- **Remaining codes.** The recovery codes section in the settings flow shows how many codes are left, such as "9 of 12 codes left".
- **Reminder after a backup code login.** When a login with a backup recovery code leaves 3 or fewer codes, `OrySelfServiceFlowCard` shows a reminder before it follows the login's redirect, except for logins that continue an OAuth2 login challenge. **Generate new codes** opens the settings UI, and **Continue** follows the redirect. The reminder is the new `recovery_codes_reminder` form state (`FormStateRecoveryCodesReminder`), entered through the `action_show_recovery_codes_reminder` action. If you pass `<Login>` your own children that don't render `OrySelfServiceFlowCard`, no reminder appears, and the login redirects as before.
- **Custom recovery codes components.** `OrySettingsRecoveryCodesProps` has two new props: `recoveryCodes` lists each code, whether and when it was used, and the label to show for it, and `usage` holds how many codes are left. `codes` is deprecated in favor of the labels in `recoveryCodes`. It still has one entry per code, but entries can repeat, because codes used on the same day share a label. If your component uses `codes` entries as React keys, key them by index instead. If your component offers a download, build the file from the unused entries in `recoveryCodes`, not from `codes`, which now contains labels such as "Used Aug 18".
- **Button intent.** `OryNodeButtonProps` has a new optional `intent` prop, `"primary"` or `"secondary"`, that says which action a button is. The reminder's buttons set it. If you replace `Node.Button`, style the button by `intent` when it is set.
- **Recovery code helpers.** `parseRecoveryCodes` reads the codes from the `lookup_secret_codes` node, and `recoveryCodesUsage` returns how many codes are left. Use them to build your own recovery codes component.
- **Custom card headers and form state handling.** The reminder card takes its title and text from `Card.Header`. If you replace `Card.Header`, render a title and text for the `recovery_codes_reminder` form state, or the card shows only its two buttons. If your code switches over every value of `formState.current`, add a case for `recovery_codes_reminder`.

The reminder, and the count before the user reveals the codes, need an Ory Kratos Identities version that reports the count. With an older version, the section shows "Reveal recovery codes" as before until the user reveals the codes, and no reminder appears. See [Remaining codes](https://www.ory.com/docs/network/kratos/mfa/lookup-secrets#remaining-codes).
