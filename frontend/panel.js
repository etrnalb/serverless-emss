// frontend/panel.js

// Ensure Amplify Core and Auth are loaded from CDN (e.g., window.aws_amplify_core)
// and aws-exports.js is loaded before this script runs.
const { Amplify, Auth } = window.aws_amplify_core;

// --- Configure Amplify ---
// Relies on 'amplifyConfig' being globally available from aws-exports.js
if (window.amplifyConfig) {
    try {
        Amplify.configure(window.amplifyConfig);
        console.log("Amplify configured for panel.");
    } catch (configError) {
         console.error("Error configuring Amplify:", configError);
         alert("Error configuring frontend. Please check console and aws-exports.js.");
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
const eventForm = document.getElementById('event-form');
const responseDiv = document.getElementById('response');
const userIdentifierSpan = document.getElementById('user-identifier');
const signOutButton = document.getElementById('sign-out-button');

// --- API Endpoint Configuration ---
// IMPORTANT: Replace this with the actual API Gateway endpoint URL from 'sam deploy' output
const apiUrl = 'YOUR_API_ENDPOINT_URL_HERE'; // <<< PASTE YOUR API ENDPOINT HERE


// --- Helper Functions ---
function showError(message) {
    responseDiv.textContent = message;
    responseDiv.className = 'error'; // Use classList.add('error') / classList.remove('success') if preferred
}

function showSuccess(message) {
     responseDiv.textContent = message;
     responseDiv.className = 'success'; // Use classList.add('success') / classList.remove('error')
}

function clearResponse() {
    responseDiv.textContent = 'Enter event details and click Send.';
    responseDiv.className = ''; // Clear styles
}

// --- Check Authentication on Page Load ---
async function checkAuthentication() {
    console.log("Checking authentication status...");
    try {
        // Check if a user session exists
        const user = await Auth.currentAuthenticatedUser({
            bypassCache: false // Optional: Use true to always fetch fresh data from Cognito
        });
        console.log("User is authenticated:", user);

        // Display username or email (or other attribute)
        // Check attributes first, fallback to username
        const userDisplay = user.attributes?.email || user.username || 'Authenticated User';
        userIdentifierSpan.textContent = userDisplay;

        // User is logged in, page can remain loaded.
        clearResponse(); // Reset response div

    } catch (error) {
        // If Auth.currentAuthenticatedUser() fails, no valid session exists
        console.log("User is not authenticated:", error);
        // Redirect to the login page
        window.location.href = 'login.html';
    }
}

// --- Handle Event Form Submission ---
eventForm.addEventListener('submit', async (event) => {
    event.preventDefault(); // Stop browser's default form submission

    const eventId = document.getElementById('eventId').value.trim();
    const eventType = document.getElementById('eventType').value.trim();

    // Basic validation
    if (!eventId || !eventType) {
        showError('Error: Event ID and Event Type are required.');
        return;
    }
    if (!apiUrl || apiUrl === 'YOUR_API_ENDPOINT_URL_HERE') {
        showError('Error: API Endpoint URL is not configured in panel.js.');
        return;
    }


    responseDiv.textContent = 'Sending event...';
    responseDiv.className = ''; // Clear styles
    const submitButton = eventForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true; // Disable button during request

    const payload = {
        eventId: eventId,
        eventType: eventType,
        timestamp: new Date().toISOString(),
    };

    try {
        // --- Get JWT Token from Cognito Session ---
        console.log("Getting user session...");
        const session = await Auth.currentSession(); // Throws error if not authenticated
        const idToken = session.getIdToken().getJwtToken(); // Get the ID token JWT

        if (!idToken) {
             // Should not happen if currentSession() succeeded, but defensive check
             throw new Error("Could not get user session token. Please log in again.");
        }
        console.log("Obtained ID Token for API call.");

        // Prepare headers, including the Authorization header with the JWT
        const headers = {
            'Content-Type': 'application/json',
            // API Gateway Cognito Authorizer expects the token here
            'Authorization': idToken
        };

        // Make the API call to the backend
        console.log(`Sending POST request to: ${apiUrl}`);
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(payload),
        });
        console.log(`Received response status: ${response.status}`);

        // Process the response
        let resultText = await response.text();
        let resultJson = null;
        try {
            resultJson = JSON.parse(resultText);
        } catch(e) {
            console.warn("API response was not valid JSON:", resultText);
        }

        if (response.ok && resultJson) {
            // Handle successful API response (2xx status code)
            console.log("API call successful:", resultJson);
            showSuccess(`Success: ${JSON.stringify(resultJson, null, 2)}`);
            eventForm.reset(); // Clear form fields on success
        } else {
            // Handle error responses from the API (non-2xx status codes)
            console.error(`API Error Response (${response.status}):`, resultJson || resultText);
            let errorMessage = `Error ${response.status}`;
            // Try to get more specific message from API response body
            if (resultJson && resultJson.message) { errorMessage += `: ${resultJson.message}`; }
            else if (!resultJson && resultText) { errorMessage += `: ${resultText}`; }
            else { errorMessage += `: ${response.statusText}`; } // Fallback to status text

            // Provide hints based on common status codes
            if (response.status === 401 || response.status === 403) {
                errorMessage += ' (Authorization error - Session might be invalid. Try signing out and back in.)';
            } else if (response.status === 429) { errorMessage += ' (Rate limit exceeded)'; }
            else if (response.status >= 500) { errorMessage += ' (Server error - check backend logs)'; }

            showError(errorMessage);
        }

    } catch (error) {
        // Handle errors during session retrieval or the fetch call itself
        console.error('Error during API call or session handling:', error);
        // Check if error is due to no current user (session expired / logged out)
        if (error === 'No current user' || (error.message && error.message.includes("No current user"))) {
             showError('Error: Session expired or invalid. Please log in again.');
             // Redirect to login after a short delay
             setTimeout(() => { window.location.href = 'login.html'; }, 2500);
        } else {
            // General error (network issue, configuration error, etc.)
            showError(`Error: ${error.message}`);
        }
    } finally {
         // Re-enable the submit button regardless of success or failure
         if (submitButton) submitButton.disabled = false;
    }
});

// --- Handle Sign Out ---
signOutButton.addEventListener('click', async () => {
    console.log("Sign out button clicked.");
    signOutButton.disabled = true; // Disable button during sign out
    try {
        await Auth.signOut({ global: true }); // global sign out invalidates tokens everywhere
        console.log("User signed out successfully via Amplify.");
        // Redirect to login page after sign out is complete
        window.location.href = 'login.html';
    } catch (error) {
        console.error('Error signing out:', error);
        alert(`Error signing out: ${error.message}`); // Show error to user
        signOutButton.disabled = false; // Re-enable button if sign out fails
    }
});


// --- Initial Page Load ---
// Verify user is authenticated when the panel page loads
// If not, this function will redirect to login.html
checkAuthentication();
