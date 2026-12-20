import { NextResponse } from 'next/server'
import { resolveTranslations } from '@open-mercato/shared/lib/i18n/server'
import { bootstrap } from '@/bootstrap-api'
import { POST as loginPost } from '@open-mercato/core/modules/auth/api/login'
import { isKnownDefaultPassword } from '@/lib/defaultCredentials'
export { metadata, openApi } from '@open-mercato/core/modules/auth/api/login'

bootstrap()

async function readSubmittedPassword(req: Request): Promise<string> {
  const contentType = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  try {
    if (contentType === 'application/x-www-form-urlencoded') {
      return new URLSearchParams(await req.text()).get('password') ?? ''
    }
    const value = (await req.formData()).get('password')
    return typeof value === 'string' ? value : ''
  } catch {
    return ''
  }
}

// In production, refuse any staff sign-in that uses a published Open Mercato demo password,
// whether or not it would match. The response is identical to a wrong password, so it reveals
// nothing about the account. The upstream handler reads the original, unconsumed request.
export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production' && isKnownDefaultPassword(await readSubmittedPassword(req.clone()))) {
    const { translate } = await resolveTranslations()
    return NextResponse.json(
      { ok: false, error: translate('auth.login.errors.invalidCredentials', 'Invalid email or password') },
      { status: 401 },
    )
  }
  return loginPost(req)
}
