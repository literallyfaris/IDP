// =========================================
// 1. FIREBASE REALTIME DATABASE CONNECTION
// =========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getDatabase, ref, onValue, set } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

// Replace these values with your Firebase Project Settings config
const firebaseConfig = {
    apiKey: "AIzaSyBTSUDCAwfP0PtZYYdSBepXhG23dwnFbpY",
    authDomain: "airsenseidp.firebaseapp.com",
    databaseURL: "https://airsenseidp-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "airsenseidp",
    storageBucket: "airsenseidp.firebasestorage.app",
    messagingSenderId: "212520442619",
    appId: "1:212520442619:web:488d966f8553b46d7d6e5e"
};

let db = null;
let fanRef = null;

try {
    if (firebaseConfig.apiKey !== "YOUR_API_KEY") {
        const app = initializeApp(firebaseConfig);
        db = getDatabase(app);

        // Listen for live sensor & wattage updates: /airsense/telemetry
        const telemetryRef = ref(db, 'airsense/telemetry');
        onValue(telemetryRef, (snapshot) => {
            if (document.getElementById('demo-toggle').checked) return;

            const data = snapshot.val();
            if (data) {
                const badge = document.getElementById('connection-status');
                badge.classList.add('active');
                document.getElementById('status-text').innerText = 'Firebase Live';
                document.getElementById('system-mode').innerText = 'Cloud Synced';

                updateDashboard(data.temp, data.hum, data.watts);
            }
        });

        // Two-way sync for Exhaust Fan Override: /airsense/controls/fan
        fanRef = ref(db, 'airsense/controls/fan');
        const fanToggleEl = document.getElementById('fan-toggle');

        onValue(fanRef, (snapshot) => {
            const remoteState = Boolean(snapshot.val());
            if (fanToggleEl.checked !== remoteState) {
                fanToggleEl.checked = remoteState;
                fanToggleEl.dispatchEvent(new Event('change'));
            }
        });
    }
} catch (err) {
    console.warn('Firebase initialization skipped or invalid config:', err);
}

// =========================================
// 2. SERVICE WORKER & LIVE CLOCK
// =========================================
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
}

function updateClock() {
    const now = new Date();
    document.getElementById('live-clock').innerText = now.toLocaleTimeString();
}
setInterval(updateClock, 1000);
updateClock();

// =========================================
// 3. BACKGROUND PARTICLE ENGINE
// =========================================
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

// =========================================
// 4. THEME & TAB NAVIGATION
// =========================================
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

// =========================================
// 5. THRESHOLD & kWh LIMIT SETTINGS
// =========================================
let tempThreshold = parseFloat(localStorage.getItem('tempThreshold')) || 30;
let kwhLimit = parseFloat(localStorage.getItem('kwhLimit')) || 200;
let isTempAlert = false;
let isKwhOverLimit = false;
let currentLiveWatts = 0;

document.getElementById('temp-threshold').value = tempThreshold;
document.getElementById('kwh-limit-input').value = kwhLimit;

function syncBackgroundAlertState() {
    if (isTempAlert || isKwhOverLimit) {
        document.body.classList.add('bg-alert-state');
    } else {
        document.body.classList.remove('bg-alert-state');
    }
}

document.getElementById('save-thresh-btn').addEventListener('click', () => {
    const newThresh = parseFloat(document.getElementById('temp-threshold').value);
    if (!isNaN(newThresh)) {
        tempThreshold = newThresh;
        localStorage.setItem('tempThreshold', tempThreshold);
        alert('Temperature alert threshold set to ' + tempThreshold + '°C');
    }
});

document.getElementById('save-kwh-limit-btn').addEventListener('click', () => {
    const newLimit = parseFloat(document.getElementById('kwh-limit-input').value);
    if (!isNaN(newLimit) && newLimit > 0) {
        kwhLimit = newLimit;
        localStorage.setItem('kwhLimit', kwhLimit);
        renderEnergyAndTNB(currentLiveWatts);
        alert('Electricity usage limit set to ' + kwhLimit + ' kWh');
    }
});

