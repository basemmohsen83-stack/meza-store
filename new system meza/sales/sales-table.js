let currentCart = [];
let warehouseItemsStock = [];
let currentMatches = [];
let currentHighlightedIndex = -1;

let customerMatches = [];
let customerHighlightedIndex = -1;

let selectedItemForModal = null;
let editingCartIndex = null;
let activePendingEditId = null; 
const POS_DRAFT_KEY = 'abohamoda_pos_active_draft';
let isUserModifiedPaid = false; 

function parseCleanNum(val) {
    if (!val && val !== 0) return 0;
    return Math.round(parseFloat(val.toString().replace(/,/g, '.').trim()) || 0);
}

function savePOSDraft() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('edit') || urlParams.has('editPending')) return;
    const draft = {
        customer: document.getElementById('customerName').value,
        discount: document.getElementById('discountInput').value,
        paidAmount: document.getElementById('paidAmountInput').value,
        cart: currentCart
    };
    localStorage.setItem(POS_DRAFT_KEY, JSON.stringify(draft));
}

function loadPOSDraft() {
    const saved = localStorage.getItem(POS_DRAFT_KEY);
    if (!saved) return false;
    try {
        const draft = JSON.parse(saved);
        if (draft) {
            document.getElementById('customerName').value = draft.customer || '';
            document.getElementById('discountInput').value = draft.discount || '0';
            document.getElementById('paidAmountInput').value = draft.paidAmount !== undefined ? Math.round(draft.paidAmount) : '0';
            if (draft.paidAmount !== undefined && draft.paidAmount !== '') isUserModifiedPaid = true;
            currentCart = Array.isArray(draft.cart) ? draft.cart : [];
            checkCustomerDebt();
            return true;
        }
    } catch (e) { console.error(e); }
    return false;
}

function clearPOSDraft() { localStorage.removeItem(POS_DRAFT_KEY); }

function clearDraftAndReset() {
    if (currentCart.length > 0 && !confirm("هل تريد تفريغ الفاتورة الحالية ومسح المسودة؟")) return;
    clearPOSDraft();
    isUserModifiedPaid = false;
    resetSalesPageAfterSave();
}

function cancelEditMode() {
    if (confirm("هل تريد إلغاء التعديل والرجوع لفاتورة جديدة؟")) {
        window.location.href = 'sales.html';
    }
}

window.onload = function() {
    loadSystemDB();
    buildWarehouseStockList();
    setupKeyboardNavigation();

    const urlParams = new URLSearchParams(window.location.search);
    const editInvNum = urlParams.get('edit');
    const editPendingId = urlParams.get('editPending');
    const cancelEditBtn = document.getElementById('cancelEditBtn');

    if (editPendingId && systemDB.pendingSales) {
        const pendingSale = systemDB.pendingSales.find(p => p.id === editPendingId);
        if (pendingSale) {
            activePendingEditId = pendingSale.id;
            document.getElementById('pageMainHeading').innerText = `تعديل / تأكيد فاتورة معلقة (${pendingSale.pendingNumber})`;
            document.getElementById('customerName').value = pendingSale.customer || '';
            document.getElementById('salesInvNumber').value = pendingSale.pendingNumber;
            document.getElementById('discountInput').value = Math.round(pendingSale.discount || 0);
            document.getElementById('paidAmountInput').value = 0;
            isUserModifiedPaid = true;
            if (pendingSale.items) currentCart = JSON.parse(JSON.stringify(pendingSale.items));
            renderPOSCart();
            if (cancelEditBtn) cancelEditBtn.style.display = 'inline-flex';
        }
    } else if (editInvNum && systemDB.sales) {
        const oldSale = systemDB.sales.find(s => s.invNumber === editInvNum);
        if (oldSale) {
            document.getElementById('pageMainHeading').innerText = `تعديل فاتورة رسمية (${oldSale.invNumber})`;
            document.getElementById('customerName').value = oldSale.customer || '';
            document.getElementById('salesInvNumber').value = oldSale.invNumber;
            document.getElementById('discountInput').value = Math.round(oldSale.discount || 0);
            document.getElementById('paidAmountInput').value = oldSale.paidAmount !== undefined ? Math.round(oldSale.paidAmount) : Math.round(oldSale.totalAmount);
            isUserModifiedPaid = true;
            if (oldSale.items) currentCart = JSON.parse(JSON.stringify(oldSale.items));
            renderPOSCart();
            if (cancelEditBtn) cancelEditBtn.style.display = 'inline-flex';
        }
    } else {
        if (document.getElementById('salesInvNumber') && systemDB.sales) {
            let nextSALNum = 101;
            if (systemDB.sales.length > 0) {
                const numbers = systemDB.sales.map(s => {
                    const match = s.invNumber ? s.invNumber.match(/\d+/) : null;
                    return match ? parseInt(match[0]) : 100;
                });
                nextSALNum = Math.max(...numbers) + 1;
            }
            document.getElementById('salesInvNumber').value = "SAL-" + nextSALNum;
        }
        if (loadPOSDraft()) renderPOSCart();
        if (cancelEditBtn) cancelEditBtn.style.display = 'none';
    }
    checkCustomerDebt();
    document.getElementById('posSearchInput').focus();
};

