let currentEditingRowKey = null; 

function openDamagedModal() {
    const select = document.getElementById('damagedItemSelect');
    select.innerHTML = '<option value="">اختر الصنف من المخزن...</option>';
    globalInventoryList.forEach(item => {
        if (item.availableQty > 0) {
            select.innerHTML += `<option value="${item.code}">[${item.code}] ${item.nameAr} (متاح: ${item.availableQty})</option>`;
        }
    });
    document.getElementById('damagedQtyInput').value = '1';
    document.getElementById('damagedModal').style.display = 'flex';
}

function closeDamagedModal() {
    document.getElementById('damagedModal').style.display = 'none';
}

function saveDamagedItemRecord() {
    const code = document.getElementById('damagedItemSelect').value;
    const qty = parseFloat(document.getElementById('damagedQtyInput').value) || 0;

    if (!code) { alert("اختر الصنف التالف!"); return; }
    if (qty <= 0) { alert("أدخل كمية صحيحة!"); return; }

    const item = globalInventoryList.find(i => i.code.toLowerCase() === code.toLowerCase());
    if (!item) { alert("الصنف غير موجود!"); return; }

    if (qty > item.availableQty) {
        alert(`الكمية المراد إهلاكها (${qty}) أكبر من الرصيد المتاح (${item.availableQty})!`);
        return;
    }

    const totalDamagedCost = qty * item.unitCostEGP;

    if (!systemDB.damagedItems) systemDB.damagedItems = [];
    systemDB.damagedItems.push({
        code: item.code,
        nameAr: item.nameAr,
        qty: qty,
        unitCost: item.unitCostEGP,
        totalCost: totalDamagedCost,
        date: new Date().toISOString().split('T')[0]
    });

    saveSystemDB();
    closeDamagedModal();
    loadAndProcessInventory();

    alert(`✅ تم تسجيل الهالك بنجاح!\nالصنف: ${item.nameAr}\nالكمية المهلكة: ${qty}\nالقيمة الإجمالية للهالك المخصوم من الأرباح: ${totalDamagedCost.toFixed(2)} EGP`);
}

function openCustomerItemsModal() {
    const tbody = document.getElementById('customerItemsTableBody');
    tbody.innerHTML = '';

    let sortedList = globalInventoryList
        .filter(item => item.isKit || !item.isKitComponent)
        .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));

    if (sortedList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; padding: 30px; color: #64748b;">لا توجد أصناف مضافة في المخزن حالياً.</td></tr>`;
    } else {
        sortedList.forEach((item, idx) => {
            tbody.innerHTML += `
                <tr>
                    <td style="border: 1px solid #cbd5e1; text-align: center; font-weight: bold; direction: ltr; padding: 10px;">${idx + 1}</td>
                    <td style="border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7; direction: ltr; text-align: right; padding: 10px;">${item.code}</td>
                    <td style="border: 1px solid #cbd5e1; text-align: right; font-weight: 600; color: #0f172a; padding: 10px;">${item.nameAr}</td>
                </tr>
            `;
        });
    }
    document.getElementById('customerItemsModal').style.display = 'flex';
}

function closeCustomerItemsModal() {
    document.getElementById('customerItemsModal').style.display = 'none';
}

