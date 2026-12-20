terraform {
  # 1.10+ for S3-native state locking (use_lockfile below).
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.0"
    }
    vercel = {
      source  = "vercel/vercel"
      version = "~> 2.0"
    }
    porkbun = {
      source  = "kyswtn/porkbun"
      version = "~> 0.1"
    }
  }

  # Shared remote state. The bucket is private, versioned and encrypted, and was
  # created by hand (Tofu can't create the bucket that holds its own state).
  # use_lockfile = S3-native lock: a second apply waits instead of corrupting
  # the state. Credentials come from AWS_PROFILE (e.g. AWS_PROFILE=admin-sso
  # tofu plan); a backend block can't read var.aws_profile.
  # State was rebuilt by import on 2026-12-20 and covers only part of infra/;
  # see docs/deployment.md before running an untargeted plan.
  backend "s3" {
    bucket       = "giftory-tfstate-767398004313"
    key          = "dev/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region  = var.region
  profile = var.aws_profile
}

provider "vercel" {
  api_token = var.vercel_api_token
}

provider "porkbun" {
  api_key        = var.porkbun_api_key
  secret_api_key = var.porkbun_secret_key
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = data.aws_region.current.name

  common_tags = {
    Project     = var.app_name
    Environment = var.environment
    ManagedBy   = "opentofu"
  }
}
