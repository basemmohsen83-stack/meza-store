function openInvoicePreview(isPending = false) {
    if (currentCart.length === 0) { alert("السلة فارغة!"); return; }
    const customer = document.getElementById('customerName').value.trim() || "عميل نقدي";
    const urlParams = new URLSearchParams(window.location.search);
    const actualIsPending = isPending || urlParams.has('editPending');
    let invNumber = actualIsPending ? (activePendingEditId ? (systemDB.pendingSales.find(p => p.id === activePendingEditId)?.pendingNumber || "PEND-101") : "PEND-101") : document.getElementById('salesInvNumber').value;

    let subTotal = 0;
    currentCart.forEach(i => subTotal += Math.round(i.qty * i.sellPrice));

    document.getElementById('prevInvNum').innerText = invNumber;
    document.getElementById('prevDate').innerText = new Date().toLocaleDateString('ar-EG');
    document.getElementById('prevCustomer').innerText = customer;
    document.getElementById('prevDocTitle').innerText = actualIsPending ? 'فاتورة معلقة' : 'فاتورة مبيعات رسمية';
    document.getElementById('prevStatusBadge').innerText = actualIsPending ? 'معلقة' : 'معتمدة';

    const totalsContainer = document.getElementById('prevTotalsContainer');
    if (actualIsPending) {
        totalsContainer.innerHTML = `<div style="display: flex; justify-content: space-between; font-weight: bold;"><span>الإجمالي:</span><b style="direction: ltr;">${subTotal} EGP</b></div>`;
    } else {
        const discount = parseCleanNum(document.getElementById('discountInput').value);
        const paidAmount = parseCleanNum(document.getElementById('paidAmountInput').value);
        const finalTotal = Math.max(0, subTotal - discount);
        const remainingDebt = Math.max(0, finalTotal - paidAmount);
        totalsContainer.innerHTML = `
            <div style="display: flex; justify-content: space-between;"><span>الإجمالي:</span><b style="direction: ltr;">${subTotal} EGP</b></div>
            <div style="display: flex; justify-content: space-between;"><span>الخصم:</span><b style="direction: ltr;">${discount} EGP</b></div>
            <div style="display: flex; justify-content: space-between; font-weight: bold;"><span>الصافي:</span><b style="direction: ltr;">${finalTotal} EGP</b></div>
            <div style="display: flex; justify-content: space-between;"><span>المدفوع:</span><b style="direction: ltr;">${paidAmount} EGP</b></div>
            <div style="display: flex; justify-content: space-between;"><span>المتبقي:</span><b style="direction: ltr;">${remainingDebt} EGP</b></div>
        `;
    }

    const tbody = document.getElementById('prevTableBody');
    tbody.innerHTML = '';
    currentCart.forEach((item, idx) => {
        tbody.innerHTML += `
            <tr>
                <td style="padding: 6px 8px; border: 1px solid #000; text-align: center;">${idx + 1}</td>
                <td style="padding: 6px 8px; border: 1px solid #000; direction: ltr;">${item.code}</td>
                <td style="padding: 6px 8px; border: 1px solid #000;">${item.nameAr}</td>
                <td style="padding: 6px 8px; border: 1px solid #000; text-align: center;">${item.qty}</td>
                <td style="padding: 6px 8px; border: 1px solid #000; text-align: center;">${Math.round(item.sellPrice)}</td>
                <td style="padding: 6px 8px; border: 1px solid #000; text-align: center; font-weight: bold;">${Math.round(item.qty * item.sellPrice)}</td>
            </tr>
        `;
    });
    document.getElementById('previewModal').style.display = 'flex';
}

function closeInvoicePreview() { document.getElementById('previewModal').style.display = 'none'; }

function triggerPDFPrint() { 
    window.print(); 
}