function openAuditModal() {
    const tbody = document.getElementById('auditTableBody');
    tbody.innerHTML = '';
    document.getElementById('auditDateDisplay').innerText = "تاريخ الجرد: " + new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

    let sortedList = [...globalInventoryList].sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
    let activeItems = sortedList.filter(i => i.availableQty > 0);
    let zeroItems = sortedList.filter(i => i.availableQty <= 0);
    let finalAuditList = [...activeItems, ...zeroItems];

    if (finalAuditList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 30px; color: var(--text-secondary);">لا توجد أصناف مسجلة في المخزن.</td></tr>`;
    } else {
        finalAuditList.forEach((item, idx) => {
            const soldQty = item.initialQty - item.availableQty;
            const isZero = item.availableQty <= 0;
            tbody.innerHTML += `
                <tr style="${isZero ? 'opacity: 0.5;' : ''}">
                    <td style="border: 1px solid rgba(255,255,255,0.2); direction: ltr; text-align: right;">${idx + 1}</td>
                    <td style="border: 1px solid rgba(255,255,255,0.2); font-weight: bold; color: #38bdf8; direction: ltr; text-align: right;">${item.code}</td>
                    <td style="border: 1px solid rgba(255,255,255,0.2);"><b>${item.nameAr}</b> <span style="color: var(--text-secondary); font-size: 0.8rem; direction: ltr; display: inline-block;">(${item.nameEn})</span></td>
                    <td style="border: 1px solid rgba(255,255,255,0.2); direction: ltr; text-align: center;">${item.initialQty.toLocaleString('en-US')}</td>
                    <td style="border: 1px solid rgba(255,255,255,0.2); direction: ltr; text-align: center;">${soldQty > 0 ? soldQty.toLocaleString('en-US') : '0'}</td>
                    <td style="border: 1px solid rgba(255,255,255,0.2); direction: ltr; text-align: center; font-weight: bold; color: ${isZero ? 'var(--danger)' : 'var(--accent)'};">
                        ${item.availableQty.toLocaleString('en-US')} ${isZero ? '(منتهي)' : ''}
                    </td>
                </tr>
            `;
        });
    }
    document.getElementById('inventoryAuditModal').style.display = 'flex';
}

function closeAuditModal() {
    document.getElementById('inventoryAuditModal').style.display = 'none';
}

function openKitModal() {
    document.getElementById('kitCodeInput').value = 'KIT-' + Math.floor(100 + Math.random() * 900);
    document.getElementById('kitNameArInput').value = '';
    document.getElementById('kitQtyInput').value = '1';
    document.getElementById('kitSellPriceInput').value = '';
    document.getElementById('kitComponentsList').innerHTML = '';
    addKitComponentRow();
    document.getElementById('kitModal').style.display = 'flex';
}

function closeKitModal() {
    document.getElementById('kitModal').style.display = 'none';
}

function addKitComponentRow() {
    const container = document.getElementById('kitComponentsList');
    const rowDiv = document.createElement('div');
    rowDiv.style.cssText = 'display: grid; grid-template-columns: 2fr 1fr auto; gap: 10px; align-items: center; background: rgba(0,0,0,0.2); padding: 8px; border-radius: 8px;';
    
    let optionsHtml = '<option value="">اختر الصنف الفرعي...</option>';
    globalInventoryList.filter(i => !i.isKit).forEach(item => {
        optionsHtml += `<option value="${item.code}">[${item.code}] ${item.nameAr} (متاح: ${item.availableQty})</option>`;
    });

    rowDiv.innerHTML = `
        <select class="kit-comp-select" style="background: #0f172a; color: #fff; border: 1px solid rgba(255,255,255,0.1); padding: 8px; border-radius: 6px; outline: none;">
            ${optionsHtml}
        </select>
        <input type="number" class="kit-comp-qty" value="1" min="0.1" step="any" placeholder="الكمية" style="margin-top: 0; text-align: center; direction: ltr;">
        <button class="btn btn-danger" style="padding: 8px 10px;" onclick="this.parentElement.remove()"><i class="fas fa-trash"></i></button>
    `;
    container.appendChild(rowDiv);
}

