// المصروفات الداخلية
function addInternalExpense() {
    const amount = parseFloat(document.getElementById('expAmountInput').value) || 0;
    const statement = document.getElementById('expStatementInput').value.trim() || '-';

    if (amount <= 0) { alert("يرجى إدخال مبلغ صحيح!"); return; }

    if (!systemDB.internalExpenses) systemDB.internalExpenses = [];
    systemDB.internalExpenses.push({
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('en-GB'),
        statement: statement,
        amount: amount
    });

    if (typeof saveSystemDB === 'function') saveSystemDB();
    
    document.getElementById('expAmountInput').value = '';
    document.getElementById('expStatementInput').value = '';
    
    renderInternalExpenses();
    alert("✅ تم تسجيل المصروف الداخلي بنجاح!");
}

function deleteInternalExpense(id) {
    if (!confirm("هل أنت متأكد من حذف هذا المصروف؟")) return;
    if (systemDB.internalExpenses) {
        systemDB.internalExpenses = systemDB.internalExpenses.filter(e => e.id !== id);
        if (typeof saveSystemDB === 'function') saveSystemDB();
        renderInternalExpenses();
    }
}

function renderInternalExpenses() {
    const tbody = document.getElementById('internalExpensesTableBody');
    tbody.innerHTML = '';

    if (!systemDB.internalExpenses) systemDB.internalExpenses = [];
    let list = systemDB.internalExpenses;
    let total = 0;

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 30px;">لا توجد مصروفات داخلية مسجلة حتى الآن.</td></tr>`;
    } else {
        [...list].reverse().forEach(e => {
            total += e.amount;
            tbody.innerHTML += `
                <tr>
                    <td style="color: var(--text-secondary);">${e.date}</td>
                    <td><b>${e.statement}</b></td>
                    <td style="direction: ltr; text-align: right; font-weight: bold; color: var(--warning);">
                        ${Math.round(e.amount).toLocaleString('en-US')} EGP
                    </td>
                    <td style="text-align: center;">
                        <button class="btn btn-danger" style="padding: 4px 10px; font-size: 0.8rem;" onclick="deleteInternalExpense('${e.id}')"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        });
    }
    document.getElementById('totalInternalExpensesDisplay').innerText = Math.round(total).toLocaleString('en-US') + " EGP";
}

// المسحوبات
function addWithdrawal() {
    const amount = parseFloat(document.getElementById('wAmountInput').value) || 0;
    const statement = document.getElementById('wStatementInput').value.trim() || '-';

    if (amount <= 0) { alert("يرجى إدخال مبلغ صحيح!"); return; }

    if (!systemDB.withdrawals) systemDB.withdrawals = [];
    systemDB.withdrawals.push({
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('en-GB'),
        statement: statement,
        amount: amount
    });

    if (typeof saveSystemDB === 'function') saveSystemDB();
    
    document.getElementById('wAmountInput').value = '';
    document.getElementById('wStatementInput').value = '';
    
    renderWithdrawals();
    alert("✅ تم تسجيل المسحوبات بنجاح!");
}

function deleteWithdrawal(id) {
    if (!confirm("هل أنت متأكد من حذف هذه المسحوبات؟")) return;
    if (systemDB.withdrawals) {
        systemDB.withdrawals = systemDB.withdrawals.filter(w => w.id !== id);
        if (typeof saveSystemDB === 'function') saveSystemDB();
        renderWithdrawals();
    }
}

function renderWithdrawals() {
    const tbody = document.getElementById('withdrawalsTableBody');
    tbody.innerHTML = '';

    if (!systemDB.withdrawals) systemDB.withdrawals = [];
    let list = systemDB.withdrawals;
    let total = 0;

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 30px;">لا توجد مسحوبات مسجلة حتى الآن.</td></tr>`;
    } else {
        [...list].reverse().forEach(w => {
            total += w.amount;
            tbody.innerHTML += `
                <tr>
                    <td style="color: var(--text-secondary);">${w.date}</td>
                    <td><b>${w.statement}</b></td>
                    <td style="direction: ltr; text-align: right; font-weight: bold; color: var(--pink);">
                        ${Math.round(w.amount).toLocaleString('en-US')} EGP
                    </td>
                    <td style="text-align: center;">
                        <button class="btn btn-danger" style="padding: 4px 10px; font-size: 0.8rem;" onclick="deleteWithdrawal('${w.id}')"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        });
    }
    document.getElementById('totalWithdrawalsDisplay').innerText = Math.round(total).toLocaleString('en-US') + " EGP";
}

function renderMonthlySummary() {
    const filterYM = document.getElementById('monthlyFilterInput').value;
    const tbody = document.getElementById('monthlyContainersTableBody');
    tbody.innerHTML = '';

    let sumPaidEGP = 0;
    let sumRemainingUSD = 0;
    let count = 0;

    if (systemDB && systemDB.invoices) {
        systemDB.invoices.forEach(inv => {
            const invDate = (inv.date || '').trim();
            let matches = !filterYM;
            if (filterYM) {
                const [y, m] = filterYM.split('-');
                if (invDate.includes(`${y}-${m}`) || invDate.includes(`${m}/${y}`) || invDate.includes(`${Number(m)}/${y}`)) {
                    matches = true;
                }
            }
            if (!matches) return;
            count++;

            let goodsUSD = 0;
            if (inv.items) inv.items.forEach(i => goodsUSD += ((i.priceUSD || 0) * (i.qty || 0)));
            const totalInvUSD = goodsUSD + (inv.shippingUSD || 0);

            const p = inv.payments || {};
            const depEGP = (p.depositUSD || 0) * (p.depositRate || inv.usdRate || 50);
            const docsEGP = (p.docsUSD || 0) * (p.docsRate || inv.usdRate || 50);
            const defEGP = (p.deferredPaidUSD || 0) * (p.deferredRate || inv.usdRate || 50);

            const paidUSD = (p.depositUSD || 0) + (p.docsUSD || 0) + (p.deferredPaidUSD || 0);
            const paidEGP = depEGP + docsEGP + defEGP;
            const remUSD = Math.max(0, totalInvUSD - paidUSD);

            const commEGP = ((p.depositCommUSD || 0) * (p.depositRate || 50)) + ((p.docsCommUSD || 0) * (p.docsRate || 50)) + ((p.deferredCommUSD || 0) * (p.deferredRate || 50));
            const allExpEGP = (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0) + commEGP;

            const wRate = paidUSD > 0 ? (paidEGP / paidUSD) : (inv.usdRate || 50);

            sumPaidEGP += (paidEGP + allExpEGP);
            sumRemainingUSD += remUSD;

            tbody.innerHTML += `
                <tr>
                    <td style="font-weight: bold; color: #38bdf8;">${inv.invNumber}</td>
                    <td>${inv.date}</td>
                    <td style="direction: ltr; text-align: right;">${totalInvUSD.toFixed(2)} $</td>
                    <td style="direction: ltr; text-align: right; color: var(--accent);">${paidUSD.toFixed(2)} $</td>
                    <td style="direction: ltr; text-align: right; color: var(--danger); font-weight: bold;">${remUSD.toFixed(2)} $</td>
                    <td style="direction: ltr; text-align: right; color: var(--warning);">${Math.round(allExpEGP).toLocaleString('en-US')} EGP</td>
                    <td style="direction: ltr; text-align: right;">${wRate.toFixed(2)} EGP</td>
                </tr>
            `;
        });
    }

    if (count === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-secondary); padding: 20px;">لا توجد حاويات مسجلة في هذا الشهر.</td></tr>`;
    }

    let mIntExp = 0;
    if (systemDB.internalExpenses) {
        systemDB.internalExpenses.forEach(e => mIntExp += e.amount);
    }
    let mWith = 0;
    if (systemDB.withdrawals) {
        systemDB.withdrawals.forEach(w => mWith += w.amount);
    }

    document.getElementById('mTotalPaidEGP').innerText = Math.round(sumPaidEGP).toLocaleString('en-US') + " EGP";
    document.getElementById('mTotalRemainingUSD').innerText = sumRemainingUSD.toFixed(2) + " $";
    document.getElementById('mTotalInternalExpEGP').innerText = Math.round(mIntExp).toLocaleString('en-US') + " EGP";
    document.getElementById('mTotalWithdrawalsEGP').innerText = Math.round(mWith).toLocaleString('en-US') + " EGP";
}