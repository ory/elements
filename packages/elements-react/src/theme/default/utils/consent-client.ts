// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { OAuth2Client } from "@ory/client-fetch"

/**
 * How the consent screen names its client. A client whose ID is an HTTPS URL,
 * such as one resolved from a client ID metadata document, may have described
 * itself; the host in its ID is the part the authorization server verified,
 * so it is shown as well.
 */
export function consentClient(client: OAuth2Client | undefined): {
  name: string
  host?: string
} {
  const id = client?.client_id ?? ""
  const host = httpsHost(id)
  return { name: client?.client_name || host || id, host }
}

function httpsHost(id: string): string | undefined {
  try {
    const url = new URL(id)
    return url.protocol === "https:" ? url.hostname : undefined
  } catch {
    return undefined
  }
}