function saveNewKitItem() {
    const code = document.getElementById('kitCodeInput').value.trim();
    const nameAr = document.getElementById('kitNameArInput').value.trim();
    const qty = parseFloat(document.getElementById('kitQtyInput').value) || 1;
    const customSellPrice = parseFloat(document.getElementById('kitSellPriceInput').value);

    if (!code || !nameAr) { alert("أدخل كود المجموعة واسمها بالعربي!"); return; }

    const rows = document.querySelectorAll('#kitComponentsList > div');
    let components = [];
    rows.forEach(row => {
        const select = row.querySelector('.kit-comp-select');
        const qtyInput = row.querySelector('.kit-comp-qty');
        if (select.value && qtyInput.value) {
            const compItem = globalInventoryList.find(i => i.code === select.value);
            components.push({
                code: select.value,
                nameAr: compItem ? compItem.nameAr : '',
                qtyPerKit: parseFloat(qtyInput.value) || 1
            });
        }
    });

    if (components.length === 0) { alert("اختر صنفاً فرعياً واحد على الأقل!"); return; }

    if (!systemDB.kits) systemDB.kits = [];
    systemDB.kits.push({ id: Date.now().toString(), date: new Date().toISOString().split('T')[0], code: code, nameAr: nameAr, qty: qty, components: components });
    saveSystemDB();

    if (!isNaN(customSellPrice)) {
        if (!systemDB.customSellPrices) systemDB.customSellPrices = {};
        systemDB.customSellPrices[code.toUpperCase() + "_" + nameAr] = customSellPrice;
        saveSystemDB();
    }

    closeKitModal();
    loadAndProcessInventory();
    alert("تم إنشاء الصنف المجمع وإضافته للمخزن بنجاح!");
}

function openEditKitNameModal() {
    loadSystemDB();
    const selectEl = document.getElementById('kitSelectDropdown');
    selectEl.innerHTML = '';

    if (!systemDB.kits || systemDB.kits.length === 0) {
        alert("⚠️ لا توجد أصناف مجمعة (Kits) مسجلة في النظام حالياً.");
        return;
    }

    systemDB.kits.forEach((kit, idx) => {
        let opt = document.createElement('option');
        opt.value = idx;
        opt.text = `كود: [${kit.code || '-'}] — ${kit.nameAr}`;
        selectEl.appendChild(opt);
    });

    document.getElementById('newKitNameArInput').value = systemDB.kits[0].nameAr || '';
    document.getElementById('editKitModal').style.display = 'flex';
}

function closeEditKitModal() {
    document.getElementById('editKitModal').style.display = 'none';
}

function onKitSelectedForEdit() {
    const idx = document.getElementById('kitSelectDropdown').value;
    if (systemDB.kits && systemDB.kits[idx]) {
        document.getElementById('newKitNameArInput').value = systemDB.kits[idx].nameAr || '';
    }
}

function saveKitNameChanges() {
    const idx = document.getElementById('kitSelectDropdown').value;
    const newName = document.getElementById('newKitNameArInput').value.trim();

    if (!newName) {
        alert("⚠️ يجب إدخال اسم صحيح للصنف المجمع!");
        return;
    }

    if (systemDB.kits && systemDB.kits[idx]) {
        const oldName = systemDB.kits[idx].nameAr;
        const kitCodeKey = (systemDB.kits[idx].code || '').trim().toUpperCase();
        
        const oldRowKey = kitCodeKey + "_" + oldName;
        const newRowKey = kitCodeKey + "_" + newName;
        if (systemDB.customSellPrices && systemDB.customSellPrices[oldRowKey] !== undefined) {
            systemDB.customSellPrices[newRowKey] = systemDB.customSellPrices[oldRowKey];
            delete systemDB.customSellPrices[oldRowKey];
        }

        systemDB.kits[idx].nameAr = newName;
        saveSystemDB();
        
        alert(`✅ تم تعديل اسم الصنف المجمع بنجاح من (${oldName}) إلى (${newName})!`);
        closeEditKitModal();
        loadAndProcessInventory();
    }
}

