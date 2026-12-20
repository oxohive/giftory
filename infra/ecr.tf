resource "aws_ecr_repository" "mercato" {
  name = "${var.app_name}-mercato"
  # Images are tagged v<version> (see infra/ci/next-version.sh). Immutable so a
  # version always means the same image, and a reused version fails the push.
  image_tag_mutability = "IMMUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = local.common_tags
}

resource "aws_ecr_lifecycle_policy" "mercato" {
  repository = aws_ecr_repository.mercato.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      # Also the rollback window: infra/ci/deploy-ecs.sh can only redeploy a
      # version whose image is still here.
      description = "Keep last 10 images, expire older ones"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}
