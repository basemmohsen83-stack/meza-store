window.onload = function() {
    if (typeof loadSystemDB === 'function') loadSystemDB();
    initAccountsPage();
    renderInternalExpenses();
    renderWithdrawals();
    
    const now = new Date();
    const ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    document.getElementById('monthlyFilterInput').value = ym;
};

function switchAccountTab(tabId, btn) {
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    btn.classList.add('active');
    document.getElementById('accHeaderTitle').innerHTML = btn.innerHTML;

    if (tabId === 'internalExpensesTab') {
        renderInternalExpenses();
    } else if (tabId === 'withdrawalsTab') {
        renderWithdrawals();
    } else if (tabId === 'monthlyTab') {
        renderMonthlySummary();
    }
}

function initAccountsPage() {
    const select = document.getElementById('accountContainerSelect');
    select.innerHTML = '';
    if (systemDB && systemDB.invoices && systemDB.invoices.length > 0) {
        systemDB.invoices.forEach(inv => {
            let opt = document.createElement('option');
            opt.value = inv.id;
            opt.text = `حاوية / فاتورة رقم: ${inv.invNumber} (${inv.date})`;
            select.appendChild(opt);
        });
        loadContainerAccountData();
    } else {
        select.innerHTML = '<option>لا توجد حاويات مسجلة في المشتريات</option>';
    }
}

function loadContainerAccountData() {
    const invId = document.getElementById('accountContainerSelect').value;
    if (!systemDB || !systemDB.invoices) return;
    const inv = systemDB.invoices.find(i => i.id === invId);
    if (!inv) return;

    if (!inv.payments) {
        inv.payments = {
            depositUSD: 0, depositRate: inv.usdRate || 50, depositCommUSD: 0,
            docsUSD: 0, docsRate: inv.usdRate || 50, docsCommUSD: 0,
            deferredPaidUSD: 0, deferredRate: inv.usdRate || 50, deferredCommUSD: 0
        };
    }

    document.getElementById('depositUSD').value = inv.payments.depositUSD || '';
    document.getElementById('depositRate').value = inv.payments.depositRate || inv.usdRate || 50;
    document.getElementById('depositCommUSD').value = inv.payments.depositCommUSD || '';

    document.getElementById('docsUSD').value = inv.payments.docsUSD || '';
    document.getElementById('docsRate').value = inv.payments.docsRate || inv.usdRate || 50;
    document.getElementById('docsCommUSD').value = inv.payments.docsCommUSD || '';

    document.getElementById('deferredPaidUSD').value = inv.payments.deferredPaidUSD || '';
    document.getElementById('deferredRate').value = inv.payments.deferredRate || inv.usdRate || 50;
    document.getElementById('deferredCommUSD').value = inv.payments.deferredCommUSD || '';

    calculateContainerFinancials();
}