function openMovementModal(rowKey) {
    const item = globalInventoryList.find(i => i.rowKey === rowKey);
    if (!item) return;

    document.getElementById('movementItemName').innerText = `${item.nameAr} (${item.nameEn})`;
    document.getElementById('movementItemCode').innerText = item.code;
    document.getElementById('movementInitialQty').innerText = item.initialQty;
    document.getElementById('movementCurrentQty').innerText = item.availableQty;

    const tbody = document.getElementById('movementTableBody');
    tbody.innerHTML = '';
    let runningBalance = 0;

    item.movements.forEach(mov => {
        if (mov.isIncoming) runningBalance += mov.qty;
        else runningBalance -= mov.qty;

        tbody.innerHTML += `
            <tr>
                <td><span style="color: ${mov.isIncoming ? 'var(--accent)' : 'var(--danger)'}; font-weight: bold;">${mov.type}</span></td>
                <td style="color: var(--text-secondary);">${mov.date}</td>
                <td style="color: var(--blue-accent); font-weight: bold;">${mov.invNumber}</td>
                <td><b>${mov.party}</b></td>
                <td style="color: ${mov.isIncoming ? 'var(--accent)' : 'var(--danger)'}; font-weight: bold; direction: ltr; text-align: right;">${mov.isIncoming ? '+' : '-'}${mov.qty}</td>
                <td style="font-weight: bold; color: #fff; direction: ltr; text-align: right;">${runningBalance}</td>
            </tr>
        `;
    });
    document.getElementById('itemMovementModal').style.display = 'flex';
}

function closeMovementModal() {
    document.getElementById('itemMovementModal').style.display = 'none';
}

function openEditPriceModal(rowKey, nameAr, currentPrice, priceUSD, unitCostEGP) {
    currentEditingRowKey = rowKey;
    document.getElementById('editItemNameDisplay').innerText = `الصنف: ${nameAr}`;
    document.getElementById('customSellPriceInput').value = currentPrice;

    document.getElementById('modalInfoBuyUSD').innerText = (priceUSD || 0).toFixed(2) + " $";
    document.getElementById('modalInfoCostEGP').innerText = (unitCostEGP || 0).toFixed(2) + " ج.م";

    document.getElementById('editPriceModal').style.display = 'flex';
    setTimeout(() => {
        const inp = document.getElementById('customSellPriceInput');
        if (inp) { inp.focus(); inp.select(); }
    }, 50);
}

function closeEditModal() {
    document.getElementById('editPriceModal').style.display = 'none';
    currentEditingRowKey = null;
}

function saveCustomSellPrice() {
    const newPrice = parseFloat(parseFloat(document.getElementById('customSellPriceInput').value).toFixed(2)) || 0;
    if (currentEditingRowKey !== null) {
        const item = globalInventoryList.find(i => i.rowKey === currentEditingRowKey);
        if (item) {
            const unitCost = item.unitCostEGP || 0;
            if (newPrice <= unitCost) {
                const confirmed = confirm(`⚠️ تحذير: سعر البيع المدخل (${newPrice} ج.م) أقل من أو يساوي تكلفة الصنف الحقيقية (${unitCost.toFixed(2)} ج.م)، مما يعني وجود خسارة أو عدم وجود ربح!\n\nهل تريد الاستمرار وحفظ السعر رغم ذلك؟`);
                if (!confirmed) return;
            }
        }

        if (!systemDB.customSellPrices) systemDB.customSellPrices = {};
        systemDB.customSellPrices[currentEditingRowKey] = newPrice;
        saveSystemDB();
        closeEditModal();
        loadAndProcessInventory();
    }
}

function deleteInventoryItem(code) {
    if (confirm(`هل أنت متأكد من حذف الصنف ذو الكود (${code}) من جميع الفواتير والمخزن؟ ❌`)) {
        systemDB.invoices.forEach(inv => {
            inv.items = inv.items.filter(item => ((item.code || item.itemCode) || '').trim().toUpperCase() !== code.trim().toUpperCase());
        });
        if (systemDB.kits) {
            systemDB.kits = systemDB.kits.filter(kit => (kit.code || '').trim().toUpperCase() !== code.trim().toUpperCase());
        }
        saveSystemDB();
        loadAndProcessInventory();
    }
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