// Copyright © 2025 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import variables from "./generated/variables-processed.json"

const colors = {
  ...variables.colors.light,
  ...variables.colors.brand,
  ...variables.colors.primitives,
}

export default {
  colors,
  backgroundColor: colors,
  borderColor: colors,
  ringColor: colors,
  fill: colors,
  borderRadius: variables.borderRadius,
}
