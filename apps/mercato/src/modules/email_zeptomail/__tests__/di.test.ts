import { afterEach, beforeEach, describe, expect, it } from '@jest/globals'
import {
  clearRegisteredEmailTransportForTests,
  getRegisteredEmailTransport,
  registerEmailTransport,
} from '@open-mercato/shared/lib/email/transport'
import { register } from '../di'

const builtIn = { id: 'communication_channels', send: async () => undefined, isConfigured: () => true }
const container = {} as never

describe('email_zeptomail DI registrar', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    clearRegisteredEmailTransportForTests()
    registerEmailTransport(builtIn) // what the communication_channels module registers first
  })
  afterEach(() => {
    process.env = { ...saved }
    clearRegisteredEmailTransportForTests()
  })

  it('replaces the default transport when SYSTEM_EMAIL_PROVIDER=zeptomail', () => {
    process.env.SYSTEM_EMAIL_PROVIDER = 'zeptomail'
    register(container)
    expect(getRegisteredEmailTransport()?.id).toBe('zeptomail')
  })

  it('does nothing for any other provider, so the built-in sender (Resend / SES) is untouched', () => {
    for (const provider of ['resend', 'ses', undefined]) {
      if (provider === undefined) delete process.env.SYSTEM_EMAIL_PROVIDER
      else process.env.SYSTEM_EMAIL_PROVIDER = provider
      clearRegisteredEmailTransportForTests()
      registerEmailTransport(builtIn)
      register(container)
      expect(getRegisteredEmailTransport()).toBe(builtIn)
    }
  })
})
