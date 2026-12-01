// 1. Service Worker Registration
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
}

// 2. Tab Navigation Logic (Home vs Options)
const navButtons = document.querySelectorAll('.nav-btn');
const views = document.querySelectorAll('.view');

navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all buttons and views
        navButtons.forEach(b => b.classList.remove('active'));
        views.forEach(v => v.classList.remove('active-view'));

        // Activate clicked tab and target view
        btn.classList.add('active');
        const targetId = btn.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active-view');
    });
});

// 3. Load Saved Options from LocalStorage
let espIP = localStorage.getItem('espIP') || '192.168.1.100';
let tempThreshold = parseFloat(localStorage.getItem('tempThreshold')) || 30;

document.getElementById('esp-ip').value = espIP;
document.getElementById('temp-threshold').value = tempThreshold;

// Save IP Button
document.getElementById('save-ip-btn').addEventListener('click', () => {
    const newIP = document.getElementById('esp-ip').value.trim();
    if (newIP) {
        espIP = newIP;
        localStorage.setItem('espIP', espIP);
        if (websocket) websocket.close(); // Triggers reconnect with new IP
        alert('IP Saved! Attempting to connect to ' + espIP);
    }
});

// Save Threshold Button
document.getElementById('save-thresh-btn').addEventListener('click', () => {
    const newThresh = parseFloat(document.getElementById('temp-threshold').value);
    if (!isNaN(newThresh)) {
        tempThreshold = newThresh;
        localStorage.setItem('tempThreshold', tempThreshold);
        alert('Temperature alert threshold set to ' + tempThreshold + '°C');
    }
});

// 4. WebSocket Connection & Data Handling
let websocket;

function initWebSocket() {
    const gateway = `ws://${espIP}:81/`;
    websocket = new WebSocket(gateway);

    websocket.onopen = () => {
        const status = document.getElementById('connection-status');
        status.innerText = "Connected";
        status.className = "status-badge connected";
    };

    websocket.onclose = () => {
        const status = document.getElementById('connection-status');
        status.innerText = "Disconnected";
        status.className = "status-badge";
        setTimeout(initWebSocket, 2500);
    };

    websocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        if (data.temp !== undefined) {
            document.getElementById('temp-value').innerHTML = `${data.temp}<span class="unit">°C</span>`;
            
            // Highlight card red if temperature exceeds threshold
            const tempCard = document.getElementById('temp-card');
            if (data.temp >= tempThreshold) {
                tempCard.classList.add('alert');
            } else {
                tempCard.classList.remove('alert');
            }
        }
        
        if (data.hum !== undefined) {
            document.getElementById('hum-value').innerHTML = `${data.hum}<span class="unit">%</span>`;
        }
    };
}

// Send Fan Toggle Command to ESP32
document.getElementById('fan-toggle').addEventListener('change', (e) => {
    if (websocket && websocket.readyState === WebSocket.OPEN) {
        const cmd = JSON.stringify({ fan: e.target.checked ? 1 : 0 });
        websocket.send(cmd);
    }
});

// 5. Native "Add to Home Screen" Install Button Handler
let deferredPrompt;
const installBtn = document.getElementById('install-pwa-btn');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = 'block'; // Show button when browser allows install
});

installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            installBtn.style.display = 'none';
        }
        deferredPrompt = null;
    }
});

window.addEventListener('load', initWebSocket);