function checkCustomerDebt() {
    const custNameInput = document.getElementById('customerName').value.trim();
    const alertBox = document.getElementById('customerDebtAlertBox');
    if (!custNameInput || !systemDB) {
        alertBox.style.display = 'none';
        alertBox.innerText = '';
        return;
    }

    let totalSalesDebt = 0;
    let totalSalesAmount = 0;
    let totalPaidFromInvoices = 0;

    if (systemDB.sales) {
        systemDB.sales.forEach(sale => {
            if (sale.customer && sale.customer.trim().toLowerCase() === custNameInput.toLowerCase()) {
                totalSalesDebt += parseCleanNum(sale.remainingDebt);
                const invTotal = sale.totalAmount || 0;
                const invPaid = sale.paidAmount !== undefined ? sale.paidAmount : invTotal;
                totalSalesAmount += invTotal;
                totalPaidFromInvoices += invPaid;
            }
        });
    }

    let totalManualPayments = 0;
    if (systemDB.customers && systemDB.customerPayments) {
        const matchedCust = systemDB.customers.find(c => c.name.trim().toLowerCase() === custNameInput.toLowerCase());
        if (matchedCust && systemDB.customerPayments[matchedCust.id]) {
            systemDB.customerPayments[matchedCust.id].forEach(p => {
                totalManualPayments += (p.amount || 0);
            });
        }
    }

    const totalPaidAll = totalPaidFromInvoices + totalManualPayments;
    const netDebt = Math.max(0, totalSalesAmount - totalPaidAll);

    if (netDebt > 0) {
        alertBox.style.display = 'inline-block';
        alertBox.innerText = `⚠️ تنبيه: على العميل مديونية بقيمة ${netDebt.toLocaleString('en-US')} EGP`;
    } else {
        alertBox.style.display = 'none';
        alertBox.innerText = '';
    }
}

function setupKeyboardNavigation() {
    const searchInput = document.getElementById('posSearchInput');
    const customerInput = document.getElementById('customerName');
    const qtyInput = document.getElementById('modalItemQty');
    const priceInput = document.getElementById('modalItemPrice');

    searchInput.addEventListener('keydown', function(e) {
        const dropdown = document.getElementById('posSearchDropdown');
        const items = dropdown.querySelectorAll('.search-item');
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (items.length === 0) return;
            currentHighlightedIndex = (currentHighlightedIndex + 1) % items.length;
            updateDropdownHighlight(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (items.length === 0) return;
            currentHighlightedIndex = (currentHighlightedIndex - 1 + items.length) % items.length;
            updateDropdownHighlight(items);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (currentMatches.length > 0) {
                const targetIdx = currentHighlightedIndex >= 0 ? currentHighlightedIndex : 0;
                selectWarehouseItem(currentMatches[targetIdx]);
            }
        } else if (e.key === 'Escape') { dropdown.style.display = 'none'; currentHighlightedIndex = -1; }
    });

    customerInput.addEventListener('keydown', function(e) {
        const dropdown = document.getElementById('customerSearchDropdown');
        const items = dropdown.querySelectorAll('.search-item');
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (items.length === 0) return;
            customerHighlightedIndex = (customerHighlightedIndex + 1) % items.length;
            updateCustomerHighlight(items);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (items.length === 0) return;
            customerHighlightedIndex = (customerHighlightedIndex - 1 + items.length) % items.length;
            updateCustomerHighlight(items);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (customerMatches.length > 0) {
                const targetIdx = customerHighlightedIndex >= 0 ? customerHighlightedIndex : 0;
                selectCustomerItem(customerMatches[targetIdx]);
            }
        } else if (e.key === 'Escape') { dropdown.style.display = 'none'; customerHighlightedIndex = -1; }
    });

    qtyInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') { e.preventDefault(); priceInput.focus(); priceInput.select(); }
        else if (e.key === 'Escape') { e.preventDefault(); closeQtyModal(); }
    });

    priceInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') { e.preventDefault(); confirmAddToCart(); }
        else if (e.key === 'Escape') { e.preventDefault(); qtyInput.focus(); qtyInput.select(); }
    });
}

