window.onload = function() { 
    try {
        renderPurchasesList(); 
    } catch (err) {
        console.error("خطأ في تحميل قائمة الفواتير:", err);
    }
};

function renderPurchasesList() {
    const container = document.getElementById('invoicesListContainer');
    if (!container) return;
    let html = `<div class="card-header"><div class="card-title"><i class="fas fa-file-invoice" style="color: var(--blue-accent);"></i> <span>قائمة فواتير المشتريات</span></div><button class="btn btn-primary" style="width: auto;" onclick="createNewInvoice()"><i class="fas fa-plus"></i> إضافة فاتورة جديدة</button></div><div style="padding: 20px;">`;
    if (!systemDB.invoices || systemDB.invoices.length === 0) {
        html += `<p style="text-align: center; color: var(--text-secondary); padding: 30px;">لا توجد فواتير مسجلة.</p>`;
    } else {
        html += `<table><thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>حالة المخزن</th><th>سعر الصرف</th><th>الأصناف</th><th>إجمالي المصاريف</th><th style="text-align: center;">إجراءات</th></tr></thead><tbody>`;
        systemDB.invoices.forEach(inv => {
            const rate = inv.usdRate !== undefined ? inv.usdRate : 50;
            const totalExp = ((inv.shippingUSD || 0) * rate) + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
            const postedBadge = inv.postedToInventory 
                ? `<span style="background: rgba(16, 185, 129, 0.2); color: var(--accent); padding: 3px 8px; border-radius: 6px; font-size: 0.75rem;">مرحلة للمخزن</span>`
                : `<span style="background: rgba(245, 158, 11, 0.2); color: var(--warning); padding: 3px 8px; border-radius: 6px; font-size: 0.75rem;">محفوظة فقط</span>`;

            html += `<tr>
                <td style="font-weight: bold; color: var(--blue-accent);">${inv.invNumber}</td>
                <td>${inv.date}</td>
                <td>${postedBadge}</td>
                <td style="color: #f59e0b; font-weight: bold; direction: ltr; text-align: right;">${rate} ج.م</td>
                <td>${inv.items.length} أصناف</td>
                <td style="direction: ltr; text-align: right;">${totalExp.toFixed(2)} ج.م</td>
                <td style="text-align: center;">
                    <button class="btn btn-info" style="width: auto; display: inline-flex; padding: 6px 12px;" onclick="openInvoiceDetails('${inv.id}')"><i class="fas fa-folder-open"></i> فتح</button>
                    <button class="btn btn-warning" style="width: auto; display: inline-flex; padding: 6px 12px; margin-right: 5px;" onclick="openContainerReportModal('${inv.id}')"><i class="fas fa-chart-bar"></i> تقرير</button>
                    <button class="btn btn-danger" style="width: auto; display: inline-flex; padding: 6px 12px; margin-right: 5px;" onclick="deleteInvoice('${inv.id}')"><i class="fas fa-trash"></i> حذف</button>
                </td>
            </tr>`;
        });
        html += `</tbody></table>`;
    }
    container.innerHTML = html + `</div>`;
}

function renderSingleInvoice() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    
    document.getElementById('printInvTitle').innerText = `رقم الفاتورة: ${inv.invNumber} | التاريخ: ${inv.date}`;
    document.getElementById('printDate').innerText = new Date().toLocaleDateString('ar-EG');
    
    document.getElementById('invNumberInput').value = inv.invNumber || '';
    document.getElementById('invDateInput').value = inv.date || '';

    if (document.activeElement !== document.getElementById('invUsdRate')) {
        document.getElementById('invUsdRate').value = inv.usdRate !== undefined ? inv.usdRate : 50.00;
    }
    if (document.activeElement !== document.getElementById('invShippingUSD')) {
        document.getElementById('invShippingUSD').value = inv.shippingUSD !== undefined ? inv.shippingUSD : '';
    }
    if (document.activeElement !== document.getElementById('invCustoms')) {
        document.getElementById('invCustoms').value = inv.customs !== undefined ? inv.customs : '';
    }
    if (document.activeElement !== document.getElementById('invTransport')) {
        document.getElementById('invTransport').value = inv.transport !== undefined ? inv.transport : '';
    }
    if (document.activeElement !== document.getElementById('invMisc')) {
        document.getElementById('invMisc').value = inv.misc !== undefined ? inv.misc : '';
    }

    const postBtn = document.getElementById('postToInventoryBtn');
    if (inv.postedToInventory) {
        postBtn.innerHTML = '<i class="fas fa-check-circle"></i> مرحلة للمخزن (إلغاء الترحيل)';
        postBtn.className = 'btn btn-primary';
    } else {
        postBtn.innerHTML = '<i class="fas fa-box-archive"></i> ترحيل للمخزن';
        postBtn.className = 'btn btn-info';
    }

    const rate = inv.usdRate !== undefined ? inv.usdRate : 50;
    const totalExpensesEGP = ((inv.shippingUSD || 0) * rate) + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
    document.getElementById('totalExpensesEGPDisplay').innerText = totalExpensesEGP.toFixed(2) + " ج.م";

    filterInvoiceItems();
}

