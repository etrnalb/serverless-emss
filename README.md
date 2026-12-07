# Secure Serverless Event API

An AWS SAM template for a small, authenticated event API with a web frontend. The event processing itself is a placeholder: the handler validates the request and echoes the event ID and type.

## Architecture

```
Browser -> CloudFront (+ WAF) -> private S3 bucket     static login and event pages
Browser -> Cognito                                     login, returns a token
Browser -> API Gateway (Cognito authorizer) -> Lambda -> Secrets Manager
CloudWatch alarms -> SNS email, plus a dashboard and a monthly budget alert
```

## Security choices

* No public sign-up. An administrator creates users.
* The API rejects requests without a valid Cognito token.
* CORS allows only the CloudFront domain.
* The S3 bucket is private and readable only by CloudFront.
* The Lambda role can read one secret and write its logs.

## Known limits

* WAF covers the frontend only, not the API.
* MFA is not enabled.
* Login sends the password to Cognito over TLS (`USER_PASSWORD_AUTH`), not SRP.
* There is no token refresh. Sign in again when the session expires.

## Deploy

Needs the AWS CLI, the SAM CLI and Python 3.14. Use `us-east-1`.

```bash
aws secretsmanager create-secret --name dev/serverless-ems/config \
  --secret-string '{"example":"value"}' --region us-east-1

sam build
sam deploy --guided --region us-east-1 --capabilities CAPABILITY_IAM
```

Put the `UserPoolClientId` and `ApiEndpoint` outputs in `frontend/config.js`, then upload the frontend:

```bash
aws s3 sync frontend/ s3://YOUR_BUCKET_NAME/
```

Create a user:

```bash
aws cognito-idp admin-create-user --user-pool-id POOL_ID --username alice --message-action SUPPRESS
aws cognito-idp admin-set-user-password --user-pool-id POOL_ID --username alice --password 'CHOOSE_ONE' --permanent
```

Open the `FrontendUrl` output. Confirm the SNS email to receive alarms.

Remove everything with `sam delete` after emptying the bucket, including old object versions.
