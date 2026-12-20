resource "aws_ecs_cluster" "main" {
  name = "${var.app_name}-${var.environment}"

  setting {
    name  = "containerInsights"
    value = "disabled"
  }

  tags = local.common_tags
}

resource "aws_ecs_cluster_capacity_providers" "main" {
  cluster_name       = aws_ecs_cluster.main.name
  capacity_providers = ["FARGATE_SPOT", "FARGATE"]

  default_capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 1
    base              = 0
  }
}

resource "aws_cloudwatch_log_group" "mercato" {
  name              = "/ecs/${var.app_name}-mercato"
  retention_in_days = 7
  tags              = local.common_tags
}

locals {
  # Email is switched on only when a from-address AND the chosen provider's credential are supplied.
  # Without them the backend simply sends no mail (and logs a warning) instead of failing.
  # `nonsensitive` on the "is it set?" booleans only (never on the secrets themselves): without it
  # Terraform would mark the whole task definition sensitive and hide its diff from `tofu plan`.
  email_credential_present = (
    (var.email_provider == "zeptomail" && nonsensitive(var.zeptomail_send_mail_token != "")) ||
    (var.email_provider == "resend" && nonsensitive(var.resend_api_key != "")) ||
    var.email_provider == "ses" # SES authenticates with the task's IAM role, not a key
  )
  email_enabled = var.email_from != "" && local.email_credential_present

  email_secrets = local.email_enabled ? concat(
    var.email_provider == "zeptomail" ? [
      { name = "ZEPTOMAIL_SEND_MAIL_TOKEN", valueFrom = aws_ssm_parameter.zeptomail_send_mail_token[0].arn },
    ] : [],
    var.email_provider == "resend" ? [
      { name = "RESEND_API_KEY", valueFrom = aws_ssm_parameter.resend_api_key[0].arn },
    ] : [],
  ) : []

  email_environment = local.email_enabled ? concat(
    [
      { name = "SYSTEM_EMAIL_PROVIDER", value = var.email_provider },
      { name = "EMAIL_FROM", value = var.email_from },
      { name = "NOTIFICATIONS_EMAIL_FROM", value = var.email_from },
    ],
    var.email_provider == "zeptomail" ? [
      { name = "ZEPTOMAIL_API_URL", value = var.zeptomail_api_url },
    ] : [],
  ) : []

  # Public URLs the backend puts in emails. The backend requires both in production.
  public_url_environment = [
    { name = "APP_URL", value = "https://${var.api_subdomain}.${var.domain_name}" },
    { name = "DEALER_PORTAL_BASE_URL", value = var.dealer_portal_base_url },
  ]
}

resource "aws_ecs_task_definition" "mercato" {
  family                   = "${var.app_name}-mercato"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 2048
  execution_role_arn       = aws_iam_role.ecs_task_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name      = "mercato"
    image     = "${aws_ecr_repository.mercato.repository_url}:${var.mercato_image_tag}"
    essential = true

    portMappings = [{
      containerPort = 3000
      protocol      = "tcp"
    }]

    secrets = concat([
      { name = "DATABASE_URL", valueFrom = aws_ssm_parameter.database_url.arn },
      { name = "JWT_SECRET", valueFrom = aws_ssm_parameter.jwt_secret.arn },
      { name = "AUTH_SECRET", valueFrom = aws_ssm_parameter.auth_secret.arn },
      { name = "TENANT_DATA_ENCRYPTION_FALLBACK_KEY", valueFrom = aws_ssm_parameter.tenant_encryption_key.arn },
      { name = "RAZORPAY_KEY_ID", valueFrom = aws_ssm_parameter.razorpay_key_id.arn },
      { name = "RAZORPAY_KEY_SECRET", valueFrom = aws_ssm_parameter.razorpay_key_secret.arn },
      { name = "RAZORPAY_WEBHOOK_SECRET", valueFrom = aws_ssm_parameter.razorpay_webhook_secret.arn },
      { name = "OM_INTEGRATION_STORAGE_S3_ACCESS_KEY_ID", valueFrom = aws_ssm_parameter.storage_s3_access_key_id.arn },
      { name = "OM_INTEGRATION_STORAGE_S3_SECRET_ACCESS_KEY", valueFrom = aws_ssm_parameter.storage_s3_secret_access_key.arn },
    ], local.email_secrets)

    environment = concat([
      { name = "NODE_ENV", value = "production" },
      { name = "PORT", value = "3000" },
      # Cap V8 old-generation heap per process. Forces GC before memory fills the
      # container. Two Node processes share the 2048 MB container; 800 MB each
      # leaves ~450 MB for OS, new-gen heap, native addons, and headroom.
      { name = "NODE_OPTIONS", value = "--max-old-space-size=800" },
      { name = "OM_ENABLE_STORAGE_S3", value = "true" },
      { name = "OM_INTEGRATION_STORAGE_S3_BUCKET", value = local.storage_bucket_name },
      { name = "OM_INTEGRATION_STORAGE_S3_REGION", value = var.region },
    ], local.public_url_environment, local.email_environment)

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.mercato.name
        "awslogs-region"        = local.region
        "awslogs-stream-prefix" = "ecs"
      }
    }

    healthCheck = {
      command     = ["CMD-SHELL", "node -e \"require('http').get('http://localhost:3000/api/healthz',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))\""]
      interval    = 30
      timeout     = 10
      retries     = 3
      startPeriod = 60
    }
  }])

  tags = local.common_tags
}

resource "aws_ecs_service" "mercato" {
  name            = "mercato-${var.environment}"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.mercato.arn
  desired_count   = 1

  capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 1
    base              = 0
  }

  network_configuration {
    subnets          = data.aws_subnets.default.ids
    security_groups  = [aws_security_group.mercato.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.mercato.arn
    container_name   = "mercato"
    container_port   = 3000
  }

  deployment_minimum_healthy_percent = 0
  deployment_maximum_percent         = 200

  lifecycle {
    # CodeBuild manages desired_count and task_definition after initial deploy
    ignore_changes = [desired_count, task_definition]
  }

  depends_on = [aws_lb_listener.http]

  tags = local.common_tags
}