function getContainerReportData(inv) {
    const rate = inv.usdRate !== undefined ? inv.usdRate : 50;
    let sumGoodsUSD = 0, sumQty = 0, sumCartons = 0;

    inv.items.forEach(item => {
        const q = parseFloat(item.qty) || 0;
        const p = parseFloat(item.priceUSD) || 0;
        sumGoodsUSD += (p * q);
        sumQty += q;
        if (item.cartonsDetail) {
            item.cartonsDetail.forEach(c => { sumCartons += (c.cartons || 0); });
        }
    });

    const shippingUSD = parseFloat(inv.shippingUSD) || 0;
    const totalInvoiceUSD = sumGoodsUSD + shippingUSD;
    const totalInvoiceEGP = totalInvoiceUSD * rate;

    const customs = parseFloat(inv.customs) || 0;
    const transport = parseFloat(inv.transport) || 0;
    const misc = parseFloat(inv.misc) || 0;
    const allEnteredExpensesEGP = (shippingUSD * rate) + customs + transport + misc;
    const netExpensesWithoutShippingEGP = allEnteredExpensesEGP - (shippingUSD * rate);
    const grandTotalContainerEGP = totalInvoiceEGP + netExpensesWithoutShippingEGP;

    return {
        rate, sumGoodsUSD, shippingUSD, totalInvoiceUSD, totalInvoiceEGP,
        allEnteredExpensesEGP, netExpensesWithoutShippingEGP, grandTotalContainerEGP,
        sumQty, sumCartons, customs, transport, misc
    };
}

function openContainerReportModal(preselectInvId = null) {
    if (!systemDB.invoices || systemDB.invoices.length === 0) {
        alert("لا توجد فواتير مسجلة لعرض تقرير الحاوية!");
        return;
    }
    const selector = document.getElementById('reportInvoiceSelector');
    selector.innerHTML = '';
    const targetId = preselectInvId || currentInvoiceId || systemDB.invoices[0].id;

    systemDB.invoices.forEach(i => {
        let opt = document.createElement('option');
        opt.value = i.id;
        opt.text = `فاتورة رقم: ${i.invNumber} | التاريخ: ${i.date}`;
        if (i.id === targetId) opt.selected = true;
        selector.appendChild(opt);
    });
    onReportInvoiceChange();
    document.getElementById('containerReportModal').style.display = 'flex';
}

function closeContainerReportModal() {
    document.getElementById('containerReportModal').style.display = 'none';
}

