// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

export type {
  LastUsedMethod,
  LastUsedMethodName,
  LastUsedMethodStorage,
} from "./types"
export {
  defaultLastUsedMethodStorage,
  readLastUsedMethod,
  recordLastUsedMethod,
  removeDefaultLastUsedMethodState,
} from "./store"
export {
  recordBeforeBrowserLocationChange,
  recordConfirmedMethod,
} from "./submit"
