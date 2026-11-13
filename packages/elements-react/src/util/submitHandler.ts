// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  OnRedirectHandler,
  UpdateLoginFlowBody,
  UpdateRecoveryFlowBody,
  UpdateRegistrationFlowBody,
  UpdateSettingsFlowBody,
  UpdateVerificationFlowBody,
} from "@ory/client-fetch"
import { OryFlowContainer } from "./flowContainer"
import {
  OryErrorHandler,
  OrySuccessHandler,
  OryValidationErrorHandler,
} from "./events"
import { LastUsedMethod } from "./last-used-method"

/**
 * Props for the submit handler
 */
export type OnSubmitHandlerProps<
  T extends
    | UpdateLoginFlowBody
    | UpdateRegistrationFlowBody
    | UpdateVerificationFlowBody
    | UpdateRecoveryFlowBody
    | UpdateSettingsFlowBody,
> = {
  /**
   * This method is used to update the flow container when a validation error occurs, for example.
   */
  setFlowContainer: (flowContainer: OryFlowContainer) => void

  /**
   * The form values to submit.
   */
  body: T

  /**
   * This method is used to redirect the user to a different page.
   */
  onRedirect: OnRedirectHandler

  /**
   * Optional callback invoked after a successful submission, before the default
   * behavior (redirect, flow update). Awaited if it returns a Promise.
   */
  onSuccess?: OrySuccessHandler

  /**
   * Optional callback invoked when the server returns validation errors.
   * Awaited if it returns a Promise.
   */
  onValidationError?: OryValidationErrorHandler

  /**
   * Optional callback invoked on infrastructure or flow-level errors (expired
   * flow, CSRF, not found, replaced). Awaited if it returns a Promise.
   */
  onError?: OryErrorHandler

  /**
   * Optional callback that records the method the user signed in or signed up
   * with, for the "Last used" badge. Only login and registration submissions
   * call it: before the browser leaves for a single sign-on provider, and
   * after the server accepts a password, code, passkey or WebAuthn
   * submission. The submission waits for it at most 250 milliseconds and
   * ignores its errors.
   */
  onRecordLastUsedMethod?: (entry: LastUsedMethod) => Promise<void>
}