function updateDropdownHighlight(items) {
    items.forEach((el, idx) => {
        if (idx === currentHighlightedIndex) { el.classList.add('active-item'); el.scrollIntoView({ block: 'nearest' }); }
        else { el.classList.remove('active-item'); }
    });
}

function updateCustomerHighlight(items) {
    items.forEach((el, idx) => {
        if (idx === customerHighlightedIndex) { el.classList.add('active-item'); el.scrollIntoView({ block: 'nearest' }); }
        else { el.classList.remove('active-item'); }
    });
}

function buildWarehouseStockList() {
    let itemsMap = {};
    if (!systemDB.customSellPrices) systemDB.customSellPrices = {};

    const getAbsKey = typeof getItemUniqueKey === 'function' ? getItemUniqueKey : function(item) {
        const code = (item.code || item.itemCode || '').toString().trim().toUpperCase();
        const nameAr = (item.nameAr || item.name || '').toString().trim().toLowerCase();
        const nameEn = (item.nameEn || '').toString().trim().toLowerCase();
        return `${code}___${nameAr}___${nameEn}`;
    };

    if (systemDB.invoices && Array.isArray(systemDB.invoices)) {
        systemDB.invoices.forEach(inv => {
            if (!inv.postedToInventory) return;
            const rate = inv.usdRate || 50;
            const shippingEGP = (inv.shippingUSD || 0) * rate;
            const totalExpensesEGP = shippingEGP + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
            let totalGoodsValueEGP = 0;
            if (inv.items) {
                inv.items.forEach(item => { totalGoodsValueEGP += ((item.priceUSD || 0) * rate) * (item.qty || 0); });
            }
            if (inv.items) {
                inv.items.forEach(item => {
                    const qty = parseCleanNum(item.qty);
                    if (qty <= 0) return;
                    let rawCode = (item.code || item.itemCode || '').trim();
                    let nameAr = (item.nameAr || item.name || '').trim();
                    let nameEn = (item.nameEn || '-').trim();
                    const mapKey = getAbsKey({ code: rawCode, nameAr: nameAr, nameEn: nameEn });
                    const codeKey = rawCode ? rawCode.toUpperCase() : 'NO-CODE';
                    const rowKey = codeKey + "_" + nameAr;
                    const baseEGP = (item.priceUSD || 0) * rate;
                    const rowGoodsValueEGP = baseEGP * qty;
                    let itemOverheadPerUnitEGP = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / qty : 0;
                    const unitCostEGP = baseEGP + itemOverheadPerUnitEGP;

                    if (!itemsMap[mapKey]) {
                        itemsMap[mapKey] = { uniqueKey: mapKey, code: rawCode || '-', codeKey: codeKey, rowKey: rowKey, nameAr: nameAr, nameEn: nameEn, initialQty: 0, actualWarehouseQty: 0, availableQty: 0, totalCostValue: 0 };
                    }
                    itemsMap[mapKey].initialQty += qty;
                    itemsMap[mapKey].actualWarehouseQty += qty;
                    itemsMap[mapKey].availableQty += qty;
                    itemsMap[mapKey].totalCostValue += (qty * unitCostEGP);
                });
            }
        });
    }

    if (systemDB.kits && Array.isArray(systemDB.kits)) {
        systemDB.kits.forEach((kit) => {
            const rawCode = (kit.code || '').trim();
            const nameAr = (kit.nameAr || '').trim();
            const nameEn = 'Kit Bundle';
            const mapKey = getAbsKey({ code: rawCode, nameAr: nameAr, nameEn: nameEn });
            const codeKey = rawCode ? rawCode.toUpperCase() : 'NO-CODE';
            const rowKey = codeKey + "_" + nameAr;
            let calculatedUnitCost = 0;
            if (kit.components) {
                kit.components.forEach(comp => {
                    const compCodeLower = (comp.code || '').trim().toLowerCase();
                    const compNameLower = (comp.nameAr || '').trim().toLowerCase();
                    let foundSubKey = Object.keys(itemsMap).find(k => {
                        let item = itemsMap[k];
                        return (compCodeLower && item.code.toLowerCase() === compCodeLower) || (compNameLower && item.nameAr.trim().toLowerCase() === compNameLower);
                    });
                    if (foundSubKey && itemsMap[foundSubKey]) {
                        let subCost = itemsMap[foundSubKey].initialQty > 0 ? (itemsMap[foundSubKey].totalCostValue / itemsMap[foundSubKey].initialQty) : 0;
                        calculatedUnitCost += subCost * comp.qtyPerKit;
                    }
                });
            }
            const kitQty = parseCleanNum(kit.qty) || 1;
            if (!itemsMap[mapKey]) {
                itemsMap[mapKey] = { uniqueKey: mapKey, code: rawCode || '-', codeKey: codeKey, rowKey: rowKey, nameAr: nameAr, nameEn: nameEn, initialQty: 0, actualWarehouseQty: 0, availableQty: 0, totalCostValue: 0 };
            }
            itemsMap[mapKey].initialQty += kitQty;
            itemsMap[mapKey].actualWarehouseQty += kitQty;
            itemsMap[mapKey].availableQty += kitQty;
            itemsMap[mapKey].totalCostValue += (kitQty * calculatedUnitCost);
        });
    }

    if (systemDB.sales && Array.isArray(systemDB.sales)) {
        const urlParams = new URLSearchParams(window.location.search);
        const editInvNum = urlParams.get('edit');
        systemDB.sales.forEach(sale => {
            if (editInvNum === sale.invNumber) return;
            if (sale.items) {
                sale.items.forEach(sItem => {
                    const soldKey = getAbsKey(sItem);
                    let targetKey = Object.keys(itemsMap).find(k => k === soldKey);
                    if (!targetKey && sItem.code) targetKey = Object.keys(itemsMap).find(k => itemsMap[k].code.toLowerCase() === sItem.code.trim().toLowerCase());
                    if (!targetKey && sItem.nameAr) targetKey = Object.keys(itemsMap).find(k => itemsMap[k].nameAr.toLowerCase() === sItem.nameAr.trim().toLowerCase());
                    if (targetKey && itemsMap[targetKey]) {
                        itemsMap[targetKey].actualWarehouseQty = Math.max(0, itemsMap[targetKey].actualWarehouseQty - parseCleanNum(sItem.qty));
                        itemsMap[targetKey].availableQty = itemsMap[targetKey].actualWarehouseQty;
                    }
                });
            }
        });
    }

    currentCart.forEach(cItem => {
        const cartKey = getAbsKey(cItem);
        let targetKey = Object.keys(itemsMap).find(k => k === cartKey);
        if (!targetKey && cItem.code) targetKey = Object.keys(itemsMap).find(k => itemsMap[k].code.toLowerCase() === cItem.code.trim().toLowerCase());
        if (targetKey && itemsMap[targetKey]) {
            const totalCartQtyOfThisItem = currentCart.reduce((sum, ci) => getAbsKey(ci) === itemsMap[targetKey].uniqueKey ? sum + ci.qty : sum, 0);
            itemsMap[targetKey].availableQty = Math.max(0, itemsMap[targetKey].actualWarehouseQty - totalCartQtyOfThisItem);
        }
    });

    warehouseItemsStock = Object.values(itemsMap).map(item => {
        const avgUnitCost = item.initialQty > 0 ? (item.totalCostValue / item.initialQty) : 0;
        let savedSellPrice = undefined;
        if (systemDB.customSellPrices) {
            if (systemDB.customSellPrices[item.rowKey] !== undefined) savedSellPrice = systemDB.customSellPrices[item.rowKey];
            else if (systemDB.customSellPrices[item.uniqueKey] !== undefined) savedSellPrice = systemDB.customSellPrices[item.uniqueKey];
        }
        const finalSellPrice = savedSellPrice !== undefined ? Math.round(parseFloat(savedSellPrice)) : Math.round(avgUnitCost * 1.25);
        return { uniqueKey: item.uniqueKey, code: item.code, codeKey: item.codeKey, rowKey: item.rowKey, nameAr: item.nameAr, nameEn: item.nameEn, sellPrice: finalSellPrice, unitCost: avgUnitCost, initialQty: item.initialQty, actualWarehouseQty: item.actualWarehouseQty, availableQty: item.availableQty };
    });
}

