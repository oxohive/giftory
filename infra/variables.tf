variable "region" {
  description = "AWS region"
  type        = string
  default     = "ap-south-1"
}

variable "aws_profile" {
  description = "AWS CLI profile to use"
  type        = string
  default     = "admin-sso"
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "dev"
}

variable "app_name" {
  description = "Application name (used as prefix for all resources)"
  type        = string
  default     = "giftory"
}

variable "mercato_image_tag" {
  # Only the Terraform-registered task definition revision uses this; the
  # service ignores task_definition. CI deploys by registering its own
  # revisions pinned to v<version> (infra/ci/deploy-ecs.sh), copying the
  # latest revision, so env/secret changes made here reach the next deploy.
  description = "Image tag for the Terraform-registered task definition revision (CI deploys v<version> revisions)"
  type        = string
  default     = "latest"
}

variable "idle_timeout_minutes" {
  description = "Minutes of zero traffic before scaling ECS to zero"
  type        = number
  default     = 30
}

# Secrets — set in terraform.tfvars (gitignored)
variable "database_url" {
  description = "Supabase DATABASE_URL connection string"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "JWT signing secret"
  type        = string
  sensitive   = true
}

variable "auth_secret" {
  description = "Auth session secret"
  type        = string
  sensitive   = true
}

variable "tenant_encryption_key" {
  description = "Tenant data encryption fallback key"
  type        = string
  sensitive   = true
}

variable "razorpay_key_id" {
  description = "Razorpay key ID (rzp_test_... or rzp_live_...)"
  type        = string
  sensitive   = true
}

variable "razorpay_key_secret" {
  description = "Razorpay key secret"
  type        = string
  sensitive   = true
}

variable "razorpay_webhook_secret" {
  description = "Razorpay webhook validation secret"
  type        = string
  sensitive   = true
}

variable "github_pat" {
  description = "GitHub Personal Access Token for CodeBuild webhook (needs repo + admin:repo_hook scopes)"
  type        = string
  sensitive   = true
}

variable "vercel_api_token" {
  description = "Vercel API token (Account Settings → Tokens)"
  type        = string
  sensitive   = true
}

variable "vercel_project_id" {
  description = "Vercel project ID for the storefront (Project Settings → General)"
  type        = string
}

variable "vercel_project_name" {
  description = "Vercel project name (used for the default .vercel.app URL)"
  type        = string
  default     = "giftory-storefront"
}

variable "vercel_team_id" {
  description = "Vercel team ID (leave empty for personal account)"
  type        = string
  default     = ""
}

variable "dealer_portal_project_name" {
  description = "Vercel project name for the dealer portal (used for the default .vercel.app URL)"
  type        = string
  default     = "giftory-dealer-portal"
}

variable "dealer_subdomain" {
  description = "Dealer portal subdomain served by Vercel (e.g. dealer.giftory.dev)"
  type        = string
  default     = "dealer.giftory.dev"
}

variable "github_repository" {
  description = "GitHub \"owner/repo\" this infra deploys from, for Vercel's git integration"
  type        = string
  default     = "oxohive/giftory"
}

variable "domain_name" {
  description = "Root domain managed in Porkbun (e.g. oxohive.com)"
  type        = string
  default     = "oxohive.com"
}

variable "subdomain" {
  description = "Storefront subdomain served by Vercel (e.g. giftory.dev)"
  type        = string
  default     = "giftory.dev"
}

variable "api_subdomain" {
  description = "Backend admin subdomain served by ALB (e.g. admin.giftory.dev)"
  type        = string
  default     = "admin.giftory.dev"
}

variable "porkbun_api_key" {
  description = "Porkbun API key (Account → API Access)"
  type        = string
  sensitive   = true
}

variable "porkbun_secret_key" {
  description = "Porkbun secret API key"
  type        = string
  sensitive   = true
}

# ─── Outbound email + links (all optional: unset = no email, nothing breaks) ──
# Used for customer sign-up verification, password reset / magic links, dealer invites and
# approval/assignment emails. See docs/email-setup.md for the full setup (domain, DNS, key).

variable "email_provider" {
  description = "Outbound email provider the backend uses (SYSTEM_EMAIL_PROVIDER): zeptomail, resend or ses"
  type        = string
  default     = "zeptomail"

  validation {
    condition     = contains(["zeptomail", "resend", "ses"], var.email_provider)
    error_message = "email_provider must be \"zeptomail\", \"resend\" or \"ses\"."
  }
}

variable "zeptomail_send_mail_token" {
  description = "ZeptoMail \"Send Mail Token\" (Mail Agent -> Setup -> API). Used when email_provider = zeptomail. Stored as an SSM SecureString."
  type        = string
  sensitive   = true
  default     = ""
}

variable "zeptomail_api_url" {
  description = "ZeptoMail email-sending API URL. Default is the one in ZeptoMail's documentation; override only if your ZeptoMail dashboard (Mail Agent -> SMTP/API) shows a different URL for your account's data centre."
  type        = string
  default     = "https://api.zeptomail.com/v1.1/email"
}

variable "resend_api_key" {
  description = "Resend API key (sending access only). Used when email_provider = resend. Stored as an SSM SecureString."
  type        = string
  sensitive   = true
  default     = ""
}

variable "email_from" {
  description = "From address shown on every email, e.g. \"Giftory <no-reply@mail.example.com>\". The domain must be verified with the provider. Required for email to be enabled."
  type        = string
  default     = ""
}

variable "dealer_portal_base_url" {
  description = "Public URL of the dealer portal, used for links in dealer emails (DEALER_PORTAL_BASE_URL). Required in production by the backend."
  type        = string
  default     = "https://giftory-blue.vercel.app"
}
