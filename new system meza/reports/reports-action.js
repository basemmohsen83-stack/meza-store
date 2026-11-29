window.onload = function() {
    if (typeof loadSystemDB === 'function') loadSystemDB();
    loadAllReportsData();
};

function switchReport(reportId, btn) {
    document.querySelectorAll('.report-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
    
    document.getElementById(reportId + 'Section').classList.add('active');
    btn.classList.add('active');
    document.getElementById('currentReportTitle').innerHTML = btn.innerHTML;
}

function openOldModalReport() {
    generateOldModalData();
    document.getElementById('secretAuditContainer').style.display = 'none';
    document.getElementById('reportsModal').style.display = 'flex';
}

function closeReportsModal() {
    document.getElementById('reportsModal').style.display = 'none';
}

function loadAllReportsData() {
    if (typeof systemDB === 'undefined') window.systemDB = {};
    const salesBody = document.getElementById('salesReportTableBody');
    salesBody.innerHTML = '';
    let totalGrossProfit = 0;

    if (systemDB.sales && systemDB.sales.length > 0) {
        systemDB.sales.forEach((sale, index) => {
            totalGrossProfit += (sale.totalProfit || 0);
            salesBody.innerHTML += `
                <tr>
                    <td style="font-weight: bold;">${index + 1}</td>
                    <td style="font-weight: bold; color: var(--blue-accent);">${sale.invNumber || '-'}</td>
                    <td>${sale.date || '-'}</td>
                    <td>${sale.customer || 'عميل نقدي'}</td>
                    <td style="direction: ltr; text-align: right;">${(sale.totalAmount || 0).toLocaleString('en-US')} EGP</td>
                    <td style="direction: ltr; text-align: right; color: var(--accent);">${(sale.totalProfit || 0).toLocaleString('en-US')} EGP</td>
                </tr>
            `;
        });
    } else {
        salesBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-secondary);">لا توجد مبيعات مسجلة.</td></tr>`;
    }

    let totalDamagedCost = 0;
    const damagedBody = document.getElementById('damagedReportTableBody');
    damagedBody.innerHTML = '';

    if (systemDB.damagedItems && systemDB.damagedItems.length > 0) {
        systemDB.damagedItems.forEach((dmg, index) => {
            totalDamagedCost += (dmg.totalCost || 0);
            damagedBody.innerHTML += `
                <tr>
                    <td style="font-weight: bold;">${index + 1}</td>
                    <td style="font-weight: bold; color: #38bdf8; direction: ltr; text-align: right;">${dmg.code}</td>
                    <td>${dmg.nameAr}</td>
                    <td style="direction: ltr; text-align: right;">${dmg.qty}</td>
                    <td style="direction: ltr; text-align: right;">${Math.round(dmg.unitCost || 0)} EGP</td>
                    <td style="direction: ltr; text-align: right; color: var(--danger);">${Math.round(dmg.totalCost || 0)} EGP</td>
                    <td>${dmg.date || '-'}</td>
                </tr>
            `;
        });
    } else {
        damagedBody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-secondary);">لا توجد أصناف تالفة أو مهلكة مسجلة.</td></tr>`;
    }

    const netProfit = totalGrossProfit - totalDamagedCost;
    document.getElementById('grossProfitDisplay').innerText = Math.round(totalGrossProfit).toLocaleString('en-US') + " EGP";
    document.getElementById('totalDamagedCostDisplay').innerText = Math.round(totalDamagedCost).toLocaleString('en-US') + " EGP";
    document.getElementById('netProfitAfterDamageDisplay').innerText = (netProfit >= 0 ? "+" : "") + Math.round(netProfit).toLocaleString('en-US') + " EGP";

    const expBody = document.getElementById('expensesReportTableBody');
    expBody.innerHTML = '';
    if (systemDB.invoices && systemDB.invoices.length > 0) {
        systemDB.invoices.forEach((inv, index) => {
            const rate = inv.usdRate || 50;
            const shipEGP = (inv.shippingUSD || 0) * rate;
            const totalExp = shipEGP + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
            expBody.innerHTML += `
                <tr>
                    <td style="font-weight: bold;">${index + 1}</td>
                    <td style="font-weight: bold; color: var(--blue-accent);">${inv.invNumber}</td>
                    <td>${inv.date}</td>
                    <td style="direction: ltr; text-align: right;">$${(inv.shippingUSD || 0).toFixed(2)}</td>
                    <td style="direction: ltr; text-align: right;">${(inv.customs || 0).toFixed(2)} EGP</td>
                    <td style="direction: ltr; text-align: right;">${(inv.transport || 0).toFixed(2)} EGP</td>
                    <td style="direction: ltr; text-align: right;">${(inv.misc || 0).toFixed(2)} EGP</td>
                    <td style="direction: ltr; text-align: right; color: var(--warning); font-weight: bold;">${totalExp.toFixed(2)} EGP</td>
                </tr>
            `;
        });
    } else {
        expBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-secondary);">لا توجد فواتير مسجلة.</td></tr>`;
    }

    const containerSelect = document.getElementById('reportContainerSelect');
    containerSelect.innerHTML = '';
    if (systemDB.invoices && systemDB.invoices.length > 0) {
        systemDB.invoices.forEach(inv => {
            let opt = document.createElement('option');
            opt.value = inv.id;
            opt.text = `فاتورة رقم: ${inv.invNumber} (${inv.date})`;
            containerSelect.appendChild(opt);
        });
        renderContainerReportDetails();
    } else {
        containerSelect.innerHTML = '<option>لا توجد فواتير</option>';
    }

    const invBody = document.getElementById('inventoryReportTableBody');
    invBody.innerHTML = '';
    let itemsMap = {};

    if (systemDB.invoices && Array.isArray(systemDB.invoices)) {
        systemDB.invoices.forEach(inv => {
            const rate = inv.usdRate || 50;
            const shippingEGP = (inv.shippingUSD || 0) * rate;
            const totalExpensesEGP = shippingEGP + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);

            let totalGoodsValueEGP = 0;
            inv.items.forEach(i => {
                totalGoodsValueEGP += ((i.priceUSD || 0) * rate) * (i.qty || 0);
            });

            inv.items.forEach(i => {
                const qty = parseFloat(i.qty) || 0;
                if (qty <= 0) return;
                let rawCode = (i.code || '').trim();
                let nameAr = (i.nameAr || '').trim();
                let mapKey = nameAr.toLowerCase() + "___" + (i.nameEn || '').trim().toLowerCase();

                const baseEGP = (i.priceUSD || 0) * rate;
                const rowGoodsValueEGP = baseEGP * qty;
                let itemOverhead = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / qty : 0;
                const unitCostEGP = baseEGP + itemOverhead;

                if (!itemsMap[mapKey]) {
                    itemsMap[mapKey] = {
                        code: rawCode || '-',
                        codeKey: rawCode ? rawCode.toUpperCase() : mapKey,
                        name: nameAr,
                        initialQty: 0,
                        availableQty: 0,
                        totalCostValue: 0
                    };
                }
                if (rawCode && (!itemsMap[mapKey].code || itemsMap[mapKey].code === '-')) {
                    itemsMap[mapKey].code = rawCode;
                    itemsMap[mapKey].codeKey = rawCode.toUpperCase();
                }
                itemsMap[mapKey].initialQty += qty;
                itemsMap[mapKey].availableQty += qty;
                itemsMap[mapKey].totalCostValue += (qty * unitCostEGP);
            });
        });
    }

    if (systemDB.sales && Array.isArray(systemDB.sales)) {
        systemDB.sales.forEach(sale => {
            if (sale.items) {
                sale.items.forEach(sItem => {
                    let sNameAr = (sItem.nameAr || '').trim().toLowerCase();
                    let sCode = (sItem.code || '').trim().toLowerCase();
                    let foundKey = Object.keys(itemsMap).find(k => {
                        return itemsMap[k].name.toLowerCase() === sNameAr || itemsMap[k].code.toLowerCase() === sCode;
                    });
                    if (foundKey) {
                        itemsMap[foundKey].availableQty -= (parseFloat(sItem.qty) || 0);
                    }
                });
            }
        });
    }

    if (systemDB.damagedItems && Array.isArray(systemDB.damagedItems)) {
        systemDB.damagedItems.forEach(dmg => {
            let foundKey = Object.keys(itemsMap).find(k => itemsMap[k].code.toLowerCase() === (dmg.code || '').trim().toLowerCase());
            if (foundKey) {
                itemsMap[foundKey].availableQty -= (parseFloat(dmg.qty) || 0);
            }
        });
    }

    let invIndex = 0;
    Object.values(itemsMap).forEach(item => {
        invIndex++;
        const avgCost = item.initialQty > 0 ? (item.totalCostValue / item.initialQty) : 0;
        const rowKey = item.codeKey + "_" + item.name;
        let sellPrice = systemDB.customSellPrices && systemDB.customSellPrices[rowKey] !== undefined ? systemDB.customSellPrices[rowKey] : Math.round(avgCost * 1.25);

        invBody.innerHTML += `
            <tr>
                <td style="font-weight: bold;">${invIndex}</td>
                <td style="font-weight: bold; color: #38bdf8; direction: ltr; text-align: right;">${item.code}</td>
                <td>${item.name}</td>
                <td style="direction: ltr; text-align: right;">${item.initialQty.toLocaleString('en-US')}</td>
                <td style="direction: ltr; text-align: right; color: var(--accent); font-weight: bold;">${Math.max(0, item.availableQty).toLocaleString('en-US')}</td>
                <td style="direction: ltr; text-align: right;">${Math.round(avgCost).toLocaleString('en-US')} EGP</td>
                <td style="direction: ltr; text-align: right; color: var(--warning);">${Math.round(sellPrice).toLocaleString('en-US')} EGP</td>
            </tr>
        `;
    });

    const custBody = document.getElementById('customersReportTableBody');
    custBody.innerHTML = '';
    let customersSummary = {};
    if (systemDB.sales) {
        systemDB.sales.forEach(s => {
            let cName = s.customer || 'عميل نقدي';
            if (!customersSummary[cName]) customersSummary[cName] = { count: 0, total: 0 };
            customersSummary[cName].count += 1;
            customersSummary[cName].total += (s.totalAmount || 0);
        });
    }
    let custIndex = 0;
    Object.keys(customersSummary).forEach(cName => {
        custIndex++;
        let data = customersSummary[cName];
        custBody.innerHTML += `
            <tr>
                <td style="font-weight: bold;">${custIndex}</td>
                <td style="font-weight: bold;">${cName}</td>
                <td>${data.count}</td>
                <td style="direction: ltr; text-align: right; color: var(--accent);">${data.total.toLocaleString('en-US')} EGP</td>
            </tr>
        `;
    });
}

