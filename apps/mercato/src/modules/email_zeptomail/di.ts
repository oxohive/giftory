import type { AppContainer } from '@open-mercato/shared/lib/di/container'
import { registerEmailTransport } from '@open-mercato/shared/lib/email/transport'
import { isZeptoMailSelected } from './lib/config'
import { createZeptoMailTransport } from './lib/transport'

/**
 * Registers the ZeptoMail transport as the system email sender, but only when the operator asked
 * for it (SYSTEM_EMAIL_PROVIDER=zeptomail). This module is listed after `communication_channels`
 * in `src/modules.ts`, so its DI registrar runs later and replaces that module's default
 * transport. With any other SYSTEM_EMAIL_PROVIDER this module does nothing.
 */
export function register(_container: AppContainer) {
  if (!isZeptoMailSelected()) return
  registerEmailTransport(createZeptoMailTransport())
}