// =========================================
// 6. TNB DOMESTIC TARIFF A CALCULATOR
// =========================================
function calculateTNBCost(kwh) {
    if (kwh <= 0) {
        return { cost: 0, tierLabel: 'Tier 1 · 21.8 sen/kWh' };
    }

    let remaining = kwh;
    let totalRM = 0;
    let tierLabel = 'Tier 1 · 21.8 sen/kWh';

    // Block 1: First 200 kWh (1 - 200) @ RM 0.218
    const b1 = Math.min(remaining, 200);
    totalRM += b1 * 0.218;
    remaining -= b1;

    // Block 2: Next 100 kWh (201 - 300) @ RM 0.334
    if (remaining > 0) {
        tierLabel = 'Tier 2 · 33.4 sen/kWh';
        const b2 = Math.min(remaining, 100);
        totalRM += b2 * 0.334;
        remaining -= b2;
    }

    // Block 3: Next 300 kWh (301 - 600) @ RM 0.516
    if (remaining > 0) {
        tierLabel = 'Tier 3 · 51.6 sen/kWh';
        const b3 = Math.min(remaining, 300);
        totalRM += b3 * 0.516;
        remaining -= b3;
    }

    // Block 4: Next 300 kWh (601 - 900) @ RM 0.546
    if (remaining > 0) {
        tierLabel = 'Tier 4 · 54.6 sen/kWh';
        const b4 = Math.min(remaining, 300);
        totalRM += b4 * 0.546;
        remaining -= b4;
    }

    // Block 5: Above 900 kWh (901+) @ RM 0.571
    if (remaining > 0) {
        tierLabel = 'Tier 5 · 57.1 sen/kWh';
        totalRM += remaining * 0.571;
    }

    const finalBill = Math.max(3.00, totalRM);
    return { cost: finalBill, tierLabel };
}

let totalKwh = parseFloat(localStorage.getItem('totalKwh')) || 0;
let lastPowerTimestamp = null;

function renderEnergyAndTNB(currentWatts = 0) {
    const tnb = calculateTNBCost(totalKwh);
    document.getElementById('kwh-value').innerHTML = `${totalKwh.toFixed(3)} <small>kWh</small>`;
    document.getElementById('rm-value').innerText = `RM ${tnb.cost.toFixed(2)}`;
    document.getElementById('tnb-tier-badge').innerText = tnb.tierLabel;

    const projectedMonthlyKwh = (currentWatts / 1000) * 24 * 30;
    const projectedTnb = calculateTNBCost(projectedMonthlyKwh);
    document.getElementById('monthly-est-value').innerText = `RM ${projectedTnb.cost.toFixed(2)}`;

    const pct = (totalKwh / kwhLimit) * 100;
    const clampedPct = Math.min(100, pct);
    const barFill = document.getElementById('quota-bar-fill');
    const powerCard = document.getElementById('power-card');
    const energyRow = document.getElementById('energy-metric-row');
    const overlimitBanner = document.getElementById('kwh-overlimit-banner');
    const overlimitText = document.getElementById('kwh-overlimit-text');

    barFill.style.width = `${clampedPct}%`;
    document.getElementById('quota-label').innerText = `Usage Quota: ${pct.toFixed(1)}%`;
    document.getElementById('quota-limit-display').innerText = `Limit: ${kwhLimit} kWh`;

    if (totalKwh > kwhLimit) {
        isKwhOverLimit = true;
        const excess = (totalKwh - kwhLimit).toFixed(3);
        barFill.classList.add('overlimit');
        powerCard.classList.add('alert');
        energyRow.classList.add('overlimit-row');
        overlimitBanner.style.display = 'flex';
        overlimitText.innerText = `Used ${totalKwh.toFixed(3)} kWh (+${excess} kWh over your ${kwhLimit} kWh limit)`;
    } else {
        isKwhOverLimit = false;
        barFill.classList.remove('overlimit');
        powerCard.classList.remove('alert');
        energyRow.classList.remove('overlimit-row');
        overlimitBanner.style.display = 'none';
    }
    syncBackgroundAlertState();
}
renderEnergyAndTNB(0);

document.getElementById('apply-kwh-btn').addEventListener('click', () => {
    const val = parseFloat(document.getElementById('manual-kwh-input').value);
    if (!isNaN(val) && val >= 0) {
        totalKwh = val;
        localStorage.setItem('totalKwh', totalKwh);
        renderEnergyAndTNB(currentLiveWatts);
    }
});

document.getElementById('reset-kwh-btn').addEventListener('click', () => {
    totalKwh = 0;
    lastPowerTimestamp = null;
    localStorage.setItem('totalKwh', 0);
    document.getElementById('manual-kwh-input').value = '';
    renderEnergyAndTNB(currentLiveWatts);
});

// =========================================
// 7. RADIAL GAUGES & SPARKLINE CHARTS
// =========================================
const CIRCUMFERENCE = 2 * Math.PI * 50;
const tempHistory = [];
const humHistory = [];
const wattHistory = [];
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

