let globalInventoryList = [];
let filteredInventoryList = [];
let selectedRowIndex = -1;

window.onload = function() {
    loadSystemDB();
    loadAndProcessInventory();
    setupGlobalKeyboardNavigation();
};

function setupGlobalKeyboardNavigation() {
    document.addEventListener('keydown', function(e) {
        const editModal = document.getElementById('editPriceModal');
        const kitModal = document.getElementById('kitModal');
        const editKitModal = document.getElementById('editKitModal');
        const auditModal = document.getElementById('inventoryAuditModal');
        const custModal = document.getElementById('customerItemsModal');
        const movModal = document.getElementById('itemMovementModal');
        const dmgModal = document.getElementById('damagedModal');
        const calcModal = document.getElementById('calcModal');

        if (e.key === 'Escape') {
            if (calcModal.style.display === 'flex') { closeCalculator(); return; }
            if (editModal.style.display === 'flex') { closeEditModal(); return; }
            if (kitModal.style.display === 'flex') { closeKitModal(); return; }
            if (editKitModal.style.display === 'flex') { closeEditKitModal(); return; }
            if (auditModal.style.display === 'flex') { closeAuditModal(); return; }
            if (custModal.style.display === 'flex') { closeCustomerItemsModal(); return; }
            if (movModal.style.display === 'flex') { closeMovementModal(); return; }
            if (dmgModal.style.display === 'flex') { closeDamagedModal(); return; }
        }

        if (editModal.style.display === 'flex' && e.key === 'Enter') {
            e.preventDefault();
            saveCustomSellPrice();
            return;
        }

        if (filteredInventoryList.length > 0 && editModal.style.display !== 'flex' && dmgModal.style.display !== 'flex' && editKitModal.style.display !== 'flex') {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedRowIndex = (selectedRowIndex + 1) % filteredInventoryList.length;
                highlightTableRow();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedRowIndex = (selectedRowIndex - 1 + filteredInventoryList.length) % filteredInventoryList.length;
                highlightTableRow();
            } else if (e.key === 'Enter' && selectedRowIndex >= 0) {
                e.preventDefault();
                const item = filteredInventoryList[selectedRowIndex];
                if (item) {
                    openEditPriceModal(item.rowKey, item.nameAr, item.sellPrice, item.priceUSD || 0, item.unitCostEGP || 0);
                }
            }
        }
    });
}

function highlightTableRow() {
    const tbody = document.getElementById('inventoryTableBody');
    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, idx) => {
        if (idx === selectedRowIndex) {
            row.classList.add('active-row');
            row.scrollIntoView({ block: 'nearest' });
        } else {
            row.classList.remove('active-row');
        }
    });
}

function toggleStatsPanel() {
    const container = document.getElementById('statsContainer');
    const chevron = document.getElementById('statsChevron');
    const icon = document.getElementById('statsToggleIcon');
    container.classList.toggle('expanded');
    
    if (container.classList.contains('expanded')) {
        chevron.style.transform = 'rotate(180deg)';
        icon.className = 'fas fa-eye';
    } else {
        chevron.style.transform = 'rotate(0deg)';
        icon.className = 'fas fa-shield-alt';
    }
}

function getKitComponentCodesSet() {
    const kitComponentCodes = new Set();
    if (systemDB.kits && Array.isArray(systemDB.kits)) {
        systemDB.kits.forEach(kit => {
            if (kit.components && Array.isArray(kit.components)) {
                kit.components.forEach(comp => {
                    if (comp.code || comp.itemCode) {
                        kitComponentCodes.add((comp.code || comp.itemCode).trim().toUpperCase());
                    }
                });
            }
        });
    }
    return kitComponentCodes;
}

