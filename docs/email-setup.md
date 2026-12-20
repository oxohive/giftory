# Outbound email setup (sign-up verification, password reset, dealer invites)

The app sends system email through **Zoho ZeptoMail** (this repo's own module,
`apps/mercato/src/modules/email_zeptomail`). Resend and Amazon SES also work (built into the platform); pick one with
`SYSTEM_EMAIL_PROVIDER`.

Everything is **environment driven**. Nothing is hard-coded: with no token set the backend sends no mail (it logs a warning);
once the settings below are present it sends.

## Settings

| Setting | Where it comes from | Purpose |
|---|---|---|
| `SYSTEM_EMAIL_PROVIDER` | Terraform var `email_provider` (default `zeptomail`) | Which sender is used: `zeptomail`, `resend` or `ses` |
| `ZEPTOMAIL_SEND_MAIL_TOKEN` | Terraform var `zeptomail_send_mail_token` -> SSM SecureString `/giftory/dev/ZEPTOMAIL_SEND_MAIL_TOKEN` -> injected as a secret | ZeptoMail "Send Mail Token" |
| `ZEPTOMAIL_API_URL` | Terraform var `zeptomail_api_url` (default US) | The API URL for **your** ZeptoMail data centre |
| `EMAIL_FROM`, `NOTIFICATIONS_EMAIL_FROM` | Terraform var `email_from` | Sender, e.g. `Giftory <no-reply@mail.example.com>`; the domain must be verified in ZeptoMail |
| `APP_URL` | Computed: `https://<api_subdomain>.<domain_name>` | Backend public URL, used in security-sensitive email links (required in production) |
| `DEALER_PORTAL_BASE_URL` | Terraform var `dealer_portal_base_url` (default `https://giftory-blue.vercel.app`) | Links in dealer emails (the backend refuses to send them in production without it) |

Email is switched on only when `email_from` **and** the chosen provider's credential are set (`local.email_enabled` in
`infra/ecs.tf`). The ECS execution role already reads everything under `/giftory/dev/*`, so no IAM change is needed.

## Steps (ZeptoMail + Zoho Mail + Porkbun)

1. **ZeptoMail account.** Sign up at zoho.com/zeptomail and choose the data centre closest to your users (India `.in` for Indian
   customers). Create a **Mail Agent** for Giftory.
2. **Verify a sending domain.** Mail Agent -> Setup -> Sending domains -> add a domain. A sub-domain such as
   `mail.<your domain>` keeps it separate from your Zoho Mail setup at the root. ZeptoMail shows a **DKIM** record and a
   **CNAME** (bounce) record: add them in **Porkbun** DNS exactly as shown, then click Verify. Your Zoho *mailboxes* are not
   affected (this does not touch the root MX records).
3. **Token and URL.** In the Mail Agent open the API tab and copy the **Send Mail Token** (the value ZeptoMail shows,
   `Zoho-enczapikey ...`; either that whole string or just the part after it works) and the **API URL** for your data centre.
4. **DMARC (recommended).** TXT record `_dmarc` = `v=DMARC1; p=none; rua=mailto:<you>@<domain>`. If you already have one for Zoho
   Mail, keep it.
5. **Configure.** In your private, git-ignored `infra/terraform.tfvars`:
   ```hcl
   email_provider            = "zeptomail"
   email_from                = "Giftory <no-reply@mail.example.com>"
   zeptomail_send_mail_token = "..."
   zeptomail_api_url         = "https://cpaas.zoho.in/v1.1/email"   # India account: the dashboard's "API Setup -> Host" (cpaas.zoho.in) + /v1.1/email
   ```
   Never commit the token or paste it into chat.
6. **Apply.** `cd infra && tofu plan` (read it: it should create one SSM parameter and replace the ECS task definition with the
   new settings), then `tofu apply`. This rolls the backend service to a new task definition.
7. **Test.** Trigger one real email (a dealer invite, or a customer sign-up) to your own Gmail. Check it is not in spam, and in
   Gmail "Show original" shows `SPF: PASS` and `DKIM: PASS`. Check the link in it points where you expect.

### Local development

Copy the ZeptoMail block from `apps/mercato/.env.example` into `apps/mercato/.env` (token, API URL, `EMAIL_FROM`,
`SYSTEM_EMAIL_PROVIDER=zeptomail`). To capture mail locally without sending, leave `SYSTEM_EMAIL_PROVIDER` unset and use the
test email capture (`OM_TEST_MODE`).

## How it works

`@open-mercato/shared`'s `sendEmail()` hands every system email to one registered transport. The platform registers a default
one (`communication_channels`); `email_zeptomail` is listed after it in `src/modules.ts`, so when
`SYSTEM_EMAIL_PROVIDER=zeptomail` its DI registrar runs later and replaces it. With any other provider the module does nothing.
It renders the React email to HTML plus a text alternative and POSTs to the ZeptoMail API with a 15 s timeout. Errors carry only
the HTTP status and ZeptoMail's error code: never the token or the recipient. Attachments are not supported yet (no system
email sends one); such a send fails loudly instead of dropping the file.

## Which API URL?

Zoho documents one route, `POST /v1.1/email`, and the host depends on your account's region. In the dashboard open
**Agents -> your agent -> API Setup**: the **Host** shown there (for example `cpaas.zoho.in` for an India account) plus `/v1.1/email`
is the URL. The **Agent Alias** shown on that page is not sent in the request. The documented default is
`https://api.zeptomail.com/v1.1/email` (the module uses it when `ZEPTOMAIL_API_URL` is unset); regional hosts are not listed in Zoho's
public docs, so confirm yours with the dashboard's **Send test email** and the first real send. **Fallback:** the same page gives SMTP
credentials (`smtp.zeptomail.in`, ports 465 SSL / 587 TLS, username `emailapikey`, password = the API key); if the REST host
misbehaves we can switch this module to SMTP.

## Known gaps (not solved by email config alone)

- **Live test result (2026-12-20, India account).** A real email sent through this module to a Gmail address was **accepted by ZeptoMail**
  (`POST https://cpaas.zoho.in/v1.1/email`, sender `hello@noreply.mail.oxohive.com`). Findings: the India hosts `cpaas.zoho.in` and
  `api.zeptomail.in` accept an India account's key; the US hosts (`api.zeptomail.com`, `cpaas.zoho.com`) reject it with
  `Invalid API Token`, so an India account **must** set `zeptomail_api_url`. Zoho's error body is `{ "error": { "code": ... } }` (the
  module also reads the documented `{ "data": { "error_code": ... } }` shape). Inbox placement and SPF/DKIM pass were still to be
  confirmed by the recipient. Not yet exercised: the full path from a deployed backend (apply the Terraform first).
- **Customer verification / reset links open the web portal, not the mobile app.** They are built in `@open-mercato/core` from
  `PLATFORM_PORTAL_BASE_URL` or `APP_URL` (`/<orgSlug>/portal/verify?token=...`). The mobile app needs deep links
  (`giftory://...`); that is a separate backend override (same seam as the dealer invite-link task, Milestone 2 WS-E).
- **`ops@your-domain.com` in `.env.example`** is a placeholder (`ADMIN_EMAIL`). Set a real address if it is used as a fallback sender.