function executeWarehouseSearch() {
    buildWarehouseStockList();
    const inputEl = document.getElementById('posSearchInput');
    const query = inputEl && inputEl.value ? inputEl.value.toString().toLowerCase().trim() : '';
    const dropdown = document.getElementById('posSearchDropdown');
    dropdown.innerHTML = '';
    currentHighlightedIndex = -1;
    currentMatches = [];

    if (query.length < 1) { dropdown.style.display = 'none'; return; }
    currentMatches = warehouseItemsStock.filter(item => {
        const codeStr = item.code ? item.code.toLowerCase() : '';
        const nameArStr = item.nameAr ? item.nameAr.toLowerCase() : '';
        const nameEnStr = item.nameEn ? item.nameEn.toLowerCase() : '';
        return codeStr.includes(query) || nameArStr.includes(query) || nameEnStr.includes(query);
    });

    if (currentMatches.length === 0) {
        dropdown.innerHTML = `<div style="padding: 10px; color: var(--text-secondary); text-align: center;">لا توجد أصناف مطابقة</div>`;
        dropdown.style.display = 'block';
        return;
    }

    currentMatches.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = 'search-item' + (idx === 0 ? ' active-item' : '');
        const qtyColor = item.availableQty > 0 ? 'var(--accent)' : 'var(--danger)';
        div.innerHTML = `
            <div><span style="color: #38bdf8; direction: ltr; display: inline-block;">[${item.code}]</span> <b>${item.nameAr}</b></div>
            <div style="color: ${qtyColor}; direction: ltr; font-weight: bold;">متاح: ${item.availableQty.toLocaleString('en-US')} | ${item.sellPrice.toLocaleString('en-US')} EGP</div>
        `;
        div.onclick = function() { selectWarehouseItem(item); };
        dropdown.appendChild(div);
    });
    currentHighlightedIndex = 0;
    dropdown.style.display = 'block';
}

