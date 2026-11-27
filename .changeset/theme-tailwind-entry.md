---
"@ory/elements-react": patch
---

`@ory/elements-react/theme/tailwind` can be imported again. Earlier releases declared the entry point but left its files out of the package, so importing it failed with a "module not found" error. It exports the Tailwind theme values, such as `colors`, `backgroundColor`, and `borderRadius`, that reference the default theme's CSS variables.
