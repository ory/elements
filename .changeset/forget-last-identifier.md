---
"@ory/elements-react": minor
---

**Forget the remembered identifier.** Ory Elements remembers the identifier from the first login step to pre-fill the recovery form. It now removes it once the user signs in, and the new `forgetLastIdentifier()` export lets apps remove it themselves, for example on logout.