function calculateContainerFinancials() {
    const invId = document.getElementById('accountContainerSelect').value;
    const inv = systemDB.invoices.find(i => i.id === invId);
    if (!inv) return;

    let goodsUSD = 0;
    if (inv.items) {
        inv.items.forEach(item => { goodsUSD += ((item.priceUSD || 0) * (item.qty || 0)); });
    }
    const shippingUSD = inv.shippingUSD || 0;
    const totalInvUSD = goodsUSD + shippingUSD;

    const depUSD = parseFloat(document.getElementById('depositUSD').value) || 0;
    const depRate = parseFloat(document.getElementById('depositRate').value) || 50;
    const depCommUSD = parseFloat(document.getElementById('depositCommUSD').value) || 0;
    const depEGP = depUSD * depRate;
    document.getElementById('depositTotalEGP').value = depEGP.toFixed(2) + " EGP";

    const docsUSD = parseFloat(document.getElementById('docsUSD').value) || 0;
    const docsRate = parseFloat(document.getElementById('docsRate').value) || 50;
    const docsCommUSD = parseFloat(document.getElementById('docsCommUSD').value) || 0;
    const docsEGP = docsUSD * docsRate;
    document.getElementById('docsTotalEGP').value = docsEGP.toFixed(2) + " EGP";

    const defPaidUSD = parseFloat(document.getElementById('deferredPaidUSD').value) || 0;
    const defRate = parseFloat(document.getElementById('deferredRate').value) || 50;
    const defCommUSD = parseFloat(document.getElementById('deferredCommUSD').value) || 0;
    const defEGP = defPaidUSD * defRate;
    document.getElementById('deferredTotalEGP').value = defEGP.toFixed(2) + " EGP";

    const totalPaidToSupplierUSD = depUSD + docsUSD + defPaidUSD;
    const totalPaidToSupplierEGP = depEGP + docsEGP + defEGP;
    const remainingUSD = Math.max(0, totalInvUSD - totalPaidToSupplierUSD);

    const baseLocalExpEGP = (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
    const totalBankCommEGP = (depCommUSD * depRate) + (docsCommUSD * docsRate) + (defCommUSD * defRate);
    const totalAllExpensesEGP = baseLocalExpEGP + totalBankCommEGP;

    document.getElementById('accTotalInvUSD').innerText = totalInvUSD.toFixed(2) + " $";
    document.getElementById('accTotalLocalExpEGP').innerText = totalAllExpensesEGP.toFixed(2) + " EGP";
    document.getElementById('accCommissionsBreakdown').innerText = `شامل ${totalBankCommEGP.toFixed(2)} ج.م عمولات بنكية`;
    document.getElementById('accTotalPaidEGP').innerText = totalPaidToSupplierEGP.toFixed(2) + " EGP";
    document.getElementById('accTotalPaidUSDSub').innerText = `${totalPaidToSupplierUSD.toFixed(2)} $ مسدد من الفاتورة`;
    document.getElementById('accRemainingUSD').innerText = remainingUSD.toFixed(2) + " $";

    let weightedRate = totalPaidToSupplierUSD > 0 ? (totalPaidToSupplierEGP / totalPaidToSupplierUSD) : depRate;
    const trueCostEGP = totalPaidToSupplierEGP + totalAllExpensesEGP;

    document.getElementById('finalWeightedRate').innerText = weightedRate.toFixed(2) + " EGP";
    document.getElementById('finalTrueCostEGP').innerText = trueCostEGP.toFixed(2) + " EGP";
    document.getElementById('finalRemainingUSD').innerText = remainingUSD.toFixed(2) + " $";

    renderContainerStockTable(inv, weightedRate, totalAllExpensesEGP, totalInvUSD);
}

function saveContainerPayments() {
    const invId = document.getElementById('accountContainerSelect').value;
    const inv = systemDB.invoices.find(i => i.id === invId);
    if (!inv) return;

    inv.payments = {
        depositUSD: parseFloat(document.getElementById('depositUSD').value) || 0,
        depositRate: parseFloat(document.getElementById('depositRate').value) || 50,
        depositCommUSD: parseFloat(document.getElementById('depositCommUSD').value) || 0,
        docsUSD: parseFloat(document.getElementById('docsUSD').value) || 0,
        docsRate: parseFloat(document.getElementById('docsRate').value) || 50,
        docsCommUSD: parseFloat(document.getElementById('docsCommUSD').value) || 0,
        deferredPaidUSD: parseFloat(document.getElementById('deferredPaidUSD').value) || 0,
        deferredRate: parseFloat(document.getElementById('deferredRate').value) || 50,
        deferredCommUSD: parseFloat(document.getElementById('deferredCommUSD').value) || 0
    };

    if (typeof saveSystemDB === 'function') saveSystemDB();
    alert("✅ تم حفظ الدفعات والعمولات وتحديث حسابات الحاوية بنجاح!");
}

function isSameItem(itemA, itemB) {
    if (!itemA || !itemB) return false;
    const codeA = (itemA.code || '').trim().toLowerCase();
    const codeB = (itemB.code || '').trim().toLowerCase();
    const nameArA = (itemA.nameAr || itemA.name || '').trim().toLowerCase();
    const nameArB = (itemB.nameAr || itemB.name || '').trim().toLowerCase();
    const nameEnA = (itemA.nameEn || '').trim().toLowerCase();
    const nameEnB = (itemB.nameEn || '').trim().toLowerCase();

    const codeMatch = (codeA && codeB && codeA === codeB);
    const nameMatch = (nameArA && nameArB && nameArA === nameArB) || (nameEnA && nameEnB && nameEnA === nameEnB);

    if (codeA === 'general' || codeA === 'other' || codeA === 'default' || !codeA) {
        return nameMatch;
    }
    return codeMatch && nameMatch;
}

function renderContainerStockTable(inv, weightedRate, totalAllExpensesEGP, totalInvUSD) {
    const tbody = document.getElementById('containerStockReportBody');
    tbody.innerHTML = '';

    let sumQty = 0;
    let sumSold = 0;
    let sumRemaining = 0;
    let sumRemainingVal = 0;

    if (!inv.items || inv.items.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-secondary);">لا توجد أصناف مسجلة في هذه الحاوية.</td></tr>`;
        document.getElementById('footTotalQty').innerText = "0";
        document.getElementById('footTotalSold').innerText = "0";
        document.getElementById('footTotalRemaining').innerText = "0";
        document.getElementById('footTotalRemainingVal').innerText = "0 EGP";
        return;
    }

    inv.items.forEach(item => {
        const qty = parseFloat(item.qty) || 0;
        const baseEGP = (item.priceUSD || 0) * weightedRate;
        const rowGoodsVal = baseEGP * qty;
        let itemOverhead = (totalInvUSD > 0 && totalAllExpensesEGP > 0) ? ((rowGoodsVal / (totalInvUSD * weightedRate)) * totalAllExpensesEGP) / (qty || 1) : 0;
        const unitCostEGP = baseEGP + itemOverhead;

        let soldQty = 0;
        if (systemDB.sales) {
            systemDB.sales.forEach(s => {
                if (s.items) {
                    s.items.forEach(si => {
                        if (isSameItem(item, si)) {
                            soldQty += (parseFloat(si.qty) || 0);
                        }
                    });
                }
            });
        }
        const remainingQty = Math.max(0, qty - soldQty);
        const totalRemainingVal = remainingQty * unitCostEGP;

        sumQty += qty;
        sumSold += soldQty;
        sumRemaining += remainingQty;
        sumRemainingVal += totalRemainingVal;

        tbody.innerHTML += `
            <tr>
                <td style="direction: ltr; text-align: right; color: #38bdf8; font-weight: bold;">${item.code || '-'}</td>
                <td>${item.nameAr || item.name || '-'}</td>
                <td style="direction: ltr; text-align: right;">${qty}</td>
                <td style="direction: ltr; text-align: right; color: var(--warning);">${soldQty}</td>
                <td style="direction: ltr; text-align: right; color: var(--accent); font-weight: bold;">${remainingQty}</td>
                <td style="direction: ltr; text-align: right;">${Math.round(unitCostEGP).toLocaleString('en-US')} EGP</td>
                <td style="direction: ltr; text-align: right; color: #38bdf8; font-weight: bold;">${Math.round(totalRemainingVal).toLocaleString('en-US')} EGP</td>
            </tr>
        `;
    });

    document.getElementById('footTotalQty').innerText = sumQty;
    document.getElementById('footTotalSold').innerText = sumSold;
    document.getElementById('footTotalRemaining').innerText = sumRemaining;
    document.getElementById('footTotalRemainingVal').innerText = Math.round(sumRemainingVal).toLocaleString('en-US') + " EGP";
}