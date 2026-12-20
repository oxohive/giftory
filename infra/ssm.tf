locals {
  ssm_prefix = "/${var.app_name}/${var.environment}"
}

resource "aws_ssm_parameter" "database_url" {
  name  = "${local.ssm_prefix}/DATABASE_URL"
  type  = "SecureString"
  value = var.database_url
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "jwt_secret" {
  name  = "${local.ssm_prefix}/JWT_SECRET"
  type  = "SecureString"
  value = var.jwt_secret
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "auth_secret" {
  name  = "${local.ssm_prefix}/AUTH_SECRET"
  type  = "SecureString"
  value = var.auth_secret
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "tenant_encryption_key" {
  name  = "${local.ssm_prefix}/TENANT_DATA_ENCRYPTION_FALLBACK_KEY"
  type  = "SecureString"
  value = var.tenant_encryption_key
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "razorpay_key_id" {
  name  = "${local.ssm_prefix}/RAZORPAY_KEY_ID"
  type  = "SecureString"
  value = var.razorpay_key_id
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "razorpay_key_secret" {
  name  = "${local.ssm_prefix}/RAZORPAY_KEY_SECRET"
  type  = "SecureString"
  value = var.razorpay_key_secret
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "razorpay_webhook_secret" {
  name  = "${local.ssm_prefix}/RAZORPAY_WEBHOOK_SECRET"
  type  = "SecureString"
  value = var.razorpay_webhook_secret
  tags  = local.common_tags
}

# Created only when a key/token is supplied, so a deploy without email configured still works (AWS
# rejects an empty SecureString value).
resource "aws_ssm_parameter" "resend_api_key" {
  count = var.resend_api_key != "" ? 1 : 0

  name  = "${local.ssm_prefix}/RESEND_API_KEY"
  type  = "SecureString"
  value = var.resend_api_key
  tags  = local.common_tags
}

resource "aws_ssm_parameter" "zeptomail_send_mail_token" {
  count = var.zeptomail_send_mail_token != "" ? 1 : 0

  name  = "${local.ssm_prefix}/ZEPTOMAIL_SEND_MAIL_TOKEN"
  type  = "SecureString"
  value = var.zeptomail_send_mail_token
  tags  = local.common_tags
}

# Lets CodeBuild push the release tag and the package.json version bump
# (buildspec.yml `parameter-store`). The webhook PAT already has `repo` scope.
resource "aws_ssm_parameter" "github_release_token" {
  name  = "${local.ssm_prefix}/GITHUB_RELEASE_TOKEN"
  type  = "SecureString"
  value = var.github_pat
  tags  = local.common_tags
}