function selectWarehouseItem(item) {
    buildWarehouseStockList();
    const freshItem = warehouseItemsStock.find(w => w.uniqueKey === item.uniqueKey) || item;
    document.getElementById('posSearchDropdown').style.display = 'none';
    document.getElementById('posSearchInput').value = '';

    const getAbsKey = typeof getItemUniqueKey === 'function' ? getItemUniqueKey : function(i) { return i.uniqueKey; };
    const existingIndex = currentCart.findIndex(c => getAbsKey(c) === freshItem.uniqueKey);
    if (existingIndex !== -1) {
        if (confirm(`⚠️ تنبيه: الصنف "${freshItem.nameAr}" موجود بالفعل في الفاتورة. هل تريد تعديله؟`)) editCartItem(existingIndex);
        return;
    }

    if (freshItem.availableQty <= 0) { alert(`عذراً، هذا الصنف نفذت كميته من المخزن!`); return; }
    selectedItemForModal = freshItem;
    editingCartIndex = null;
    document.getElementById('modalItemName').innerText = freshItem.nameAr;
    document.getElementById('modalItemQty').value = '1';
    document.getElementById('modalItemPrice').value = freshItem.sellPrice;
    document.getElementById('modalUnitCostInfo').innerText = `التكلفة: ${Math.round(freshItem.unitCost || 0).toLocaleString('en-US')} EGP`;
    document.getElementById('qtyModal').style.display = 'flex';
    updateLiveStockPreview();
    setTimeout(() => { document.getElementById('modalItemQty').focus(); document.getElementById('modalItemQty').select(); }, 30);
}

function editCartItem(index) {
    buildWarehouseStockList();
    const item = currentCart[index];
    const stockItem = warehouseItemsStock.find(w => w.uniqueKey === item.uniqueKey || w.code.toUpperCase() === item.code.toUpperCase());
    selectedItemForModal = stockItem ? { ...stockItem } : { ...item, actualWarehouseQty: item.qty, availableQty: 0 };
    editingCartIndex = index;
    document.getElementById('modalItemName').innerText = "تعديل: " + item.nameAr;
    document.getElementById('modalItemQty').value = item.qty;
    document.getElementById('modalItemPrice').value = Math.round(item.sellPrice);
    document.getElementById('modalUnitCostInfo').innerText = `التكلفة: ${Math.round(selectedItemForModal.unitCost || item.unitCost || 0).toLocaleString('en-US')} EGP`;
    document.getElementById('qtyModal').style.display = 'flex';
    updateLiveStockPreview();
    setTimeout(() => { document.getElementById('modalItemQty').focus(); document.getElementById('modalItemQty').select(); }, 30);
}

