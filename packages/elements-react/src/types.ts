// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  UiNode,
  UiNodeAnchorAttributes,
  UiNodeImageAttributes,
  UiNodeInputAttributes,
  UiNodeTextAttributes,
} from "@ory/client-fetch"
import {
  ComponentPropsWithoutRef,
  FormEventHandler,
  HTMLAttributes,
  MouseEventHandler,
  PropsWithChildren,
} from "react"
import {
  UiNodeImage,
  UiNodeInput,
  UiNodeInputAttributesOption,
  UiNodeInputAttributesWithOptions,
  UiNodeText,
} from "./util/utilFixSDKTypesHelper"

export type OryNodeButtonButtonProps = {
  type: "button" | "submit" | "reset"
  name: string
  value: string | number | readonly string[] | undefined
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onClick: (event: any) => void
  disabled?: boolean
}

export type OryNodeButtonProps = {
  /** @deprecated Use node.attributes instead. */
  attributes: UiNodeInputAttributes
  node: UiNodeInput
  /**
   * Indicates whether the form is currently being submitted via this button.
   */
  isSubmitting: boolean

  buttonProps: OryNodeButtonButtonProps

  /**
   * Whether the button is the primary or a secondary action. When undefined,
   * the theme decides from the node.
   */
  intent?: "primary" | "secondary"
}

/**
 * Props for the OryNodeSsoButton component.
 */
export type OryNodeSsoButtonProps = {
  node: UiNodeInput
  /** @deprecated Use node.attributes instead. */
  attributes: UiNodeInputAttributes
  provider: string
  isSubmitting: boolean
  buttonProps: OryNodeButtonButtonProps
  /**
   * Whether the user chose this provider last time on this device. Ory
   * Elements records the choice when the browser leaves for the provider, so
   * it doesn't tell whether that sign-in succeeded. Only `true` in login flows
   * when `show_last_used_method` is on in the project configuration. Custom
   * components may ignore it.
   */
  isLastUsed?: boolean
}

export type OryNodeAnchorProps = {
  attributes: UiNodeAnchorAttributes
  node: UiNode
} & Omit<ComponentPropsWithoutRef<"a">, "children">

export type OryNodeLabelProps = {
  /** @deprecated Use node.attributes instead. */
  attributes: UiNodeInputAttributes
  node: UiNodeInput
  fieldError?: object
} & PropsWithChildren

export type OryNodeTextProps = {
  node: UiNodeText
  /**
   * @deprecated Use node.attributes instead.
   */
  attributes: UiNodeTextAttributes
}

export type OryCardLogoProps = Record<string, never>

export type OryNodeCaptchaProps = {
  node: UiNode
}

/**
 * Props for the Form.Group component.
 */
export type OryFormGroupProps = PropsWithChildren

/**
 * Props for the AuthMethodListItem component. This component is used
 * to render a single auth method in the AuthMethodList component.
 */
export type OryCardAuthMethodListItemProps = {
  onClick: () => void
  group: string
  disabled?: boolean
}

export type OryNodeImageProps = {
  /** @deprecated Use node.attributes instead. */
  attributes: UiNodeImageAttributes
  node: UiNodeImage
}

/**
 * A generic type for the form values.
 */
export type FormValues = Record<string, string | boolean | number | undefined>

/**
 * Props for the Form.Root component.
 */
export type OryFormRootProps = ComponentPropsWithoutRef<"form"> & {
  onSubmit: FormEventHandler<HTMLFormElement>
}

export type OryNodeCheckboxInputProps = {
  name: string
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  onChange: (event: any) => void
  disabled?: boolean
  type: "checkbox"
  checked: boolean
  value: string | number | readonly string[] | undefined
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  ref: (instance: any) => void
}

export type OryNodeCheckboxProps = {
  /** @deprecated - use node.attributes */
  attributes: UiNodeInputAttributes
  node: UiNodeInput
  /** @deprecated - use inputProps.onClick */
  onClick: MouseEventHandler
  inputProps: OryNodeCheckboxInputProps
}

export type OryNodeInputInputProps = {
  id: string
  name: string
  value: string | number | readonly string[] | undefined
  onClick: MouseEventHandler
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  onChange: (event: any) => void

  onBlur: () => void
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  ref: (instance: any) => void
  disabled?: boolean
  type: string
  autoComplete?: string
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"]
  maxLength?: number
  placeholder: string
}

export type OryNodeInputProps = {
  /** @deprecated - use node.attributes */
  attributes: UiNodeInputAttributes
  node: UiNodeInput
  /** @deprecated - use inputProps.onClick */
  onClick?: MouseEventHandler
  inputProps: OryNodeInputInputProps
}

// `<select>` elements do not accept the same DOM attributes as `<input>`.
// Drop input-only props so custom Node.Select implementations can spread
// `inputProps` onto a native `<select>` without React warnings about
// unknown attributes.
export type OryNodeSelectInputProps = Omit<
  OryNodeInputInputProps,
  "onClick" | "maxLength" | "autoComplete" | "type"
>

export type OryNodeSelectProps = {
  /** @deprecated - use node.attributes */
  attributes: UiNodeInputAttributesWithOptions
  node: UiNodeInput
  inputProps: OryNodeSelectInputProps
  options: UiNodeInputAttributesOption[]
}

export type OryNodeConsentScopeCheckboxProps = {
  attributes: UiNodeInputAttributes
  node: UiNode
  onCheckedChange: (checked: boolean) => void
  inputProps: {
    name: string
    disabled?: boolean
    checked: boolean
    value: string
  }
}

export type OryNodeConsentResourceProps = {
  node: UiNodeText
  /**
   * The RFC 8707 resource indicator, usually an absolute URI.
   */
  resource: string
}

export type OryFormSectionContentProps = PropsWithChildren<{
  title?: string
  description?: string
}>

export type OryFormSectionFooterProps = PropsWithChildren<{
  text?: string
}>