// =========================================
// 8. MAIN DASHBOARD UPDATE FUNCTION
// =========================================
function updateDashboard(temp, hum, watts) {
    if (temp !== undefined && temp !== null) {
        const numTemp = Number(temp);
        document.getElementById('temp-value').innerHTML = `${numTemp.toFixed(1)}<span class="unit">°C</span>`;
        setGaugeProgress('temp-ring', numTemp, 0, 50);

        tempHistory.push(numTemp);
        if (tempHistory.length > MAX_POINTS) tempHistory.shift();
        drawSparkline('temp-sparkline', tempHistory, '#f97316', 'rgba(249, 115, 22, 0.12)');

        const tempCard = document.getElementById('temp-card');
        if (numTemp >= tempThreshold) {
            tempCard.classList.add('alert');
            isTempAlert = true;
        } else {
            tempCard.classList.remove('alert');
            isTempAlert = false;
        }
        syncBackgroundAlertState();
    }

    if (hum !== undefined && hum !== null) {
        const numHum = Number(hum);
        document.getElementById('hum-value').innerHTML = `${Math.round(numHum)}<span class="unit">%</span>`;
        setGaugeProgress('hum-ring', numHum, 0, 100);

        humHistory.push(numHum);
        if (humHistory.length > MAX_POINTS) humHistory.shift();
        drawSparkline('hum-sparkline', humHistory, '#38bdf8', 'rgba(56, 189, 248, 0.12)');
    }

    if (watts !== undefined && watts !== null) {
        const numWatts = Number(watts);
        currentLiveWatts = numWatts;
        document.getElementById('watt-value').innerHTML = `${Math.round(numWatts)}<span class="unit">W</span>`;
        setGaugeProgress('watt-ring', numWatts, 0, 1500);

        const now = Date.now();
        if (lastPowerTimestamp !== null) {
            const elapsedHours = (now - lastPowerTimestamp) / 3600000;
            totalKwh += (numWatts * elapsedHours) / 1000;
            localStorage.setItem('totalKwh', totalKwh);
        }
        lastPowerTimestamp = now;

        renderEnergyAndTNB(numWatts);

        wattHistory.push(numWatts);
        if (wattHistory.length > MAX_POINTS) wattHistory.shift();
        drawSparkline('watt-sparkline', wattHistory, '#facc15', 'rgba(250, 204, 21, 0.12)');
    }

    if (temp !== undefined && hum !== undefined) {
        const comfortText = document.getElementById('comfort-text');
        if (Number(temp) >= tempThreshold) {
            comfortText.innerText = 'High temperature detected — ventilation advised';
        } else if (Number(hum) > 75) {
            comfortText.innerText = 'High humidity levels detected';
        } else {
            comfortText.innerText = 'Optimal indoor air conditions';
        }
    }
}

// =========================================
// 9. FAN CONTROL, DEMO MODE & PWA INSTALL
// =========================================
let isFanOn = false;
document.getElementById('fan-toggle').addEventListener('change', (e) => {
    isFanOn = e.target.checked;
    const spinner = document.getElementById('fan-spinner');
    const statusText = document.getElementById('fan-status-text');

    if (isFanOn) {
        spinner.classList.add('spinning');
        statusText.innerText = 'Active — running at 100%';
        particleSpeedMultiplier = 3.8;
    } else {
        spinner.classList.remove('spinning');
        statusText.innerText = 'Manual fan standby';
        particleSpeedMultiplier = 1;
    }

    if (fanRef) {
        set(fanRef, isFanOn ? 1 : 0);
    }
});

let demoInterval = null;
let simTemp = 26.4;
let simHum = 58;
let simWatts = 145;

document.getElementById('demo-toggle').addEventListener('change', (e) => {
    const badge = document.getElementById('connection-status');
    const statusText = document.getElementById('status-text');
    const modeText = document.getElementById('system-mode');

    if (e.target.checked) {
        badge.classList.add('active');
        statusText.innerText = 'Live Demo';
        modeText.innerText = 'Simulated Stream';
        lastPowerTimestamp = Date.now();

        updateDashboard(simTemp, simHum, simWatts);
        demoInterval = setInterval(() => {
            simTemp += (Math.random() - 0.48) * 0.6;
            simHum += (Math.random() - 0.5) * 1.5;
            const baseLoad = isFanOn ? 185 : 120;
            simWatts = baseLoad + (Math.random() - 0.5) * 25;

            simTemp = Math.max(18, Math.min(38, simTemp));
            simHum = Math.max(30, Math.min(90, simHum));
            simWatts = Math.max(10, Math.min(1500, simWatts));

            updateDashboard(simTemp, simHum, simWatts);
        }, 1500);
    } else {
        clearInterval(demoInterval);
        lastPowerTimestamp = null;
        badge.classList.remove('active');
        statusText.innerText = 'Standby';
        modeText.innerText = 'Awaiting Telemetry';
    }
});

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