function loadAndProcessInventory() {
    let itemsMap = {};

    if (!systemDB.customSellPrices) systemDB.customSellPrices = {};
    if (!systemDB.kits) systemDB.kits = [];
    if (!systemDB.damagedItems) systemDB.damagedItems = [];
    if (!systemDB.customers) systemDB.customers = [];

    const getAbsKey = typeof getItemUniqueKey === 'function' ? getItemUniqueKey : function(item) {
        const code = (item.code || item.itemCode || '').toString().trim().toUpperCase();
        const nameAr = (item.nameAr || item.name || '').toString().trim().toLowerCase();
        const nameEn = (item.nameEn || '').toString().trim().toLowerCase();
        return `${code}___${nameAr}___${nameEn}`;
    };

    if (systemDB.invoices && Array.isArray(systemDB.invoices)) {
        systemDB.invoices.forEach((inv) => {
            if (!inv.postedToInventory) return;

            const rate = inv.usdRate || 50;
            const shippingEGP = (inv.shippingUSD || 0) * rate;
            const totalExpensesEGP = shippingEGP + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);

            let totalGoodsValueEGP = 0;
            if (inv.items && Array.isArray(inv.items)) {
                inv.items.forEach(item => {
                    totalGoodsValueEGP += ((item.priceUSD || 0) * rate) * (item.qty || 0);
                });

                inv.items.forEach((item) => {
                    const qty = parseFloat(item.qty) || 0;
                    if (qty <= 0) return;

                    let rawCode = (item.code || item.itemCode || '').trim();
                    let nameAr = (item.nameAr || item.name || '').trim();
                    let nameEn = (item.nameEn || '-').trim();

                    const mapKey = getAbsKey({ code: rawCode, nameAr: nameAr, nameEn: nameEn });

                    const baseEGP = (item.priceUSD || 0) * rate;
                    const rowGoodsValueEGP = baseEGP * qty;
                    let itemOverheadPerUnitEGP = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / (qty > 0 ? qty : 1) : 0;
                    const unitCostEGP = baseEGP + itemOverheadPerUnitEGP;

                    if (!itemsMap[mapKey]) {
                        itemsMap[mapKey] = {
                            uniqueKey: mapKey,
                            code: rawCode || '-',
                            codeKey: rawCode.toUpperCase(),
                            nameAr: nameAr || 'صنف بدون اسم',
                            nameEn: nameEn,
                            isKit: false,
                            initialQty: 0,
                            availableQty: 0,
                            totalCostValue: 0,
                            priceUSD: item.priceUSD || 0,
                            movements: []
                        };
                    }

                    itemsMap[mapKey].initialQty += qty;
                    itemsMap[mapKey].availableQty += qty;
                    itemsMap[mapKey].totalCostValue += (qty * unitCostEGP);

                    itemsMap[mapKey].movements.push({
                        type: 'مشتريات (وارد)',
                        date: inv.date || '-',
                        invNumber: inv.invNumber || 'مشتريات',
                        party: 'مشتريات مخزن (وارد)',
                        qty: qty,
                        isIncoming: true
                    });
                });
            }
        });
    }

    if (systemDB.kits && Array.isArray(systemDB.kits)) {
        systemDB.kits.forEach((kit, kitIdx) => {
            const rawCode = (kit.code || '').trim();
            const nameAr = (kit.nameAr || '').trim();
            const nameEn = 'Kit Bundle';
            const mapKey = getAbsKey({ code: rawCode, nameAr: nameAr, nameEn: nameEn });
            const kitQty = parseFloat(kit.qty) || 1;

            let calculatedUnitCost = 0;
            if (kit.components && Array.isArray(kit.components)) {
                kit.components.forEach(comp => {
                    const compCode = (comp.code || comp.itemCode || '').trim();
                    const compName = (comp.nameAr || comp.name || '').trim();
                    const qtyPerKit = parseFloat(comp.qtyPerKit) || 1;

                    let foundSubKey = Object.keys(itemsMap).find(k => {
                        let item = itemsMap[k];
                        return (!item.isKit) && (item.code.toUpperCase() === compCode.toUpperCase() || item.nameAr.trim().toLowerCase() === compName.toLowerCase());
                    });

                    if (foundSubKey && itemsMap[foundSubKey]) {
                        let subCost = itemsMap[foundSubKey].initialQty > 0 ? (itemsMap[foundSubKey].totalCostValue / itemsMap[foundSubKey].initialQty) : 0;
                        calculatedUnitCost += subCost * qtyPerKit;
                    }
                });
            }

            if (!itemsMap[mapKey]) {
                itemsMap[mapKey] = {
                    uniqueKey: mapKey,
                    code: rawCode,
                    codeKey: rawCode.toUpperCase(),
                    nameAr: nameAr,
                    nameEn: nameEn,
                    isKit: true,
                    kitIndex: kitIdx,
                    initialQty: 0,
                    availableQty: 0,
                    totalCostValue: 0,
                    priceUSD: 0,
                    movements: []
                };
            }

            itemsMap[mapKey].initialQty += kitQty;
            itemsMap[mapKey].availableQty += kitQty;
            itemsMap[mapKey].totalCostValue += (kitQty * calculatedUnitCost);
            itemsMap[mapKey].components = kit.components;

            itemsMap[mapKey].movements.push({
                type: 'تعريف مجموعة (وارد)',
                date: kit.date || '-',
                invNumber: 'مجموعة مجمعة',
                party: 'مسمى بيعي مجمع (Kit)',
                qty: kitQty,
                isIncoming: true
            });
        });
    }

    // تتبع ومطابقة المبيعات لخصم الكميات وتسجيل العملاء تلقائياً
    let dbUpdated = false;
    if (systemDB.sales && Array.isArray(systemDB.sales)) {
        systemDB.sales.forEach(sale => {
            // تسجيل العميل تلقائياً إذا لم يكن موجوداً
            if (sale.customer && sale.customer.trim() !== "" && sale.customer.trim() !== "عميل نقدي") {
                const custNameTrim = sale.customer.trim();
                const custExists = systemDB.customers.some(c => c.name.trim().toLowerCase() === custNameTrim.toLowerCase());
                if (!custExists) {
                    systemDB.customers.push({
                        id: Date.now().toString() + Math.floor(Math.random() * 1000),
                        name: custNameTrim,
                        phone: "",
                        address: ""
                    });
                    dbUpdated = true;
                }
            }

            if (sale.items && Array.isArray(sale.items)) {
                sale.items.forEach(sItem => {
                    const soldKey = getAbsKey(sItem);
                    let targetKey = Object.keys(itemsMap).find(k => k === soldKey);

                    if (!targetKey && sItem.code && sItem.code.trim() !== '-' && sItem.code.trim() !== '') {
                        const sCodeUp = sItem.code.trim().toUpperCase();
                        targetKey = Object.keys(itemsMap).find(k => itemsMap[k].code.toUpperCase() === sCodeUp);
                    }
                    if (!targetKey && sItem.nameAr) {
                        const sNameTrim = sItem.nameAr.trim().toLowerCase();
                        targetKey = Object.keys(itemsMap).find(k => itemsMap[k].nameAr.trim().toLowerCase() === sNameTrim);
                    }

                    const soldQty = parseFloat(sItem.qty) || 0;

                    if (targetKey && itemsMap[targetKey]) {
                        itemsMap[targetKey].availableQty -= soldQty;
                        itemsMap[targetKey].movements.push({
                            type: 'مبيعات (صادر)',
                            date: sale.date || '-',
                            invNumber: sale.invNumber || 'مبيعات',
                            party: sale.customer || 'عميل نقدي',
                            qty: soldQty,
                            isIncoming: false
                        });

                        if (itemsMap[targetKey].isKit && itemsMap[targetKey].components) {
                            itemsMap[targetKey].components.forEach(comp => {
                                const compQtyToDeduct = soldQty * (parseFloat(comp.qtyPerKit) || 1);
                                let subTargetKey = Object.keys(itemsMap).find(k => {
                                    let item = itemsMap[k];
                                    return !item.isKit && (
                                        item.code.toUpperCase() === (comp.code || '').trim().toUpperCase() || 
                                        item.nameAr.trim().toLowerCase() === (comp.nameAr || '').trim().toLowerCase()
                                    );
                                });

                                if (subTargetKey && itemsMap[subTargetKey]) {
                                    itemsMap[subTargetKey].availableQty -= compQtyToDeduct;
                                    itemsMap[subTargetKey].movements.push({
                                        type: 'صادر ضمن مجموعة مجمعة',
                                        date: sale.date || '-',
                                        invNumber: sale.invNumber || 'مبيعات مجمع',
                                        party: `مبيع ضمن مجموعة: ${itemsMap[targetKey].nameAr}`,
                                        qty: compQtyToDeduct,
                                        isIncoming: false
                                    });
                                }
                            });
                        }
                    }
                });
            }
        });
    }

    if (dbUpdated) {
        saveSystemDB();
    }

    let totalDamagedCostValue = 0;
    if (systemDB.damagedItems && Array.isArray(systemDB.damagedItems)) {
        systemDB.damagedItems.forEach(dmg => {
            let targetKey = Object.keys(itemsMap).find(k => itemsMap[k].code.toUpperCase() === (dmg.code || '').trim().toUpperCase());
            if (targetKey && itemsMap[targetKey]) {
                itemsMap[targetKey].availableQty -= dmg.qty;
                const unitCost = itemsMap[targetKey].initialQty > 0 ? (itemsMap[targetKey].totalCostValue / itemsMap[targetKey].initialQty) : 0;
                totalDamagedCostValue += (dmg.qty * unitCost);

                itemsMap[targetKey].movements.push({
                    type: 'هالك وتالف (صادر)',
                    date: dmg.date || '-',
                    invNumber: 'تسجيل هالك',
                    party: 'تلف بالمخزن',
                    qty: dmg.qty,
                    isIncoming: false
                });
            }
        });
    }

    const kitComponentCodes = getKitComponentCodesSet();

    globalInventoryList = Object.values(itemsMap).map(item => {
        const avgUnitCost = item.initialQty > 0 ? (item.totalCostValue / item.initialQty) : 0;
        const rowKey = item.codeKey + "_" + item.nameAr;
        const savedSellPrice = systemDB.customSellPrices[rowKey] !== undefined ? systemDB.customSellPrices[rowKey] : parseFloat((avgUnitCost * 1.25).toFixed(2));
        const isKitComponent = !item.isKit && kitComponentCodes.has((item.code || '').trim().toUpperCase());

        return {
            ...item,
            rowKey: rowKey,
            isKitComponent: isKitComponent,
            unitCostEGP: avgUnitCost,
            sellPrice: parseFloat(savedSellPrice) || 0
        };
    });

    filteredInventoryList = [...globalInventoryList];
    renderInventoryTable(filteredInventoryList);
    calculateAndUpdateStats(globalInventoryList, totalDamagedCostValue);
}

