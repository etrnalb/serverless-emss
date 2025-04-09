// frontend/login.js

// Make sure Amplify Core and Auth are loaded from CDN (e.g., window.aws_amplify_core)
// and aws-exports.js is loaded before this script runs.
const { Amplify, Auth } = window.aws_amplify_core;

// --- Configure Amplify ---
// This relies on 'amplifyConfig' being globally available from aws-exports.js
if (window.amplifyConfig) {
    try {
        Amplify.configure(window.amplifyConfig);
        console.log("Amplify configured for login.");
    } catch (configError) {
         console.error("Error configuring Amplify:", configError);
         alert("Error configuring frontend. Please check console.");
         // Prevent further execution if config fails
         throw new Error("Amplify configuration failed.");
    }
} else {
    console.error("Amplify configuration (aws-exports.js) not found or loaded.");
    alert("Error: Frontend configuration file (aws-exports.js) is missing or failed to load.");
    // Prevent further execution
    throw new Error("Amplify configuration missing.");
}

// --- Get DOM Elements ---
const loginForm = document.getElementById('login-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const errorMessageDiv = document.getElementById('error-message');
const mfaSection = document.getElementById('mfa-section');
const mfaCodeInput = document.getElementById('mfaCode');
const confirmMfaButton = document.getElementById('confirm-mfa-button');
const loginButton = loginForm.querySelector('button[type="submit"]'); // Get login button

// --- State Variable for MFA ---
// Store the user object returned from signIn if MFA is required
let cognitoUserForMfa = null;

// --- Helper Functions ---
function showError(message) {
    errorMessageDiv.textContent = message;
    errorMessageDiv.style.display = 'block';
    // Re-enable login button if it was disabled
    if (loginButton) loginButton.disabled = false;
}

function clearError() {
     errorMessageDiv.textContent = '';
     errorMessageDiv.style.display = 'none';
}

function showMfaSection() {
     mfaSection.style.display = 'block';
     // Disable login button during MFA challenge
     if (loginButton) loginButton.disabled = true;
}

function hideMfaSection() {
     mfaSection.style.display = 'none';
     mfaCodeInput.value = ''; // Clear MFA code input
     // Re-enable login button if MFA is hidden/cancelled
     if (loginButton) loginButton.disabled = false;
}

function redirectToPanel() {
    // Redirect to the main application page after successful login
    console.log("Redirecting to panel...");
    window.location.href = 'panel.html'; // Or '/' if CloudFront DefaultRootObject is panel.html
}

// --- Handle Login Form Submission ---
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault(); // Prevent default HTML form submission
    clearError();
    hideMfaSection(); // Hide MFA section from previous attempts
    cognitoUserForMfa = null; // Reset MFA user state

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim(); // Basic validation

    if (!username || !password) {
        showError("Username and Password are required.");
        return;
    }

    // Disable login button during attempt
    if (loginButton) loginButton.disabled = true;

    try {
        console.log(`Attempting sign in for user: ${username}`);
        // Use Amplify Auth to sign in
        const user = await Auth.signIn(username, password);
        console.log("Sign in initiated:", user);

        // Check if MFA (specifically Software Token/TOTP) is required
        if (user.challengeName === 'SOFTWARE_TOKEN_MFA') {
            console.log("MFA (TOTP) is required.");
            // Store the user object - it's needed for confirming the MFA code
            cognitoUserForMfa = user;
            showMfaSection(); // Show the MFA code input section
            // Login button remains disabled via showMfaSection
        } else if (user.challengeName) {
            // Handle other challenges (like NEW_PASSWORD_REQUIRED, SMS_MFA, etc.) if needed
            console.error('Unhandled challenge during sign in:', user.challengeName);
            showError(`Login requires additional steps: ${user.challengeName}. This demo only handles TOTP MFA.`);
            // Re-enable login button if challenge is unhandled here
            if (loginButton) loginButton.disabled = false;
        } else {
            // Login successful, no further challenge needed
            console.log("Login successful (no MFA challenge).");
            redirectToPanel();
        }

    } catch (error) {
        console.error('Error signing in:', error);
        // Provide user-friendly error messages based on Cognito error codes
        if (error.code === 'UserNotFoundException' || error.code === 'NotAuthorizedException') {
            showError('Incorrect username or password.');
        } else if (error.code === 'UserNotConfirmedException') {
             showError('Account not confirmed. Please check your email for a verification link.');
             // You could add UI here to trigger resend confirmation code: Auth.resendSignUp(username)
        } else {
            showError(`Login failed: ${error.message}`);
        }
        // Ensure login button is re-enabled on error
        if (loginButton) loginButton.disabled = false;
    }
});

// --- Handle MFA Code Confirmation ---
confirmMfaButton.addEventListener('click', async () => {
    const mfaCode = mfaCodeInput.value.trim();
    clearError();

    if (!mfaCode) {
        showError("MFA Code is required.");
        return;
    }

    // Check if we have the user object from the initial sign-in attempt
    if (!cognitoUserForMfa) {
         showError("MFA Error: User session context lost. Please try logging in again.");
         hideMfaSection(); // Hide MFA section and re-enable login button
         return;
    }

    // Disable MFA button during attempt
    confirmMfaButton.disabled = true;

    try {
        console.log(`Confirming MFA sign in with code: ${mfaCode}`);
        // Send the MFA code to Cognito using the stored user object
        const loggedInUser = await Auth.confirmSignIn(
            cognitoUserForMfa,    // The user object from the initial Auth.signIn call
            mfaCode,             // The MFA code entered by the user
            'SOFTWARE_TOKEN_MFA' // The MFA challenge type being confirmed
        );

        console.log("MFA confirmed, login successful:", loggedInUser);
        cognitoUserForMfa = null; // Clear intermediate state
        redirectToPanel(); // Redirect to the main application panel

    } catch (error) {
        console.error('Error confirming MFA:', error);
         if (error.code === 'CodeMismatchException') {
            showError('Invalid MFA code. Please try again.');
        } else if (error.code === 'NotAuthorizedException') {
             // This might mean the session expired or code was wrong too many times
             showError('MFA confirmation failed (Not Authorized). Please try logging in again.');
             hideMfaSection(); // Hide MFA and re-enable login button
             cognitoUserForMfa = null; // Clear state
        } else {
            showError(`MFA confirmation failed: ${error.message}`);
        }
        // Re-enable MFA button on error
        confirmMfaButton.disabled = false;
    }
});


// --- Optional: Check if already logged in when the page loads ---
async function checkAuthStatusAndRedirect() {
    // This prevents logged-in users from seeing the login page again
    try {
        // Check if there's a currently authenticated user session
        await Auth.currentAuthenticatedUser({ bypassCache: false }); // bypassCache optional
        // If the above call succeeds, the user is logged in
        console.log("User is already logged in. Redirecting from login page to panel...");
        redirectToPanel();
    } catch (error) {
        // If it fails, the user is not logged in, so we stay on the login page
        console.log("User is not logged in. Staying on login page.");
        // No action needed, just let the login page render
    }
}

// --- Run Initial Check ---
// Check authentication status when the login page script loads
checkAuthStatusAndRedirect();