function updateLiveStockPreview() {
    if (!selectedItemForModal) return;
    const infoEl = document.getElementById('modalLiveStockInfo');
    const enteredQty = parseCleanNum(document.getElementById('modalItemQty').value);
    const maxAllowed = selectedItemForModal.actualWarehouseQty;

    const getAbsKey = typeof getItemUniqueKey === 'function' ? getItemUniqueKey : function(i) { return i.uniqueKey; };
    const otherRowsQty = currentCart.reduce((sum, item, idx) => {
        if (editingCartIndex !== null && idx === editingCartIndex) return sum;
        return getAbsKey(item) === selectedItemForModal.uniqueKey ? sum + item.qty : sum;
    }, 0);

    const totalRequested = otherRowsQty + enteredQty;
    const remainingInStock = maxAllowed - totalRequested;

    if (totalRequested > maxAllowed) {
        infoEl.style.color = 'var(--danger)';
        infoEl.innerText = `⚠️ الكمية المطلوبة (${totalRequested}) أكبر من الرصيد المتاح بالمخزن (${maxAllowed})!`;
    } else {
        infoEl.style.color = 'var(--accent)';
        infoEl.innerText = `المتبقي بالمخزن بعد الخصم: ${remainingInStock}`;
    }
}

function closeQtyModal() {
    document.getElementById('qtyModal').style.display = 'none';
    selectedItemForModal = null;
    editingCartIndex = null;
    document.getElementById('posSearchInput').focus();
}

function confirmAddToCart() {
    if (!selectedItemForModal) return;
    const qty = parseCleanNum(document.getElementById('modalItemQty').value);
    const customSellPrice = parseCleanNum(document.getElementById('modalItemPrice').value);
    if (qty <= 0) { alert("أدخل كمية صحيحة!"); return; }

    buildWarehouseStockList();
    const stockItem = warehouseItemsStock.find(w => w.uniqueKey === selectedItemForModal.uniqueKey);
    const actualWarehouseQty = stockItem ? stockItem.actualWarehouseQty : selectedItemForModal.actualWarehouseQty;

    const getAbsKey = typeof getItemUniqueKey === 'function' ? getItemUniqueKey : function(i) { return i.uniqueKey; };
    const otherRowsQty = currentCart.reduce((sum, item, idx) => {
        if (editingCartIndex !== null && idx === editingCartIndex) return sum;
        return getAbsKey(item) === selectedItemForModal.uniqueKey ? sum + item.qty : sum;
    }, 0);

    if ((otherRowsQty + qty) > actualWarehouseQty) {
        alert(`عذراً، الرصيد لا يكفي في المخزن!`);
        return;
    }

    if (editingCartIndex !== null) {
        currentCart[editingCartIndex].qty = qty;
        currentCart[editingCartIndex].sellPrice = customSellPrice;
    } else {
        currentCart.unshift({
            uniqueKey: selectedItemForModal.uniqueKey,
            code: selectedItemForModal.code,
            nameAr: selectedItemForModal.nameAr,
            nameEn: selectedItemForModal.nameEn || '',
            sellPrice: customSellPrice,
            unitCost: selectedItemForModal.unitCost,
            qty: qty,
            actualWarehouseQty: actualWarehouseQty
        });
    }
    closeQtyModal();
    renderPOSCart();
}

function onPaidAmountChange() {
    isUserModifiedPaid = true;
    renderPOSCart(false);
}

