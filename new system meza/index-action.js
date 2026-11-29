let calcExpression = "";

window.onload = function() {
    if (typeof loadSystemDB === 'function') {
        loadSystemDB();
    }
    updateClock();
    setInterval(updateClock, 1000);
    loadDashboardStats();
};

function openCalculator() {
    document.getElementById('calcModal').style.display = 'flex';
}

function closeCalculator() {
    document.getElementById('calcModal').style.display = 'none';
}

function calcAppend(val) {
    if (calcExpression === "Error") calcExpression = "";
    calcExpression += val;
    document.getElementById('calcScreen').innerText = calcExpression || "0";
}

function calcClear() {
    calcExpression = "";
    document.getElementById('calcScreen').innerText = "0";
}

function calcBackspace() {
    if (calcExpression === "Error") {
        calcClear();
        return;
    }
    calcExpression = calcExpression.slice(0, -1);
    document.getElementById('calcScreen').innerText = calcExpression || "0";
}

function calcEqual() {
    if (!calcExpression) return;
    try {
        const sanitized = calcExpression.replace(/[^0-9+\-*/.]/g, '');
        const result = Function('"use strict";return (' + sanitized + ')')();
        calcExpression = Number.isInteger(result) ? result.toString() : parseFloat(result.toFixed(4)).toString();
        document.getElementById('calcScreen').innerText = calcExpression;
    } catch (e) {
        calcExpression = "Error";
        document.getElementById('calcScreen').innerText = "Error";
    }
}

document.addEventListener('keydown', function(e) {
    const modal = document.getElementById('calcModal');
    if (modal.style.display === 'flex') {
        if ((e.key >= '0' && e.key <= '9') || ['+', '-', '*', '/', '.'].includes(e.key)) {
            e.preventDefault();
            calcAppend(e.key);
        } else if (e.key === 'Enter' || e.key === '=') {
            e.preventDefault();
            calcEqual();
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            calcBackspace();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeCalculator();
        } else if (e.key.toLowerCase() === 'c') {
            e.preventDefault();
            calcClear();
        }
    }
});

function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    
    hours = hours % 12;
    hours = hours ? hours : 12; 
    const strHours = String(hours).padStart(2, '0');

    document.getElementById('liveClock').innerText = `${strHours}:${minutes}:${seconds} ${ampm}`;

    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('liveDate').innerHTML = `<i class="fas fa-calendar-alt" style="color: var(--warning);"></i> <span>${now.toLocaleDateString('ar-EG', options)}</span>`;
}

function loadDashboardStats() {
    if (!systemDB) return;

    let itemsCount = 0;
    if (systemDB.invoices) {
        systemDB.invoices.forEach(inv => {
            if (inv.items) itemsCount += inv.items.length;
        });
    }
    document.getElementById('statItemsCount').innerText = itemsCount.toLocaleString('en-US');

    const salesCount = systemDB.sales ? systemDB.sales.length : 0;
    document.getElementById('statSalesCount').innerText = salesCount.toLocaleString('en-US');

    let totalRev = 0;
    if (systemDB.sales) {
        systemDB.sales.forEach(s => {
            totalRev += (s.totalAmount || 0);
        });
    }
    document.getElementById('statTotalRevenue').innerText = Math.round(totalRev).toLocaleString('en-US') + " EGP";
}