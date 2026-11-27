---
"@ory/elements-react": patch
---

Passkey sign-in no longer submits the login form twice. When a user started a passkey login before Ory's WebAuthn script had finished loading, passkey autocomplete still started afterwards and submitted the form a second time, which left the user on an error page or without a session. A passkey login now cancels any passkey autocomplete that was requested before it. If passkey autocomplete fails to start, Ory Elements logs an error to the browser console instead of throwing, and the passkey button keeps working.
