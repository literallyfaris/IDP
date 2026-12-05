// 1. Service Worker Registration
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
}

// 2. Live Clock in Header
function updateClock() {
    const now = new Date();
    document.getElementById('live-clock').innerText = now.toLocaleTimeString();
}
setInterval(updateClock, 1000);
updateClock();

// 3. Background Particle Engine
const bgCanvas = document.getElementById('bg-particles');
const bgCtx = bgCanvas.getContext('2d');
let particles = [];
let particleSpeedMultiplier = 1;

function resizeBgCanvas() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeBgCanvas);
resizeBgCanvas();

for (let i = 0; i < 38; i++) {
    particles.push({
        x: Math.random() * bgCanvas.width,
        y: Math.random() * bgCanvas.height,
        r: Math.random() * 1.8 + 0.6,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -Math.random() * 0.45 - 0.15,
        alpha: Math.random() * 0.45 + 0.15
    });
}

function animateBgParticles() {
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    const isAlert = document.body.classList.contains('bg-alert-state');
    const isCyber = document.body.classList.contains('theme-cyber');

    particles.forEach(p => {
        p.x += p.vx * particleSpeedMultiplier;
        p.y += p.vy * particleSpeedMultiplier;

        if (p.y < -10) {
            p.y = bgCanvas.height + 10;
            p.x = Math.random() * bgCanvas.width;
        }
        if (p.x < -10) p.x = bgCanvas.width + 10;
        if (p.x > bgCanvas.width + 10) p.x = -10;

        bgCtx.beginPath();
        bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (isAlert) {
            bgCtx.fillStyle = `rgba(239, 68, 68, ${p.alpha})`;
        } else if (isCyber) {
            bgCtx.fillStyle = `rgba(16, 185, 129, ${p.alpha})`;
        } else {
            bgCtx.fillStyle = `rgba(56, 189, 248, ${p.alpha})`;
        }
        bgCtx.fill();
    });

    requestAnimationFrame(animateBgParticles);
}
animateBgParticles();

// 4. Background Theme Switcher (Saved in LocalStorage)
const themeButtons = document.querySelectorAll('.theme-btn');
const savedTheme = localStorage.getItem('bgTheme') || 'theme-aurora';

function applyTheme(themeName) {
    document.body.classList.remove('theme-aurora', 'theme-cyber', 'theme-minimal');
    document.body.classList.add(themeName);
    themeButtons.forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-theme') === themeName);
    });
    localStorage.setItem('bgTheme', themeName);
}
applyTheme(savedTheme);

themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        applyTheme(btn.getAttribute('data-theme'));
    });
});

// 5. Tab Navigation Logic
const navButtons = document.querySelectorAll('.nav-btn');
const views = document.querySelectorAll('.view');

navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        navButtons.forEach(b => b.classList.remove('active'));
        views.forEach(v => v.classList.remove('active-view'));

        btn.classList.add('active');
        const targetId = btn.getAttribute('data-target');
        document.getElementById(targetId).classList.add('active-view');
    });
});

// 6. Threshold Settings
let tempThreshold = parseFloat(localStorage.getItem('tempThreshold')) || 30;
document.getElementById('temp-threshold').value = tempThreshold;

document.getElementById('save-thresh-btn').addEventListener('click', () => {
    const newThresh = parseFloat(document.getElementById('temp-threshold').value);
    if (!isNaN(newThresh)) {
        tempThreshold = newThresh;
        localStorage.setItem('tempThreshold', tempThreshold);
        alert('Temperature alert threshold set to ' + tempThreshold + '°C');
    }
});

// 7. Radial Gauge & Sparkline History State
const CIRCUMFERENCE = 2 * Math.PI * 50;
const tempHistory = [];
const humHistory = [];
const MAX_POINTS = 18;

function setGaugeProgress(ringId, value, min, max) {
    const ring = document.getElementById(ringId);
    const clamped = Math.max(min, Math.min(max, value));
    const percent = (clamped - min) / (max - min);
    const offset = CIRCUMFERENCE - (percent * CIRCUMFERENCE);
    ring.style.strokeDashoffset = offset;
}

