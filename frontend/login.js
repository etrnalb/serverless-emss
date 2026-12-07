const form = document.getElementById('login-form');
const errorBox = document.getElementById('error-message');

function showError(message) {
    errorBox.textContent = message;
    errorBox.style.display = 'block';
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.style.display = 'none';
    const button = form.querySelector('button');
    button.disabled = true;
    try {
        const response = await fetch(`https://cognito-idp.${CONFIG.region}.amazonaws.com/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-amz-json-1.1',
                'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth',
            },
            body: JSON.stringify({
                AuthFlow: 'USER_PASSWORD_AUTH',
                ClientId: CONFIG.clientId,
                AuthParameters: {
                    USERNAME: form.username.value.trim(),
                    PASSWORD: form.password.value,
                },
            }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Login failed');
        if (!result.AuthenticationResult) throw new Error(`Unsupported login step: ${result.ChallengeName}`);
        // Kept for this tab only
        sessionStorage.setItem('idToken', result.AuthenticationResult.IdToken);
        window.location.href = 'panel.html';
    } catch (error) {
        showError(error.message);
    } finally {
        button.disabled = false;
    }
});