function renderPOSCart(resetPaidDefault = true) {
    const tbody = document.getElementById('posCartTableBody');
    tbody.innerHTML = '';
    if (currentCart.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-secondary); padding: 40px;">السلة فارغة.</td></tr>`;
        document.getElementById('finalTotalDisplay').innerText = "0";
        document.getElementById('remainingDisplayBox').value = "0";
        document.getElementById('totalProfitDisplay').innerText = "+0";
        if (resetPaidDefault) {
            document.getElementById('paidAmountInput').value = "0";
            isUserModifiedPaid = false;
        }
        savePOSDraft();
        return;
    }

    let subTotal = 0; let totalProfit = 0;
    const paidInputEl = document.getElementById('paidAmountInput');
    const getAbsKey = typeof getItemUniqueKey === 'function' ? getItemUniqueKey : function(i) { return i.uniqueKey; };

    currentCart.forEach((item, index) => {
        const rowTotal = Math.round(item.qty * item.sellPrice);
        subTotal += rowTotal;
        totalProfit += Math.round((item.sellPrice - item.unitCost) * item.qty);

        const stockItem = warehouseItemsStock.find(w => w.uniqueKey === item.uniqueKey);
        const maxW = stockItem ? stockItem.actualWarehouseQty : (item.actualWarehouseQty || 0);
        const currentItemTotalInCart = currentCart.reduce((s, ci, cidx) => (cidx !== index && getAbsKey(ci) === item.uniqueKey) ? s + ci.qty : s, 0);
        const remainingStore = maxW - currentItemTotalInCart - item.qty;
        const unitCostVal = Math.round(item.unitCost || 0);

        tbody.innerHTML += `
            <tr>
                <td style="direction: ltr; text-align: right;">${index + 1}</td>
                <td style="direction: ltr; text-align: right; color: #38bdf8; font-weight: bold;">${item.code}</td>
                <td>${item.nameAr}</td>
                <td style="direction: ltr; text-align: right; font-weight: bold;">
                    ${item.qty}
                    <div style="font-size: 0.72rem; color: var(--text-secondary); font-weight: normal; margin-top: 2px;">${remainingStore}</div>
                </td>
                <td style="direction: ltr; text-align: right;">
                    ${Math.round(item.sellPrice).toLocaleString('en-US')}
                    <div style="font-size: 0.72rem; color: var(--text-secondary); font-weight: normal; margin-top: 2px;">${unitCostVal.toLocaleString('en-US')}</div>
                </td>
                <td style="direction: ltr; text-align: right; font-weight: bold;">${rowTotal.toLocaleString('en-US')}</td>
                <td style="text-align: center;">
                    <button class="btn" style="width: auto; background: rgba(59, 130, 246, 0.2); color: #38bdf8; padding: 4px 8px;" onclick="editCartItem(${index})"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-danger" style="width: auto; padding: 4px 8px;" onclick="removeFromCart(${index})"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    });

    const discount = parseCleanNum(document.getElementById('discountInput').value);
    const finalTotal = Math.max(0, Math.round(subTotal - discount));

    if (!isUserModifiedPaid && resetPaidDefault) {
        paidInputEl.value = finalTotal;
    }

    const paidAmount = parseCleanNum(paidInputEl.value);
    const remainingDebt = Math.max(0, Math.round(finalTotal - paidAmount));

    document.getElementById('finalTotalDisplay').innerText = finalTotal.toLocaleString('en-US');
    document.getElementById('remainingDisplayBox').value = remainingDebt.toLocaleString('en-US');
    document.getElementById('totalProfitDisplay').innerText = "+" + Math.max(0, Math.round(totalProfit - discount)).toLocaleString('en-US');
    savePOSDraft();
}

function removeFromCart(index) { currentCart.splice(index, 1); renderPOSCart(); }

function filterCustomersSearch() {
    const query = document.getElementById('customerName').value.toLowerCase().trim();
    const dropdown = document.getElementById('customerSearchDropdown');
    dropdown.innerHTML = '';
    customerHighlightedIndex = -1;
    customerMatches = [];
    checkCustomerDebt();
    if (!systemDB.customers || query.length === 0) { dropdown.style.display = 'none'; return; }
    customerMatches = systemDB.customers.filter(c => c.name.toLowerCase().includes(query));
    if (customerMatches.length === 0) { dropdown.style.display = 'none'; return; }

    customerMatches.forEach((cust, idx) => {
        const div = document.createElement('div');
        div.className = 'search-item' + (idx === 0 ? ' active-item' : '');
        div.innerHTML = `<div><b>${cust.name}</b></div>`;
        div.onclick = function() { selectCustomerItem(cust); };
        dropdown.appendChild(div);
    });
    customerHighlightedIndex = 0;
    dropdown.style.display = 'block';
}

function selectCustomerItem(cust) {
    document.getElementById('customerName').value = cust.name;
    document.getElementById('customerSearchDropdown').style.display = 'none';
    checkCustomerDebt();
    savePOSDraft();
    document.getElementById('posSearchInput').focus();
}