function drawSparkline(canvasId, data, strokeColor, fillColor) {
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (data.length < 2) return;

    const min = Math.min(...data) - 1;
    const max = Math.max(...data) + 1;
    const stepX = w / (MAX_POINTS - 1);

    ctx.beginPath();
    data.forEach((val, idx) => {
        const x = idx * stepX;
        const y = h - ((val - min) / (max - min)) * (h - 6) - 3;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.lineTo((data.length - 1) * stepX, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
}

// 8. Main Dashboard Update Function
function updateDashboard(temp, hum) {
    if (temp !== undefined) {
        document.getElementById('temp-value').innerHTML = `${temp.toFixed(1)}<span class="unit">°C</span>`;
        setGaugeProgress('temp-ring', temp, 0, 50);

        tempHistory.push(temp);
        if (tempHistory.length > MAX_POINTS) tempHistory.shift();
        drawSparkline('temp-sparkline', tempHistory, '#f97316', 'rgba(249, 115, 22, 0.12)');

        const tempCard = document.getElementById('temp-card');
        if (temp >= tempThreshold) {
            tempCard.classList.add('alert');
            document.body.classList.add('bg-alert-state');
        } else {
            tempCard.classList.remove('alert');
            document.body.classList.remove('bg-alert-state');
        }
    }

    if (hum !== undefined) {
        document.getElementById('hum-value').innerHTML = `${Math.round(hum)}<span class="unit">%</span>`;
        setGaugeProgress('hum-ring', hum, 0, 100);

        humHistory.push(hum);
        if (humHistory.length > MAX_POINTS) humHistory.shift();
        drawSparkline('hum-sparkline', humHistory, '#38bdf8', 'rgba(56, 189, 248, 0.12)');
    }

    if (temp !== undefined && hum !== undefined) {
        const comfortText = document.getElementById('comfort-text');
        if (temp >= tempThreshold) {
            comfortText.innerText = 'High temperature detected — ventilation advised';
        } else if (hum > 75) {
            comfortText.innerText = 'High humidity levels detected';
        } else {
            comfortText.innerText = 'Optimal indoor air conditions';
        }
    }
}

// 9. Exhaust Fan Toggle Animation + Airflow Particle Boost
document.getElementById('fan-toggle').addEventListener('change', (e) => {
    const spinner = document.getElementById('fan-spinner');
    const statusText = document.getElementById('fan-status-text');
    if (e.target.checked) {
        spinner.classList.add('spinning');
        statusText.innerText = 'Active — running at 100%';
        particleSpeedMultiplier = 3.8; // Accelerates background airflow particles
    } else {
        spinner.classList.remove('spinning');
        statusText.innerText = 'Manual fan standby';
        particleSpeedMultiplier = 1;
    }
});

// 10. Live Demo Mode
let demoInterval = null;
let simTemp = 26.4;
let simHum = 58;

document.getElementById('demo-toggle').addEventListener('change', (e) => {
    const badge = document.getElementById('connection-status');
    const statusText = document.getElementById('status-text');
    const modeText = document.getElementById('system-mode');

    if (e.target.checked) {
        badge.classList.add('active');
        statusText.innerText = 'Live Demo';
        modeText.innerText = 'Simulated Stream';

        updateDashboard(simTemp, simHum);
        demoInterval = setInterval(() => {
            simTemp += (Math.random() - 0.48) * 0.6;
            simHum += (Math.random() - 0.5) * 1.5;
            simTemp = Math.max(18, Math.min(38, simTemp));
            simHum = Math.max(30, Math.min(90, simHum));
            updateDashboard(simTemp, simHum);
        }, 1500);
    } else {
        clearInterval(demoInterval);
        badge.classList.remove('active');
        statusText.innerText = 'Standby';
        modeText.innerText = 'Awaiting Telemetry';
    }
});

// 11. Native "Add to Home Screen" Install Button
let deferredPrompt;
const installBtn = document.getElementById('install-pwa-btn');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = 'block';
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