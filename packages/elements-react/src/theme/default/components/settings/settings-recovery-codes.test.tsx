// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OrySettingsRecoveryCodesProps, UiNodeInput } from "@ory/elements-react"
import { fireEvent, render, screen } from "@testing-library/react"
import { IntlProvider } from "react-intl"
import { DefaultSettingsRecoveryCodes } from "./settings-recovery-codes"

jest.mock("../../assets/icons/download.svg", () => StubIcon())
jest.mock("../../assets/icons/eye.svg", () => StubIcon())
jest.mock("../../assets/icons/refresh.svg", () => StubIcon())

function StubIcon() {
  return function StubIcon() {
    return <svg />
  }
}

afterEach(() => {
  jest.restoreAllMocks()
})

const codesTestId = "ory/screen/settings/group/recovery_code/codes"
const downloadTestId = "ory/screen/settings/group/recovery_code/download"

function buttonNode(name: string): UiNodeInput {
  return {
    type: "input",
    group: "lookup_secret",
    attributes: {
      name,
      type: "submit",
      value: "true",
      disabled: false,
      node_type: "input",
    },
    messages: [],
    meta: {},
  } as unknown as UiNodeInput
}

type RecoveryCodeEntry = OrySettingsRecoveryCodesProps["recoveryCodes"][number]

function unused(code: string): RecoveryCodeEntry {
  return { used: false, code, label: code }
}

function used(): RecoveryCodeEntry {
  return {
    used: true,
    usedAt: new Date("2026-08-18T12:00:00Z"),
    label: "Used Aug 18",
  }
}

function renderRecoveryCodes(
  props: Partial<OrySettingsRecoveryCodesProps> = {},
) {
  return render(
    <IntlProvider locale="en">
      <DefaultSettingsRecoveryCodes
        codes={[]}
        recoveryCodes={[]}
        usage={undefined}
        regenerateButton={undefined}
        revealButton={undefined}
        onRegenerate={jest.fn()}
        onReveal={jest.fn()}
        isSubmitting={false}
        {...props}
      />
    </IntlProvider>,
  )
}

const mixedCodes = [
  unused("k3x9q2mf"),
  unused("p8w1z7ne"),
  used(),
  unused("a4r6t0vb"),
  unused("h2j5l8cd"),
  used(),
  unused("u7y3e1sx"),
  unused("m9n4b6gq"),
  unused("f1d8k2zt"),
  unused("w5c0v3rh"),
  used(),
  unused("e6o2i9ly"),
]

test("should render spent codes with their label and keep grid order", () => {
  renderRecoveryCodes({ recoveryCodes: mixedCodes })

  const entries = Array.from(screen.getByTestId(codesTestId).children)
  expect(entries).toHaveLength(12)
  entries.forEach((entry, index) => {
    const code = mixedCodes[index]
    if (code.used) {
      expect(entry).toHaveAttribute("data-used", "true")
      expect(entry).toHaveTextContent("Used Aug 18")
    } else {
      expect(entry).toHaveAttribute("data-used", "false")
      expect(entry).toHaveTextContent(code.code)
    }
  })
  expect(screen.getByTestId(codesTestId)).not.toHaveTextContent(
    "Secret was used at",
  )
})

test("should render every entry when two codes were spent on the same day", () => {
  const consoleError = jest.spyOn(console, "error").mockImplementation()

  renderRecoveryCodes({
    recoveryCodes: [
      used(),
      used(),
      ...Array.from({ length: 10 }, (_, i) => unused(`code${i}`)),
    ],
  })

  expect(screen.getByTestId(codesTestId).children).toHaveLength(12)
  expect(consoleError).not.toHaveBeenCalled()
})

test("should show the count line when usage is set", () => {
  const consoleError = jest.spyOn(console, "error").mockImplementation()

  const { container } = renderRecoveryCodes({
    usage: { remaining: 9, total: 12 },
    revealButton: buttonNode("lookup_secret_reveal"),
  })

  expect(container).toHaveTextContent("9 of 12 codes left")
  expect(screen.queryByText("Reveal recovery codes")).not.toBeInTheDocument()
  expect(consoleError).not.toHaveBeenCalled()
})

test('should fall back to "Reveal recovery codes" when usage is undefined and reveal is offered', () => {
  renderRecoveryCodes({ revealButton: buttonNode("lookup_secret_reveal") })

  expect(screen.getByText("Reveal recovery codes")).toBeInTheDocument()
  expect(screen.queryByText(/codes left/)).not.toBeInTheDocument()
})

test("should download only unspent codes", async () => {
  const createObjectURL = jest.fn((_: Blob) => "blob:recovery-codes")
  URL.createObjectURL = createObjectURL
  const click = jest
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation()

  renderRecoveryCodes({ recoveryCodes: mixedCodes })
  fireEvent.click(screen.getByTestId(downloadTestId))

  expect(click).toHaveBeenCalledTimes(1)
  expect(createObjectURL).toHaveBeenCalledTimes(1)
  const text = await readBlob(createObjectURL.mock.calls[0][0])
  expect(text).toBe(
    mixedCodes.flatMap((code) => (code.used ? [] : [code.code])).join("\n"),
  )
})

test("should hide the download button when no unspent codes remain", () => {
  renderRecoveryCodes({
    recoveryCodes: Array.from({ length: 12 }, used),
    regenerateButton: buttonNode("lookup_secret_regenerate"),
  })

  expect(screen.getByTestId(codesTestId).children).toHaveLength(12)
  expect(screen.queryByTestId(downloadTestId)).not.toBeInTheDocument()
})

test("should still show regenerate when all codes are spent", () => {
  const { container } = renderRecoveryCodes({
    recoveryCodes: Array.from({ length: 12 }, used),
    regenerateButton: buttonNode("lookup_secret_regenerate"),
  })

  expect(
    container.querySelector('button[name="lookup_secret_regenerate"]'),
  ).toBeInTheDocument()
})

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("expected the blob to be read as text"))
    reader.onerror = () => reject(reader.error ?? new Error("read failed"))
    reader.readAsText(blob)
  })
}