function onReportInvoiceChange() {
    const selectedId = document.getElementById('reportInvoiceSelector').value;
    const inv = systemDB.invoices.find(i => i.id === selectedId);
    if (!inv) return;

    const rep = getContainerReportData(inv);
    const contentBox = document.getElementById('modalReportContent');

    contentBox.innerHTML = `
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="color: var(--text-secondary);">رقم الفاتورة / التاريخ:</span>
            <strong style="color: var(--blue-accent);">${inv.invNumber} (${inv.date})</strong>
        </div>
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="color: var(--text-secondary);">سعر الدولار المسجل بالفاتورة:</span>
            <strong style="color: #f59e0b; direction: ltr;">${rep.rate.toFixed(2)} ج.م</strong>
        </div>
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="color: var(--text-secondary);">إجمالي الفاتورة بالدولار (قطع $${rep.sumGoodsUSD.toFixed(2)} + شحن $${rep.shippingUSD.toFixed(2)}):</span>
            <strong style="direction: ltr;">$${rep.totalInvoiceUSD.toFixed(2)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="color: var(--text-secondary);">إجمالي سعر الفاتورة بالمصري (قطع + شحن):</span>
            <strong style="color: #38bdf8; direction: ltr;">${rep.totalInvoiceEGP.toFixed(2)} ج.م</strong>
        </div>
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="color: var(--text-secondary);">صافي مصاريف الحاوية (بعد خصم الشحن):</span>
            <strong style="color: var(--warning); direction: ltr;">${rep.netExpensesWithoutShippingEGP.toFixed(2)} ج.م</strong>
        </div>
        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
            <span style="color: var(--text-secondary);">إجمالي عدد القطع / عدد الكراتين:</span>
            <strong>${rep.sumQty.toLocaleString('en-US')} قطعة | ${rep.sumCartons} كرتونة</strong>
        </div>
        <div style="display: flex; justify-content: space-between; background: rgba(16,185,129,0.12); border: 1px dashed var(--accent); padding: 10px; border-radius: 8px;">
            <span style="color: var(--accent); font-weight: bold;">الإجمالي الكلي لتكلفة الحاوية بالمصري:</span>
            <strong style="color: var(--accent); direction: ltr; font-size: 1.15rem;">${rep.grandTotalContainerEGP.toFixed(2)} ج.م</strong>
        </div>
    `;

    document.getElementById('dedicatedContainerPrintSheet').innerHTML = `
        <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 20px;">
            <h1 style="font-size: 18pt; margin-bottom: 6px;">تقرير تكلفة وحسابات الحاوية المفصل</h1>
            <p style="font-size: 11pt;">رقم الفاتورة: <strong>${inv.invNumber}</strong> | تاريخ الفاتورة: <strong>${inv.date}</strong> | تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}</p>
        </div>
        <table>
            <tr><th>سعر صرف الدولار المعتمد</th><td style="direction: ltr; text-align: right;">${rep.rate.toFixed(2)} ج.م</td></tr>
            <tr><th>سعر البضاعة (القطع فقط) بالدولار</th><td style="direction: ltr; text-align: right;">$${rep.sumGoodsUSD.toFixed(2)}</td></tr>
            <tr><th>تكلفة الشحن بالدولار</th><td style="direction: ltr; text-align: right;">$${rep.shippingUSD.toFixed(2)}</td></tr>
            <tr><th>إجمالي الفاتورة بالدولار (قطع + شحن)</th><td style="direction: ltr; text-align: right; font-weight: bold;">$${rep.totalInvoiceUSD.toFixed(2)}</td></tr>
            <tr><th>إجمالي سعر الفاتورة بالمصري (قطع + شحن)</th><td style="direction: ltr; text-align: right; font-weight: bold;">${rep.totalInvoiceEGP.toFixed(2)} ج.م</td></tr>
            <tr><th>مصاريف الجمارك</th><td style="direction: ltr; text-align: right;">${rep.customs.toFixed(2)} ج.م</td></tr>
            <tr><th>مصاريف النقل</th><td style="direction: ltr; text-align: right;">${rep.transport.toFixed(2)} ج.م</td></tr>
            <tr><th>مصاريف النثريات</th><td style="direction: ltr; text-align: right;">${rep.misc.toFixed(2)} ج.م</td></tr>
            <tr><th>صافي مصاريف الحاوية (مخصوم منها الشحن)</th><td style="direction: ltr; text-align: right; font-weight: bold;">${rep.netExpensesWithoutShippingEGP.toFixed(2)} ج.م</td></tr>
            <tr><th>إجمالي عدد القطع الواردة</th><td style="font-weight: bold;">${rep.sumQty.toLocaleString('en-US')} قطعة</td></tr>
            <tr><th>إجمالي عدد الكراتين</th><td style="font-weight: bold;">${rep.sumCartons} كرتونة</td></tr>
            <tr style="background: #e2e8f0; -webkit-print-color-adjust: exact;">
                <th style="font-size: 13pt;">الإجمالي النهائي لتكلفة الحاوية بالمصري</th>
                <td style="direction: ltr; text-align: right; font-size: 14pt; font-weight: bold;">${rep.grandTotalContainerEGP.toFixed(2)} ج.م</td>
            </tr>
        </table>
    `;
}