async function saveNativePDFInvoiceFile(invNumOverride) {
    if (currentCart.length === 0) return;
    const customer = document.getElementById('customerName').value.trim() || "عميل نقدي";
    const safeCustomer = customer.replace(/[\/\\?%*:|"<>]/g, '_').trim();
    const invNumber = invNumOverride || document.getElementById('salesInvNumber').value;
    const currentDate = new Date().toISOString().split('T')[0];
    
    const defaultFileName = `فاتورة_${invNumber}_${safeCustomer}_${currentDate}.pdf`;
    
    let subTotal = 0;
    currentCart.forEach(i => subTotal += Math.round(i.qty * i.sellPrice));
    const discount = parseCleanNum(document.getElementById('discountInput').value);
    const paidAmount = parseCleanNum(document.getElementById('paidAmountInput').value);
    const finalTotal = Math.max(0, subTotal - discount);
    const remainingDebt = Math.max(0, finalTotal - paidAmount);

    const htmlContent = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head><meta charset="UTF-8"><title>${defaultFileName}</title></head>
    <body style="font-family: Arial, sans-serif; padding: 20px; background: #fff; color: #000; direction: rtl; font-size: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 15px;">
            <div>
                <h1 style="color: #000; font-size: 1.2rem; margin: 0 0 3px 0;">MEZA GROUP</h1>
                <p style="color: #000; font-size: 1.3rem; margin: 0; font-weight: bold;">ميزا ستور</p>
            </div>
            <div style="text-align: left;">
                <h3 style="color: #000; font-size: 1.2rem; margin: 0 0 3px 0; font-weight: bold;">فاتورة مبيعات</h3>
                <p style="font-size: 0.9rem; margin: 0; direction: ltr;"><b>رقم الفاتورة:</b> ${invNumber}</p>
                <p style="font-size: 0.9rem; margin: 0;"><b>التاريخ:</b> ${currentDate}</p>
            </div>
        </div>

        <div style="background: #fff; padding: 10px 12px; border-radius: 4px; margin-bottom: 15px; border: 1px solid #000; display: flex; justify-content: space-between; font-weight: bold;">
            <div><b>اسم العميل:</b> ${customer}</div>
            <div><b>حالة الفاتورة:</b> <span style="font-weight: bold; color: #000;">معتمدة</span></div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 11px;">
            <thead>
                <tr style="background: #f1f5f9; color: #000; border-bottom: 2px solid #000;">
                    <th style="padding: 8px; border: 1px solid #000; text-align: center; width: 35px; font-weight: bold;">م</th>
                    <th style="padding: 8px; border: 1px solid #000; text-align: right; font-weight: bold;">كود الصنف</th>
                    <th style="padding: 8px; border: 1px solid #000; text-align: right; font-weight: bold;">اسم الصنف</th>
                    <th style="padding: 8px; border: 1px solid #000; text-align: center; font-weight: bold;">الكمية</th>
                    <th style="padding: 8px; border: 1px solid #000; text-align: center; font-weight: bold;">السعر</th>
                    <th style="padding: 8px; border: 1px solid #000; text-align: center; font-weight: bold;">الإجمالي</th>
                </tr>
            </thead>
            <tbody>
                ${currentCart.map((item, idx) => `
                    <tr>
                        <td style="padding: 6px 8px; border: 1px solid #000; text-align: center;">${idx + 1}</td>
                        <td style="padding: 6px 8px; border: 1px solid #000; direction: ltr;">${item.code}</td>
                        <td style="padding: 6px 8px; border: 1px solid #000;">${item.nameAr}</td>
                        <td style="padding: 6px 8px; border: 1px solid #000; text-align: center;">${item.qty}</td>
                        <td style="padding: 6px 8px; border: 1px solid #000; text-align: center;">${Math.round(item.sellPrice)}</td>
                        <td style="padding: 6px 8px; border: 1px solid #000; text-align: center; font-weight: bold;">${Math.round(item.qty * item.sellPrice)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div style="display: flex; justify-content: flex-end; margin-bottom: 20px;">
            <div style="width: 260px; background: #fff; border: 1px solid #000; border-radius: 4px; padding: 10px; display: flex; flex-direction: column; gap: 5px; font-size: 11px;">
                <div style="display: flex; justify-content: space-between;"><span>الإجمالي:</span><b style="direction: ltr;">${subTotal} EGP</b></div>
                <div style="display: flex; justify-content: space-between;"><span>الخصم:</span><b style="direction: ltr;">${discount} EGP</b></div>
                <div style="display: flex; justify-content: space-between; font-weight: bold;"><span>الصافي:</span><b style="direction: ltr;">${finalTotal} EGP</b></div>
                <div style="display: flex; justify-content: space-between;"><span>المدفوع:</span><b style="direction: ltr;">${paidAmount} EGP</b></div>
                <div style="display: flex; justify-content: space-between;"><span>المتبقي:</span><b style="direction: ltr;">${remainingDebt} EGP</b></div>
            </div>
        </div>

        <div style="text-align: center; border-top: 1px solid #000; padding-top: 10px; color: #000; font-size: 0.8rem;">
            ميزا ستور - إدارة المخازن والمبيعات
        </div>
    </body>
    </html>`;

    if (window.pywebview && window.pywebview.api) {
        const res = await window.pywebview.api.save_invoice_dialog(defaultFileName, htmlContent);
        if (res && res.status === 'success') {
            console.log("تم الحفظ بنجاح في: " + res.path);
        }
    } else {
        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = defaultFileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

async function saveAsPendingInvoice() {
    if (currentCart.length === 0) { alert("السلة فارغة!"); return; }
    const customer = document.getElementById('customerName').value.trim() || "عميل نقدي";
    if (!systemDB.pendingSales) systemDB.pendingSales = [];
    let subTotal = 0; currentCart.forEach(i => subTotal += Math.round(i.qty * i.sellPrice));
    
    let pendingNumber = "";
    let targetId = "";

    if (activePendingEditId) {
        const existing = systemDB.pendingSales.find(p => p.id === activePendingEditId);
        if (existing) {
            existing.customer = customer;
            existing.items = JSON.parse(JSON.stringify(currentCart));
            existing.totalAmount = subTotal;
            pendingNumber = existing.pendingNumber;
            targetId = existing.id;
        }
    }
    
    if (!pendingNumber) {
        let nextPENDNum = 101;
        if (systemDB.pendingSales.length > 0) {
            const numbers = systemDB.pendingSales.map(p => {
                const match = p.pendingNumber ? p.pendingNumber.match(/\d+/) : null;
                return match ? parseInt(match[0]) : 100;
            });
            nextPENDNum = Math.max(...numbers) + 1;
        }
        pendingNumber = "PEND-" + nextPENDNum;
        targetId = Date.now().toString();
        systemDB.pendingSales.push({
            id: targetId,
            pendingNumber: pendingNumber,
            date: new Date().toISOString().split('T')[0],
            customer: customer,
            items: JSON.parse(JSON.stringify(currentCart)),
            totalAmount: subTotal,
            type: 'معلقة'
        });
    }

    saveSystemDB();
    clearPOSDraft();
    await saveNativePDFInvoiceFile(pendingNumber);

    alert(`✅ تم حفظ الفاتورة المعلقة (${pendingNumber}) بنجاح بصيغة PDF!`);
    window.location.href = 'sales_history.html?tab=pending';
}

function processInvoiceSave(willPrintNow = false) {
    if (currentCart.length === 0) { alert("السلة فارغة!"); return null; }
    const customer = document.getElementById('customerName').value.trim() || "عميل نقدي";
    
    let invNumber = document.getElementById('salesInvNumber').value;
    if (!invNumber || invNumber.startsWith('PEND-')) {
        let nextSALNum = 101;
        if (systemDB.sales && systemDB.sales.length > 0) {
            const numbers = systemDB.sales.map(s => {
                const match = s.invNumber ? s.invNumber.match(/\d+/) : null;
                return match ? parseInt(match[0]) : 100;
            });
            nextSALNum = Math.max(...numbers) + 1;
        }
        invNumber = "SAL-" + nextSALNum;
    }

    const discount = parseCleanNum(document.getElementById('discountInput').value);
    let subTotal = 0; let totalProfit = 0;
    currentCart.forEach(item => {
        subTotal += Math.round(item.qty * item.sellPrice);
        totalProfit += Math.round((item.sellPrice - item.unitCost) * item.qty);
    });
    const finalTotal = Math.max(0, subTotal - discount);
    const paidAmount = parseCleanNum(document.getElementById('paidAmountInput').value);
    const remainingDebt = Math.max(0, finalTotal - paidAmount);

    const urlParams = new URLSearchParams(window.location.search);
    const editInvNum = urlParams.get('edit');

    if (!systemDB.sales) systemDB.sales = [];

    let targetSale = null;
    let oldSaleSnapshot = null; // 1. حفظ نسخة الفاتورة قبل التعديل للمقارنة

    if (editInvNum) {
        targetSale = systemDB.sales.find(s => s.invNumber === editInvNum);
        if (targetSale) {
            oldSaleSnapshot = JSON.parse(JSON.stringify(targetSale));
        }
    }

    if (targetSale) {
        targetSale.customer = customer;
        targetSale.items = JSON.parse(JSON.stringify(currentCart));
        targetSale.subTotal = subTotal;
        targetSale.discount = discount;
        targetSale.totalAmount = finalTotal;
        targetSale.paidAmount = paidAmount;
        targetSale.remainingDebt = remainingDebt;
        targetSale.totalProfit = Math.max(0, totalProfit - discount);

        // 2. تسجيل التعديل في السجل السري بنفس آلية النظام القديم تماماً
        if (typeof logSecretInvoiceEvent === 'function') {
            logSecretInvoiceEvent(
                `✏️ تعديل فاتورة رسمية (${targetSale.invNumber})`,
                `تم تعديل الفاتورة رقم (${targetSale.invNumber}) للعميل (${customer})`,
                finalTotal - (oldSaleSnapshot ? oldSaleSnapshot.totalAmount : 0),
                oldSaleSnapshot,
                targetSale,
                false
            );
        }
    } else {
        targetSale = {
            id: Date.now().toString(),
            invNumber: invNumber,
            date: new Date().toISOString().split('T')[0],
            customer: customer,
            items: JSON.parse(JSON.stringify(currentCart)),
            subTotal: subTotal,
            discount: discount,
            totalAmount: finalTotal,
            paidAmount: paidAmount,
            remainingDebt: remainingDebt,
            totalProfit: Math.max(0, totalProfit - discount),
            type: 'معتمدة'
        };
        systemDB.sales.push(targetSale);
    }

    if (activePendingEditId && systemDB.pendingSales) {
        systemDB.pendingSales = systemDB.pendingSales.filter(p => p.id !== activePendingEditId);
    }

    saveSystemDB();
    clearPOSDraft();
    return targetSale;
}

async function saveAndPrintSalesInvoice() {
    const newSale = processInvoiceSave(true);
    if (!newSale) return;
    
    await saveNativePDFInvoiceFile(newSale.invNumber);

    alert(`✅ تم اعتماد حفظ الفاتورة (${newSale.invNumber}) وتصدير ملف الـ PDF بنجاح!`);
    resetSalesPageAfterSave();
}

function resetSalesPageAfterSave() {
    currentCart = [];
    document.getElementById('customerName').value = '';
    document.getElementById('discountInput').value = '0';
    document.getElementById('paidAmountInput').value = '0';
    isUserModifiedPaid = false;
    
    let nextSALNum = 101;
    if (systemDB.sales && systemDB.sales.length > 0) {
        const numbers = systemDB.sales.map(s => {
            const match = s.invNumber ? s.invNumber.match(/\d+/) : null;
            return match ? parseInt(match[0]) : 100;
        });
        nextSALNum = Math.max(...numbers) + 1;
    }
    document.getElementById('salesInvNumber').value = "SAL-" + nextSALNum;
    
    activePendingEditId = null;
    renderPOSCart();
    buildWarehouseStockList();
    checkCustomerDebt();
    document.getElementById('posSearchInput').focus();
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
        calcExpression = Number.isInteger(result) ? result.toString() : Math.round(result).toString();
        document.getElementById('calcScreen').innerText = calcExpression;
    } catch (e) { calcExpression = "Error"; document.getElementById('calcScreen').innerText = "Error"; }
}

// دالة مساعدة للتحقق من وجود العميل وإضافته تلقائياً إذا لم يكن موجوداً
function checkAndAutoAddCustomer(customerName) {
    if (!customerName || customerName.trim() === "" || customerName.trim() === "عميل نقدي") return;
    if (!systemDB.customers) systemDB.customers = [];
    const exists = systemDB.customers.some(c => c.name.trim().toLowerCase() === customerName.trim().toLowerCase());
    if (!exists) {
        systemDB.customers.push({
            id: Date.now().toString() + Math.floor(Math.random() * 1000),
            name: customerName.trim(),
            phone: "",
            address: ""
        });
        saveSystemDB();
    }
}