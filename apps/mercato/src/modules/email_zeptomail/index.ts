import type { ModuleInfo } from '@open-mercato/shared/modules/registry'

export const metadata: ModuleInfo = {
  name: 'email_zeptomail',
  title: 'ZeptoMail (system email)',
  description:
    'Sends the app\'s system emails (customer sign-up verification, password reset, dealer invites) through Zoho ZeptoMail. Entirely environment driven: active only when SYSTEM_EMAIL_PROVIDER=zeptomail.',
  version: '0.1.0',
}
