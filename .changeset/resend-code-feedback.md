---
"@ory/elements-react": minor
---

One-time code screens confirm that a code was resent.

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
