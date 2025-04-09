# Serverless EMS Project (Well-Architected Edition)

A Serverless Event Management System built with AWS SAM, demonstrating alignment with the AWS Well-Architected Framework pillars for a Cloudathon.

## Features

* Receives events via an HTTPS API endpoint secured by a Lambda Authorizer.
* Uses AWS Lambda for processing and authorization logic.
* Leverages AWS Secrets Manager for application configuration and the authorization token.
* Static frontend hosted on S3, delivered globally via CloudFront with WAF protection.
* Infrastructure defined as code using AWS SAM (`template.yaml`).
* Incorporates features demonstrating all 6 AWS Well-Architected Pillars.

## Well-Architected Framework Alignment

This project explicitly demonstrates adherence to the 6 Pillars:

### 1. Operational Excellence

* **Infrastructure as Code:** All AWS resources are defined in `template.yaml` using AWS SAM, enabling repeatable deployments, version control, and drift detection.
* **Monitoring & Logging:**
    * Uses structured JSON logging in Lambda functions (`event_receiver`, `authorizer`) for easier querying in CloudWatch Logs Insights.
    * Includes a CloudWatch Dashboard (`OperationalDashboard`) defined in `template.yaml` visualizing key API, Lambda, and Log metrics.
    * Configures CloudWatch Alarms (`LambdaErrorAlarm`, `ApiGateway5xxAlarm`) for high error rates on critical components, with an optional SNS topic for notifications.
* **Deployment:** Deployed via `sam deploy`. (Future: Could integrate with CI/CD pipelines like GitHub Actions or AWS CodePipeline).

### 2. Security

* **Identity & Access Management (IAM):** Follows the principle of least privilege. Specific IAM roles with tailored policies are automatically created for the `EventReceiverFunction` and `AuthorizerFunction` by SAM. Permissions are scoped down (e.g., access only to specific Secrets Manager secrets, SQS DLQ).
* **Secrets Management:** Uses AWS Secrets Manager to securely store sensitive application configuration (`AppSecretName`) and the API authorization token (`AuthTokenSecretName`), avoiding hardcoding.
* **Infrastructure Protection:**
    * **Encryption in Transit:** End-to-end encryption using HTTPS for both the frontend (via CloudFront) and the backend API (via API Gateway).
    * **Network Protection:** Uses AWS WAF (`MyWafWebACL`) associated with CloudFront, including AWS Managed Rules (CommonRuleSet) and rate limiting to protect against common web exploits and DDoS attacks.
* **Application Security:**
    * API Gateway endpoint is protected using a Lambda Authorizer (`AuthorizerFunction`) which validates a bearer token provided in the `Authorization` header against a value stored securely in Secrets Manager.
* **Data Protection:** Uses default server-side encryption (SSE-S3) for the frontend assets stored in the S3 bucket. Secrets Manager also encrypts secrets at rest.

### 3. Reliability

* **Resilient Architecture:** Leverages highly available, managed AWS services (API Gateway, Lambda, S3, CloudFront, Secrets Manager, SQS) that are fault-tolerant and operate across multiple Availability Zones.
* **Failure Handling:**
    * Includes robust `try...except` blocks in Lambda functions.
    * Configures a Dead-Letter Queue (DLQ - `LambdaFailureDLQ`) using SQS for the `EventReceiverFunction` to capture and retain failed invocation events for later analysis or reprocessing.
* **Data Backup & Recovery:** Enabled S3 Bucket Versioning (`FrontendBucket`) for the static frontend assets, allowing recovery from accidental deletions or overwrites. Infrastructure can be easily recreated from the SAM template.

### 4. Performance Efficiency

* **Compute Optimization:** Uses AWS Lambda, which automatically scales compute based on demand. Lambda `MemorySize` is set (`256MB`) as a starting point, suitable for the workload involving SDK calls and JSON processing (value should be tuned based on CloudWatch metrics for optimal performance/cost).
* **Global Reach & Caching:** Uses Amazon CloudFront to cache static frontend assets (HTML, CSS, JS) at edge locations globally, reducing latency for end-users.
* **Efficient Code:** Lambda function code initializes AWS SDK clients outside the main handler function to enable connection reuse across invocations, improving performance and reducing latency.

### 5. Cost Optimization

* **Serverless Model:** Core components (Lambda, API Gateway) follow a pay-per-use model, eliminating costs associated with idle resources.
* **Right-Sizing:** Lambda memory is configured to balance performance and cost (mention tuning process).
* **Storage Optimization:** Uses cost-effective S3 Standard storage. Enabled S3 Lifecycle Policy to expire non-current versions (from versioning) after 90 days, managing storage costs.
* **Cost Monitoring:** Includes an AWS Budget (`MyCostBudget`) defined in `template.yaml` to monitor costs and send alerts (via email) if spending exceeds a defined threshold, preventing unexpected overruns.
* **Managed Services:** Leveraging managed services reduces operational overhead and associated costs.

### 6. Sustainability

* **Hardware & Energy Efficiency:** Using serverless and managed AWS services enables high utilization of underlying hardware in AWS data centers, minimizing energy waste compared to traditional, often underutilized, provisioned servers.
* **Reduced Impact:** Optimizations made for Performance Efficiency and Cost Optimization (right-sizing, caching, reducing compute time) directly contribute to lower energy consumption and environmental impact.
* **Shared Responsibility:** Relying on AWS's scale and commitment to renewable energy (region selection can further enhance this) helps minimize the carbon footprint of the workload.

## Architecture Diagram (Conceptual)
# serverless-emss
