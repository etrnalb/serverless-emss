// frontend/aws-exports.js

// IMPORTANT: Fill these values from your 'sam deploy' outputs or AWS Console
const amplifyConfig = {
    Auth: {
        region: 'YOUR_AWS_REGION', // e.g., 'us-east-1'
        userPoolId: 'YOUR_COGNITO_USER_POOL_ID', // Output from 'sam deploy'
        userPoolWebClientId: 'YOUR_COGNITO_APP_CLIENT_ID', // Output from 'sam deploy'

        // Optional: Configure OAuth if you enabled it and need federated sign-in etc.
        // oauth: {
        //     domain: 'your-cognito-domain.auth.us-east-1.amazoncognito.com', // Find in Cognito console
        //     scope: ['phone', 'email', 'openid', 'profile', 'aws.cognito.signin.user.admin'],
        //     redirectSignIn: 'YOUR_CLOUDFRONT_URL_OR_LOCALHOST', // e.g., https://d123.cloudfront.net/
        //     redirectSignOut: 'YOUR_CLOUDFRONT_URL_OR_LOCALHOST/login.html', // e.g., https://d123.cloudfront.net/login.html
        //     responseType: 'code' // or 'token'
        // }
    }
    // Add other Amplify categories here if needed (API, Storage, etc.)
};

// Make configuration available (if using modules, export it)
// For simple script includes, this makes it globally accessible (use with caution)
// window.amplifyConfig = amplifyConfig; // Simple approach for script tags

// If you evolve to use modules:
// export default amplifyConfig;
