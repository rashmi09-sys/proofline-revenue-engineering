import type { InspectedChange } from "./types";

/**
 * Controlled demonstration repository. Synthetic: written for this demo, not taken
 * from any company. The first change mirrors the illustrative example Proofline
 * publishes on its own site (an ECS service raised to 12 tasks against a database
 * connection limit).
 */
export const FIXTURE_REPO = "revenue-os-demo/orders-platform";

export const FIXTURE_CHANGES: InspectedChange[] = [
  {
    ref: "#41",
    title: "Scale api to 12 tasks for the holiday peak",
    url: "",
    date: "2026-11-24T10:12:00Z",
    files: ["infra/api.tf"],
    patch: [
      "diff --git a/infra/api.tf b/infra/api.tf",
      '@@ -18,7 +18,7 @@ resource "aws_ecs_service" "api" {',
      "-  desired_count = 6",
      "+  desired_count = 12",
    ].join("\n"),
  },
  {
    ref: "#42",
    title: "Tighten the api task role",
    url: "",
    date: "2026-11-25T15:40:00Z",
    files: ["infra/iam.tf"],
    patch: [
      "diff --git a/infra/iam.tf b/infra/iam.tf",
      '@@ -9,8 +9,7 @@ data "aws_iam_policy_document" "api_task" {',
      '-    actions   = ["s3:GetObject", "s3:ListBucket"]',
      '+    actions   = ["s3:ListBucket"]',
      "     resources = [aws_s3_bucket.app_config.arn, \"${aws_s3_bucket.app_config.arn}/*\"]",
    ].join("\n"),
  },
  {
    ref: "#43",
    title: "Restrict database access to the private subnets",
    url: "",
    date: "2026-11-26T09:05:00Z",
    files: ["infra/network.tf", "infra/db.tf"],
    patch: [
      "diff --git a/infra/network.tf b/infra/network.tf",
      '@@ -31,7 +31,7 @@ resource "aws_security_group_rule" "db_ingress" {',
      '-  cidr_blocks = ["10.0.0.0/16"]',
      '+  cidr_blocks = ["10.0.2.0/24"]',
      "diff --git a/infra/db.tf b/infra/db.tf",
      '@@ -4,6 +4,6 @@ resource "aws_db_instance" "orders" {',
      '-  instance_class = "db.t4g.large"',
      '+  instance_class = "db.t4g.medium"',
    ].join("\n"),
  },
];
