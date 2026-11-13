// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { render, screen } from "@testing-library/react"
import {
  UiNodeImage,
  UiNodeInput,
  UiNodeText,
} from "../../../../util/utilFixSDKTypesHelper"
import { DefaultSettingsTotp } from "./settings-totp"

jest.mock("../../assets/icons/qrcode.svg", () => StubIcon())
jest.mock("../../assets/icons/trash.svg", () => StubIcon())
jest.mock("@ory/elements-react", () => ({
  Node: ({
    node,
  }: {
    node: { attributes: { id?: string; name?: string } }
  }) => <div data-testid={node.attributes.id ?? node.attributes.name} />,
  useComponents: jest.fn(),
}))

function StubIcon() {
  return function StubIcon() {
    return <svg />
  }
}

const totpImage = {
  type: "img",
  group: "totp",
  attributes: {
    id: "totp_qr",
    src: "data:image/png;base64,",
    width: 256,
    height: 256,
    node_type: "img",
  },
  messages: [],
  meta: {},
} as unknown as UiNodeImage

const totpSecret = {
  type: "text",
  group: "totp",
  attributes: { id: "totp_secret_key", node_type: "text" },
  messages: [],
  meta: {},
} as unknown as UiNodeText

const totpInput = {
  type: "input",
  group: "totp",
  attributes: { name: "totp_code", type: "text", node_type: "input" },
  messages: [],
  meta: {},
} as unknown as UiNodeInput

test("should show the whole QR code image on a white background", () => {
  const { container } = render(
    <DefaultSettingsTotp
      totpImage={totpImage}
      totpSecret={totpSecret}
      totpInput={totpInput}
      totpUnlink={undefined}
      onUnlink={jest.fn()}
      isSubmitting={false}
    />,
  )

  const qrCode = screen.getByTestId("totp_qr")
  expect(qrCode.parentElement).toHaveClass("bg-[white]")
  for (
    let element: Element | null = qrCode;
    element && element !== container;
    element = element.parentElement
  ) {
    for (const className of element.classList) {
      expect(className).not.toMatch(/^-m[trblxy]?-/)
      expect(className).not.toBe("mix-blend-multiply")
    }
  }
})
