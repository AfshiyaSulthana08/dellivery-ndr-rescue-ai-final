
const API_URL = "https://dellivery-ndr-rescue-ai-production.up.railway.app";

const $ = id => document.getElementById(id);
let all = [];

const fmt = s =>
    String(s || '')
        .replaceAll('_', ' ')
        .toLowerCase()
        .replace(/\b\w/g, c => c.toUpperCase());

// Connect frontend to Railway backend
async function api(path, opts = {}) {
    const r = await fetch(API_URL + '/api' + path, opts);

    if (!r.ok) {
        const error = await r.text();
        throw new Error(error || `Request failed: ${r.status}`);
    }

    return r.json();
}

// Load dashboard metrics
async function loadMetrics() {
    try {
        const m = await api('/metrics');

        $('total').textContent = m.total.toLocaleString();
        $('rescued').textContent = m.rescued.toLocaleString();
        $('open').textContent = m.open.toLocaleString();
        $('handoff').textContent = m.handoff.toLocaleString();

        const max = Math.max(1, ...Object.values(m.reasons));

        $('reasons').innerHTML = Object.entries(m.reasons)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => `
                <div class="reasonrow">
                    <span>${fmt(k)}</span>
                    <div class="track">
                        <div class="fill" style="width:${v / max * 100}%"></div>
                    </div>
                    <b>${v}</b>
                </div>
            `).join('');
    } catch (error) {
        console.error('Metrics error:', error);
        alert('Unable to load dashboard metrics. Please check the backend connection.');
    }
}

// Load NDR cases
async function loadCases() {
    try {
        const q = encodeURIComponent($('search').value);
        const reason = encodeURIComponent($('reason').value);

        all = await api(`/ndr?q=${q}&reason=${reason}&limit=100`);

        $('rows').innerHTML = all.map(x => `
            <tr>
                <td>
                    <strong>${x.awb}</strong>
                    <small>${x.ndrId}</small>
                </td>
                <td>
                    <strong>${x.customer}</strong>
                    <small>${x.brand} · ${x.item}</small>
                </td>
                <td>${fmt(x.reason)}</td>
                <td>${x.city} · ${x.pincode}</td>
                <td>
                    <span class="pill ${x.status}">
                        ${fmt(x.status)}
                    </span>
                </td>
                <td>
                    <button class="actionbtn"
                        onclick="resolveCase('${x.ndrId}')">
                        Mark rescued
                    </button>
                </td>
            </tr>
        `).join('');

        $('count').textContent =
            `Showing ${all.length} records from the 2,000-event dataset (first 100 matching records).`;

    } catch (error) {
        console.error('Cases error:', error);
        $('rows').innerHTML =
            '<tr><td colspan="6">Unable to load cases. Please refresh.</td></tr>';
    }
}

// Mark a case as rescued
async function resolveCase(id) {
    if (!confirm(
        'Mark this case as rescued in the local demo? This does not update the real TMS.'
    )) return;

    try {
        await api(`/cases/${id}/resolve`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                status: 'RESCUED',
                action: 'Manual rescue marked in demo'
            })
        });

        await loadMetrics();
        await loadCases();

        alert('Case marked as rescued successfully!');

    } catch (error) {
        console.error('Resolve error:', error);
        alert('Unable to update this case. Please try again.');
    }
}

// AI assistant
async function send() {
    const msg = $('message').value.trim();

    if (!msg) return;

    const chat = $('chat');

    chat.innerHTML += '<div class="bubble user"></div>';
    chat.lastElementChild.textContent = msg;

    $('message').value = '';

    const sendButton = $('send');
    sendButton.disabled = true;

    try {
        const result = await api('/assistant', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: msg
            })
        });

        chat.innerHTML += '<div class="bubble bot"></div>';
        chat.lastElementChild.textContent = result.reply;

        chat.innerHTML += '<div class="muted"></div>';
        chat.lastElementChild.textContent =
            `Suggested action: ${result.action} · ${result.status} · DEMO ONLY`;

    } catch (error) {
        console.error('Assistant error:', error);

        chat.innerHTML += '<div class="bubble bot"></div>';
        chat.lastElementChild.textContent =
            'Sorry, the assistant could not connect. Please try again.';

    } finally {
        sendButton.disabled = false;
        chat.scrollTop = chat.scrollHeight;
    }
}

// Button and input events
$('refresh').onclick = loadCases;

$('reason').onchange = loadCases;

let debounce;

$('search').oninput = () => {
    clearTimeout(debounce);
    debounce = setTimeout(loadCases, 250);
};

$('send').onclick = send;

$('message').onkeydown = e => {
    if (e.key === 'Enter') send();
};

// Initial dashboard loading
loadMetrics();
loadCases();
