const form = document.getElementById('event-form');
const output = document.getElementById('response');
const token = sessionStorage.getItem('idToken');

// Only reads the token for display and expiry. API Gateway does the real validation.
function claims(jwt) {
    try {
        return JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch {
        return null;
    }
}

function signOut() {
    sessionStorage.removeItem('idToken');
    window.location.href = 'login.html';
}

function expired() {
    const data = token && claims(token);
    return !data || data.exp * 1000 <= Date.now();
}

function show(message, type) {
    output.textContent = message;
    output.className = type;
}

if (expired()) {
    signOut();
} else {
    document.getElementById('user-identifier').textContent = claims(token).email || claims(token)['cognito:username'];
}

document.getElementById('sign-out-button').addEventListener('click', signOut);

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (expired()) return signOut();
    const button = form.querySelector('button');
    button.disabled = true;
    show('Sending event...', '');
    try {
        const response = await fetch(CONFIG.apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: token },
            body: JSON.stringify({
                eventId: form.eventId.value.trim(),
                eventType: form.eventType.value.trim(),
                timestamp: new Date().toISOString(),
            }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(`${response.status}: ${result.message}`);
        show(`Success: ${JSON.stringify(result, null, 2)}`, 'success');
        form.reset();
    } catch (error) {
        show(`Error: ${error.message}`, 'error');
    } finally {
        button.disabled = false;
    }
});