function calculateAndUpdateStats(itemsList, totalDamagedCost = 0) {
    let totalCostVal = 0;
    let totalSellVal = 0;

    itemsList.forEach(item => {
        if (item.isKitComponent) return;
        const remQty = Math.max(0, item.availableQty);
        totalCostVal += remQty * item.unitCostEGP;
        totalSellVal += remQty * item.sellPrice;
    });

    const expectedProfit = (totalSellVal - totalCostVal) - totalDamagedCost;

    let realizedProfit = 0;
    if (systemDB.sales && Array.isArray(systemDB.sales)) {
        systemDB.sales.forEach(sale => {
            realizedProfit += (sale.totalProfit || 0);
        });
    }

    const finalRealizedProfit = realizedProfit - totalDamagedCost;

    document.getElementById('totalInventoryCost').innerText = Math.round(totalCostVal).toLocaleString('en-US') + " EGP";
    document.getElementById('totalInventorySell').innerText = Math.round(totalSellVal).toLocaleString('en-US') + " EGP";
    document.getElementById('totalExpectedProfit').innerText = Math.round(expectedProfit).toLocaleString('en-US') + " EGP";
    document.getElementById('totalRealizedProfit').innerText = (finalRealizedProfit >= 0 ? "+" : "") + Math.round(finalRealizedProfit).toLocaleString('en-US') + " EGP";
}

