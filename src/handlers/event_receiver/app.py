import json
import os
import boto3
import logging
from pythonjsonlogger.json import JsonFormatter

# --- Configure JSON logging ---
logger = logging.getLogger()
if logger.hasHandlers():
    logger.handlers.clear()
logHandler = logging.StreamHandler()
# Using a format compatible with CloudWatch Logs Insights standard fields
formatter = JsonFormatter(
    fmt='%(asctime)s %(levelname)s %(name)s %(message)s'
)
logHandler.setFormatter(formatter)
logger.addHandler(logHandler)
logger.setLevel(os.environ.get('LOG_LEVEL', 'INFO'))
# --- End JSON logging config ---

# Performance: Initialize SDK clients outside handler
secrets_manager_client = boto3.client('secretsmanager')
APP_SECRET_NAME = os.environ.get('APP_SECRET_NAME')
ALLOWED_ORIGIN = os.environ.get('ALLOWED_ORIGIN', '')
cached_app_secret = None

def get_app_secret(secret_name):
    """Fetches app config secret from Secrets Manager, using a simple cache."""
    global cached_app_secret
    if cached_app_secret:
        logger.debug("Returning cached app secret.")
        return cached_app_secret

    if not secret_name:
        logger.error("App secret name environment variable (APP_SECRET_NAME) not set.")
        raise ValueError("App secret name configuration is missing.")

    logger.info("Fetching app secret", extra={"secret_name": secret_name})
    try:
        response = secrets_manager_client.get_secret_value(SecretId=secret_name)
        if 'SecretString' in response:
            # Assuming the secret value is a JSON string
            cached_app_secret = json.loads(response['SecretString'])
            logger.info("App secret fetched and cached successfully.")
            return cached_app_secret
        else:
             # Handle unexpected format (e.g., binary secret)
             logger.error("App secret format unexpected (not SecretString).")
             raise ValueError("Could not parse app secret.")
    except Exception as e:
        logger.error("Failed to retrieve app secret", extra={"secret_name": secret_name, "error": str(e)}, exc_info=True)
        # Re-raise critical config failure - the function cannot proceed without config
        raise e

def respond(status, body):
    """API Gateway only answers the preflight, so every response needs the CORS header too."""
    return {
        'statusCode': status,
        'headers': {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': ALLOWED_ORIGIN},
        'body': json.dumps(body),
    }

def lambda_handler(event, context):
    """ Handles validated incoming API Gateway requests. """
    log_extras = {
        "aws_request_id": context.aws_request_id,
        "function_name": context.function_name,
        "remaining_time_in_millis": context.get_remaining_time_in_millis()
    }
    logger.info("EventReceiver invocation started", extra=log_extras)

    # Log only the user's ID, not the whole token claims (which include the email)
    claims = event.get('requestContext', {}).get('authorizer', {}).get('claims', {})
    logger.info("Authenticated request", extra={"user_sub": claims.get('sub')})

    try:
        # 1. Retrieve sensitive application configuration
        # The Cognito authorizer has already validated the token
        app_config = get_app_secret(APP_SECRET_NAME)
        if not app_config:
             # Defensive check, although get_app_secret should raise an error if fetching fails
             logger.critical("App config is missing after attempting fetch.")
             return respond(500, {'message': 'Internal Server Error - Failed to load configuration'})

        # Example: Log that config was loaded (don't log sensitive values)
        logger.info("Application configuration loaded", extra={"config_keys": list(app_config.keys())})

        # 2. Get the incoming data payload from the request body
        if 'body' in event and event['body']:
            try:
                payload = json.loads(event['body'])
                if not isinstance(payload, dict):
                    return respond(400, {'message': 'Request body must be a JSON object'})
                # Log keys and value types, not sensitive values themselves
                log_payload_info = {k: type(v).__name__ for k, v in payload.items()}
                logger.info("Received payload", extra={"payload_info": log_payload_info})
            except json.JSONDecodeError as e:
                 # Handle malformed JSON
                 logger.warning("Failed to parse request body as JSON.", extra={"error": str(e)})
                 return respond(400, {'message': 'Invalid JSON format in request body'})
        else:
            # Handle cases where no body is expected or provided
            payload = None
            logger.info("No payload received in request body.")

        # 3. Process the event payload (Your Core EMS Logic Goes Here)
        logger.info("Starting event processing...")
        # --- Replace below with your actual business logic ---
        if payload:
            processing_result = f"Successfully processed event ID: {payload.get('eventId', 'N/A')} of type: {payload.get('eventType', 'N/A')}"
            # Example: call another service, write to DynamoDB, etc.
        else:
            processing_result = "Processed request with no payload provided."
        # --- End of business logic ---
        logger.info("Finished event processing.", extra={"result_summary": processing_result[:100]}) # Log a summary

        # 4. Return a success response to API Gateway
        logger.info("EventReceiver invocation finished successfully.", extra=log_extras)
        return respond(200, {
            'message': 'Event received successfully!',
            'details': processing_result,
            'processed_by_request_id': context.aws_request_id
        })

    except Exception as e:
        # Reliability: Catch any unexpected errors during processing
        logger.error("Unhandled exception during event processing", extra={"error": str(e)}, exc_info=True)

        return respond(500, {'message': 'Internal Server Error', 'error_ref': context.aws_request_id})