function renderContainerReportDetails() {
    const invId = document.getElementById('reportContainerSelect').value;
    const inv = systemDB.invoices.find(i => i.id === invId);
    const detailsBody = document.getElementById('containerReportDetailsBody');
    if (!inv) return;

    const rate = inv.usdRate || 50;
    const shippingUSD = inv.shippingUSD || 0;
    const customs = inv.customs || 0;
    const transport = inv.transport || 0;
    const misc = inv.misc || 0;
    
    const shippingEGP = shippingUSD * rate;
    const totalExpensesEGP = shippingEGP + customs + transport + misc;

    let sumGoodsUSD = 0;
    let totalPieces = 0;

    (inv.items || []).forEach(i => {
        sumGoodsUSD += ((i.priceUSD || 0) * (i.qty || 0));
        totalPieces += (parseFloat(i.qty) || 0);
    });

    const totalGoodsEGP = sumGoodsUSD * rate;
    const grandTotalCostEGP = totalGoodsEGP + totalExpensesEGP;

    document.getElementById('containerCardTitle').innerText = `تفاصيل الحاوية / الفاتورة: ${inv.invNumber} (${inv.date})`;

    let itemsTableRows = '';
    (inv.items || []).forEach((item, index) => {
        const qty = parseFloat(item.qty) || 0;
        const priceUSD = parseFloat(item.priceUSD) || 0;
        const rowUSD = priceUSD * qty;
        const baseEGP = priceUSD * rate;
        const rowGoodsEGP = baseEGP * qty;
        
        const itemOverhead = (totalGoodsEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsEGP / totalGoodsEGP) * totalExpensesEGP) / (qty || 1) : 0;
        const unitFinalCostEGP = baseEGP + itemOverhead;
        const totalItemCostEGP = unitFinalCostEGP * qty;

        itemsTableRows += `
            <tr>
                <td>${index + 1}</td>
                <td style="direction: ltr; text-align: right; color: #38bdf8;">${item.code || '-'}</td>
                <td><b>${item.nameAr || item.name || '-'}</b></td>
                <td style="direction: ltr; text-align: left;">${item.nameEn || '-'}</td>
                <td style="direction: ltr; text-align: center;">${qty}</td>
                <td style="direction: ltr; text-align: right;">$${priceUSD.toFixed(2)}</td>
                <td style="direction: ltr; text-align: right; color: var(--blue-accent);">$${rowUSD.toFixed(2)}</td>
                <td style="direction: ltr; text-align: right;">${unitFinalCostEGP.toFixed(2)} EGP</td>
                <td style="direction: ltr; text-align: right; color: var(--accent); font-weight: bold;">${totalItemCostEGP.toFixed(2)} EGP</td>
            </tr>
        `;
    });

    detailsBody.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; background: rgba(0,0,0,0.2); padding: 15px; border-radius: 10px;">
            <div>سعر صرف الدولار: <b>${rate} EGP</b></div>
            <div>إجمالي بضاعة ($): <b style="direction: ltr; display:inline-block;">$${sumGoodsUSD.toFixed(2)}</b></div>
            <div>إجمالي بضاعة (ج.م): <b style="direction: ltr; display:inline-block;">${totalGoodsEGP.toFixed(2)} EGP</b></div>
            <div>مصاريف الشحن: <b style="direction: ltr; display:inline-block;">$${shippingUSD.toFixed(2)} (${shippingEGP.toFixed(2)} EGP)</b></div>
            <div>الجمارك والنقل والنثريات: <b style="direction: ltr; display:inline-block;">${(customs + transport + misc).toFixed(2)} EGP</b></div>
            <div>إجمالي التكلفة النهائية للحاوية: <b style="direction: ltr; display:inline-block; color: var(--accent);">${grandTotalCostEGP.toFixed(2)} EGP</b></div>
        </div>

        <div style="overflow-x: auto;">
            <table>
                <thead>
                    <tr>
                        <th style="width: 50px;">م</th>
                        <th>كود الصنف</th>
                        <th>اسم الصنف (عربي)</th>
                        <th style="text-align: left;">اسم الصنف (إنجليزي)</th>
                        <th style="text-align: center;">العدد</th>
                        <th>سعر القطعة ($)</th>
                        <th>إجمالي السعر ($)</th>
                        <th>تكلفة القطعة (ج.م)</th>
                        <th>إجمالي التكلفة (ج.م)</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsTableRows}
                </tbody>
            </table>
        </div>
    `;
}

function generateOldModalData() {
    let totalSales = 0;
    let totalCostOfSold = 0;
    const soldItemMap = {};

    if (systemDB.sales) {
        systemDB.sales.forEach(s => {
            totalSales += (s.totalAmount || 0);
            if (s.items) {
                s.items.forEach(item => {
                    const codeKey = (item.code || '').trim().toLowerCase();
                    soldItemMap[codeKey] = (soldItemMap[codeKey] || 0) + (item.qty || 0);
                    totalCostOfSold += ((item.unitCost || 0) * (item.qty || 0));
                });
            }
        });
    }

    let inventoryValue = 0;
    let itemsStockMap = {};

    if (systemDB.invoices && Array.isArray(systemDB.invoices)) {
        systemDB.invoices.forEach(inv => {
            const rate = inv.usdRate || 50;
            const shippingEGP = (inv.shippingUSD || 0) * rate;
            const totalExpensesEGP = shippingEGP + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);

            let totalGoodsValueEGP = 0;
            inv.items.forEach(i => { totalGoodsValueEGP += ((i.priceUSD || 0) * rate) * (i.qty || 0); });

            inv.items.forEach(item => {
                const qty = parseFloat(item.qty) || 0;
                if (qty <= 0) return;
                const baseEGP = (item.priceUSD || 0) * rate;
                const rowGoodsValueEGP = baseEGP * qty;
                let itemOverhead = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / qty : 0;
                const unitCostEGP = baseEGP + itemOverhead;

                let codeKey = (item.code || '').trim().toLowerCase();
                let nameAr = item.nameAr || item.name || '-';
                let mapKey = codeKey || nameAr.toLowerCase();

                if (!itemsStockMap[mapKey]) {
                    itemsStockMap[mapKey] = {
                        code: item.code || '-',
                        name: nameAr,
                        unitCost: unitCostEGP,
                        initialQty: 0,
                        availableQty: 0
                    };
                }
                itemsStockMap[mapKey].initialQty += qty;
                itemsStockMap[mapKey].availableQty += qty;
            });
        });
    }

    if (systemDB.sales) {
        systemDB.sales.forEach(s => {
            if (s.items) {
                s.items.forEach(item => {
                    let codeKey = (item.code || '').trim().toLowerCase();
                    let found = Object.keys(itemsStockMap).find(k => k === codeKey || itemsStockMap[k].name.toLowerCase() === (item.nameAr || '').trim().toLowerCase());
                    if (found) {
                        itemsStockMap[found].availableQty -= (item.qty || 0);
                    }
                });
            }
        });
    }

    if (systemDB.damagedItems) {
        systemDB.damagedItems.forEach(dmg => {
            let codeKey = (dmg.code || '').trim().toLowerCase();
            let found = Object.keys(itemsStockMap).find(k => k === codeKey);
            if (found) {
                itemsStockMap[found].availableQty -= (dmg.qty || 0);
            }
        });
    }

    const stagnantBody = document.getElementById('stagnantItemsBody');
    stagnantBody.innerHTML = '';
    let stagnantFound = 0;
    let stagIdx = 0;

    Object.values(itemsStockMap).forEach(item => {
        const remQty = Math.max(0, item.availableQty);
        // تم تصحيح حساب قيمة المخزن الحالية بناءً على الكمية المتبقية الفعلية الصحيحة فقط
        inventoryValue += (remQty * item.unitCost);

        const codeKey = item.code.trim().toLowerCase();
        const soldQty = soldItemMap[codeKey] || 0;

        if (remQty > 0 && soldQty === 0) {
            stagnantFound++;
            stagIdx++;
            let rowKey = item.code.toUpperCase() + "_" + item.name;
            let sellPrice = systemDB.customSellPrices && systemDB.customSellPrices[rowKey] !== undefined ? systemDB.customSellPrices[rowKey] : Math.round(item.unitCost * 1.25);

            stagnantBody.innerHTML += `
                <tr>
                    <td style="font-weight: bold;">${stagIdx}</td>
                    <td style="direction: ltr; color: var(--blue-accent); font-weight: bold; text-align: right;">${item.code}</td>
                    <td>${item.name}</td>
                    <td style="direction: ltr; text-align: right;">${Math.round(item.unitCost).toLocaleString('en-US')} EGP</td>
                    <td style="direction: ltr; text-align: right;">${Math.round(sellPrice).toLocaleString('en-US')} EGP</td>
                    <td style="direction: ltr; color: var(--warning); font-weight: bold; text-align: right;">${remQty}</td>
                </tr>
            `;
        }
    });

    if (stagnantFound === 0) {
        stagnantBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 20px;">لا توجد أصناف راكدة (جميع المخزن عليه حركة بيع).</td></tr>`;
    }

    const finalCostOfSold = totalCostOfSold > 0 ? totalCostOfSold : 0;
    const netProfit = totalSales - finalCostOfSold;

    document.getElementById('repTotalSales').innerText = Math.round(totalSales).toLocaleString('en-US') + " EGP";
    document.getElementById('repTotalPurchases').innerText = Math.round(finalCostOfSold).toLocaleString('en-US') + " EGP";
    
    const profitEl = document.getElementById('repNetProfit');
    profitEl.innerText = (netProfit >= 0 ? "+" : "") + Math.round(netProfit).toLocaleString('en-US') + " EGP";
    profitEl.style.color = netProfit >= 0 ? 'var(--accent)' : 'var(--danger)';

    // عرض القيمة الصحيحة المعتمدة للمخزن بدون أرقام مبالغ فيها
    document.getElementById('repInventoryValue').innerText = Math.round(inventoryValue).toLocaleString('en-US') + " EGP";
}

let calcExpression = "";
function openCalculator() { document.getElementById('calcModal').style.display = 'flex'; }
function closeCalculator() { document.getElementById('calcModal').style.display = 'none'; }
function calcAppend(val) {
    if (calcExpression === "Error") calcExpression = "";
    calcExpression += val;
    document.getElementById('calcScreen').innerText = calcExpression || "0";
}
function calcClear() { calcExpression = ""; document.getElementById('calcScreen').innerText = "0"; }
function calcBackspace() {
    if (calcExpression === "Error") { calcClear(); return; }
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