function filterInventoryItems() {
    const query = document.getElementById('inventorySearchInput').value.toLowerCase().trim();
    filteredInventoryList = globalInventoryList.filter(item => {
        return item.code.toLowerCase().includes(query) ||
               item.nameAr.toLowerCase().includes(query) ||
               item.nameEn.toLowerCase().includes(query);
    });
    selectedRowIndex = filteredInventoryList.length > 0 ? 0 : -1;
    renderInventoryTable(filteredInventoryList);
    if (selectedRowIndex >= 0) highlightTableRow();
}

function renderInventoryTable(itemsList) {
    const tbody = document.getElementById('inventoryTableBody');
    const tfoot = document.getElementById('inventoryTableFoot');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (itemsList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-secondary); padding: 50px;">لا توجد أصناف مطابقة للبحث أو أن المخزن فارغ.</td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        return;
    }

    let sumInitialQty = 0;
    let sumAvailableQty = 0;

    itemsList.forEach((item, index) => {
        sumInitialQty += item.initialQty;
        sumAvailableQty += item.availableQty;

        const unitCost = item.unitCostEGP || 0;
        const sellPrice = item.sellPrice || 0;
        const isLossOrZero = sellPrice <= unitCost;
        const sellPriceStyle = isLossOrZero ? 'color: var(--danger); font-weight: bold;' : 'color: var(--warning); font-weight: bold;';

        let badgeHtml = '';
        if (item.isKit) {
            badgeHtml = '<span style="background: rgba(245, 158, 11, 0.2); color: var(--warning); padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; margin-right: 6px;">صنف مجمع</span>';
        } else if (item.isKitComponent) {
            badgeHtml = '<span style="background: rgba(59, 130, 246, 0.15); color: #38bdf8; padding: 2px 6px; border-radius: 4px; font-size: 0.72rem; margin-right: 6px;">ضمن مجموعة</span>';
        }

        tbody.innerHTML += `
            <tr>
                <td style="color: var(--text-secondary);">${index + 1}</td>
                <td style="font-weight: 700; color: #38bdf8; direction: ltr; text-align: right;">${item.code}</td>
                <td style="text-align: right;">${item.nameAr} ${badgeHtml}</td>
                <td style="color: var(--text-secondary); text-align: right;">${item.nameEn}</td>
                <td style="color: var(--text-secondary); direction: ltr; text-align: right;">${item.initialQty.toLocaleString('en-US')}</td>
                <td style="direction: ltr; text-align: right;">
                    <span class="clickable-qty" onclick="openMovementModal('${item.rowKey}')" title="اضغط لعرض تفاصيل حركة الصنف">${item.availableQty.toLocaleString('en-US')}</span>
                </td>
                <td class="badge-egp" style="direction: ltr; text-align: right;">${Math.round(unitCost).toLocaleString('en-US')} EGP</td>
                <td style="${sellPriceStyle} direction: ltr; text-align: right;">${sellPrice.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 2})} EGP</td>
                <td style="text-align: center;">
                    <button class="btn" style="background: rgba(59, 130, 246, 0.15); color: var(--blue-accent); padding: 6px 10px;" title="تعديل سعر البيع" onclick="openEditPriceModal('${item.rowKey}', '${item.nameAr}', ${sellPrice}, ${item.priceUSD || 0}, ${unitCost})">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn" style="background: rgba(239, 68, 68, 0.15); color: var(--danger); padding: 6px 10px;" title="حذف الصنف من المخزن" onclick="deleteInventoryItem('${item.code}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    if (tfoot) {
        tfoot.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: right; color: var(--warning); font-weight: bold;">
                    الإجمالي (${itemsList.length} صنف مسجل):
                </td>
                <td style="direction: ltr; text-align: right; color: var(--text-primary); font-weight: bold;">
                    ${sumInitialQty.toLocaleString('en-US')}
                </td>
                <td style="direction: ltr; text-align: right; color: var(--accent); font-weight: bold;">
                    ${sumAvailableQty.toLocaleString('en-US')}
                </td>
                <td colspan="3"></td>
            </tr>
        `;
    }
}