function filterInvoiceItems() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    const query = document.getElementById('invoiceSearchInput').value.toLowerCase().trim();

    const rate = inv.usdRate !== undefined ? inv.usdRate : 50;
    const totalExpensesEGP = ((inv.shippingUSD || 0) * rate) + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
    let totalGoodsValueEGP = 0;
    inv.items.forEach(i => {
        totalGoodsValueEGP += ((i.priceUSD || 0) * rate) * (i.qty || 0);
    });

    const tbody = document.getElementById('singleInvoiceTableBody');
    const tfoot = document.getElementById('singleInvoiceTableFoot');
    tbody.innerHTML = '';
    document.getElementById('selectAllCheckbox').checked = false;

    let filteredItems = inv.items.map((item, originalIndex) => ({ ...item, originalIndex })).filter(item => {
        return item.code.toLowerCase().includes(query) ||
               item.nameAr.toLowerCase().includes(query) ||
               item.nameEn.toLowerCase().includes(query);
    });

    if (filteredItems.length === 0) {
        tbody.innerHTML = `<tr><td colspan="12" style="text-align: center; color: var(--text-secondary); padding: 30px;">لا توجد أصناف مسجلة في هذه الفاتورة.</td></tr>`;
        tfoot.innerHTML = '';
        return;
    }

    let sumQty = 0, sumCartons = 0, sumUSD = 0, sumTotalEGP = 0;

    filteredItems.forEach((item, index) => {
        const qty = parseFloat(item.qty) || 0;
        const priceUSD = parseFloat(item.priceUSD) || 0;
        const baseEGP = priceUSD * rate;
        const rowGoodsValueEGP = baseEGP * qty;
        let itemOverheadPerUnitEGP = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / (qty > 0 ? qty : 1) : 0;
        const unitCostEGP = baseEGP + itemOverheadPerUnitEGP;
        const rowTotalEGP = unitCostEGP * qty;

        sumQty += qty;
        sumUSD += (priceUSD * qty);
        sumTotalEGP += rowTotalEGP;

        const sellPrice = parseFloat(item.sellPrice) || 0;
        const isLossOrZero = sellPrice <= unitCostEGP;
        const sellPriceColorStyle = isLossOrZero ? 'color: var(--danger); font-weight: bold;' : 'color: var(--accent); font-weight: bold;';

        let cartonsText = qty.toLocaleString('en-US');
        if (item.cartonsDetail && item.cartonsDetail.length > 0) {
            let detailsArr = item.cartonsDetail.map(c => {
                sumCartons += c.cartons;
                return `${c.cartons} كرتونة (${c.perCarton} قطعة)`;
            }).join(' + ');
            cartonsText += `<div style="font-size: 0.75rem; color: var(--text-secondary); font-weight: normal; margin-top: 2px;">📦 ${detailsArr}</div>`;
        }

        tbody.innerHTML += `
            <tr>
                <td class="no-print" style="text-align: center;"><input type="checkbox" class="item-checkbox" value="${item.originalIndex}"></td>
                <td style="color: var(--text-secondary); font-weight: bold; text-align: right;">${index + 1}</td>
                <td style="font-weight: 700; color: var(--blue-accent); direction: ltr; text-align: right;">${item.code || '-'}</td>
                <td style="text-align: right;">${item.nameAr || '-'}</td>
                <td style="color: var(--text-secondary); text-align: right;">${item.nameEn || '-'}</td>
                <td style="font-weight: bold; direction: ltr; text-align: right;">${cartonsText}</td>
                <td class="print-only-col"></td>
                <td class="no-print" style="color: #f59e0b; font-weight: bold; direction: ltr; text-align: right;">$${priceUSD.toFixed(2)}</td>
                <td class="no-print" style="${sellPriceColorStyle} direction: ltr; text-align: right;">${sellPrice > 0 ? sellPrice.toFixed(2) + ' ج.م' : 'غير محدد'}</td>
                <td class="no-print" style="color: #10b981; font-weight: bold; direction: ltr; text-align: right;">${unitCostEGP.toFixed(2)} ج.م</td>
                <td class="no-print" style="font-weight: 700; color: #38bdf8; direction: ltr; text-align: right;">${rowTotalEGP.toFixed(2)} ج.م</td>
                <td class="no-print" style="text-align: center;">
                    <button class="btn btn-info" style="width: auto; display: inline-flex; padding: 6px 10px;" onclick="openEditModal(${item.originalIndex})"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-danger" style="width: auto; display: inline-flex; padding: 6px 10px; margin-right: 4px;" onclick="deleteItem(${item.originalIndex})"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    });

    tfoot.innerHTML = `
        <tr>
            <td class="no-print"></td>
            <td colspan="2" style="text-align: center; color: var(--accent);">الإجمالي</td>
            <td colspan="2">عدد الأصناف: ${filteredItems.length} | إجمالي الكراتين: ${sumCartons} كرتونة</td>
            <td style="direction: ltr; text-align: right;">إجمالي القطع: ${sumQty.toLocaleString('en-US')}</td>
            <td class="print-only-col"></td>
            <td class="no-print" style="color: #f59e0b; font-weight: bold; direction: ltr; text-align: right;">$${sumUSD.toFixed(2)}</td>
            <td class="no-print"></td>
            <td class="no-print"></td>
            <td class="no-print" style="color: #38bdf8; font-weight: bold; direction: ltr; text-align: right;">${sumTotalEGP.toFixed(2)} ج.م</td>
            <td class="no-print"></td>
        </tr>
    `;
}