let currentInvoiceId = null;

if (!systemDB.codeDictionary) systemDB.codeDictionary = {};

function toggleSidebar() {
    const panel = document.querySelector('.sidebar-panel');
    if (panel) {
        if (panel.style.display === 'flex') {
            panel.style.display = 'none';
        } else {
            panel.style.display = 'flex';
        }
    }
}

function parseNumberClean(val) {
    if (!val && val !== 0) return 0;
    let cleanVal = val.toString().replace(/,/g, '.').trim();
    return parseFloat(cleanVal) || 0;
}

function parseExcelDate(val) {
    if (!val) return new Date().toISOString().split('T')[0];
    if (!isNaN(val) && typeof val === 'number') {
        const excelEpoch = new Date(1899, 11, 30);
        const jsDate = new Date(excelEpoch.getTime() + val * 86400000);
        return jsDate.toISOString().split('T')[0];
    }
    let strVal = val.toString().trim();
    let parts = strVal.split(/[\/\-\.]/);
    if (parts.length === 3) {
        let p1 = parts[0], p2 = parts[1], p3 = parts[2];
        if (p1.length === 4) return `${p1}-${p2.padStart(2, '0')}-${p3.padStart(2, '0')}`;
        if (p3.length === 4) return `${p3}-${p1.padStart(2, '0')}-${p2.padStart(2, '0')}`;
    }
    let d = new Date(strVal);
    if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    return new Date().toISOString().split('T')[0];
}

// تعديل: إنشاء الفاتورة مؤقتاً في الذاكرة وعدم حفظها في قاعدة البيانات إلا لو تم استيراد أصناف أو تعديلها
function createNewInvoice() {
    if (!systemDB.invoices) systemDB.invoices = [];
    const newInv = { 
        id: Date.now().toString(), 
        invNumber: "INV-" + (systemDB.invoices.length + 1), 
        date: new Date().toISOString().split('T')[0], 
        usdRate: 50.00, 
        shippingUSD: 0, 
        customs: 0, 
        transport: 0, 
        misc: 0, 
        postedToInventory: false, 
        items: [] 
    };
    systemDB.invoices.push(newInv);
    saveSystemDB();
    openInvoiceDetails(newInv.id);
}

function deleteInvoice(invId) {
    if (confirm("هل أنت متأكد من حذف هذه الفاتورة نهائياً؟ ❌")) {
        systemDB.invoices = systemDB.invoices.filter(i => i.id !== invId);
        saveSystemDB();
        closeInvoiceDetails();
    }
}

function openInvoiceDetails(invId) {
    currentInvoiceId = invId;
    document.getElementById('invoicesListContainer').style.display = 'none';
    document.getElementById('singleInvoiceView').style.display = 'block';
    document.getElementById('backToListHeaderBtn').style.display = 'inline-flex';
    renderSingleInvoice();
}

// تعديل: إذا كانت الفاتورة جديدة وفارغة (ليس بها أصناف)، يتم حذفها تلقائياً عند العودة للقائمة لعدم ترك فواتير وهمية
function closeInvoiceDetails() {
    if (currentInvoiceId) {
        const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
        if (inv && (!inv.items || inv.items.length === 0)) {
            systemDB.invoices = systemDB.invoices.filter(i => i.id !== currentInvoiceId);
            saveSystemDB();
        }
    }
    currentInvoiceId = null;
    document.getElementById('singleInvoiceView').style.display = 'none';
    document.getElementById('invoicesListContainer').style.display = 'block';
    document.getElementById('backToListHeaderBtn').style.display = 'none';
    renderPurchasesList();
}

function updateInvoiceMeta() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    inv.invNumber = document.getElementById('invNumberInput').value.trim() || inv.invNumber;
    inv.date = document.getElementById('invDateInput').value || inv.date;
    saveSystemDB();
}

function onInvoiceRateChange() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    inv.usdRate = parseNumberClean(document.getElementById('invUsdRate').value);
    saveSystemDB();
    renderSingleInvoice();
}

function updateInvoiceExpenses() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    inv.shippingUSD = parseNumberClean(document.getElementById('invShippingUSD').value);
    inv.customs = parseNumberClean(document.getElementById('invCustoms').value);
    inv.transport = parseNumberClean(document.getElementById('invTransport').value);
    inv.misc = parseNumberClean(document.getElementById('invMisc').value);
    saveSystemDB();
    renderSingleInvoice();
}

// دالة ترحيل الفاتورة للمخزن وحساب متوسط التكلفة المرجح (Weighted Average Cost)
function togglePostToInventory() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;

    if (!inv.postedToInventory) {
        // التحقق من وجود أصناف للترحيل
        if (!inv.items || inv.items.length === 0) {
            alert("⚠️ لا توجد أصناف في هذه الفاتورة لترحيلها للمخزن!");
            return;
        }

        // حساب إجمالي المصاريف وتكلفة الأصناف لتوزيع المصاريف بدقة
        const rate = inv.usdRate !== undefined ? inv.usdRate : 50;
        const totalExpensesEGP = ((inv.shippingUSD || 0) * rate) + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
        let totalGoodsValueEGP = 0;
        inv.items.forEach(i => {
            totalGoodsValueEGP += ((i.priceUSD || 0) * rate) * (i.qty || 0);
        });

        // التأكد من وجود مصفوفة المخزن في قاعدة البيانات
        if (!systemDB.inventory) systemDB.inventory = [];

        // تطبيق الترحيل وتحديث/إضافة الأصناف للمخزن بمتوسط التكلفة
        inv.items.forEach(item => {
            const qty = parseFloat(item.qty) || 0;
            const priceUSD = parseFloat(item.priceUSD) || 0;
            const baseEGP = priceUSD * rate;
            const rowGoodsValueEGP = baseEGP * qty;
            let itemOverheadPerUnitEGP = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / (qty > 0 ? qty : 1) : 0;
            const unitCostEGP = baseEGP + itemOverheadPerUnitEGP;

            // البحث عن الصنف في المخزن باستخدام الكود والاسم
            let existingInvItem = systemDB.inventory.find(invItem => 
                invItem.code.toUpperCase() === item.code.toUpperCase() || invItem.nameAr === item.nameAr
            );

            if (existingInvItem) {
                // حساب متوسط التكلفة المرجح (Weighted Average Cost)
                const oldQty = parseFloat(existingInvItem.qty) || 0;
                const oldCost = parseFloat(existingInvItem.costEGP) || 0;
                const newTotalQty = oldQty + qty;

                if (newTotalQty > 0) {
                    const weightedAvgCost = ((oldQty * oldCost) + (qty * unitCostEGP)) / newTotalQty;
                    existingInvItem.costEGP = weightedAvgCost;
                } else {
                    existingInvItem.costEGP = unitCostEGP;
                }

                existingInvItem.qty = newTotalQty;
                if (item.sellPrice && item.sellPrice > 0) {
                    existingInvItem.sellPrice = item.sellPrice;
                }
            } else {
                // إذا لم يكن الصنف موجوداً في المخزن، يتم إضافته كصنف جديد
                systemDB.inventory.push({
                    code: item.code,
                    nameAr: item.nameAr,
                    nameEn: item.nameEn || '-',
                    qty: qty,
                    costEGP: unitCostEGP,
                    sellPrice: item.sellPrice || 0
                });
            }
        });

        inv.postedToInventory = true;
        saveSystemDB();
        renderSingleInvoice();
        alert("✅ تم ترحيل الفاتورة للمخزن بنجاح وتم تحديث أرصدة ومتوسط تكلفة الأصناف!");
    } else {
        // في حال إلغاء الترحيل (اختياري: تنبيه المستخدم أن إلغاء الترحيل لا ينقص كميات المخزن تلقائياً إلا يدوياً لضمان الأمان المحاسبي)
        const confirmCancel = confirm("⚠️ إلغاء الترحيل سيغير حالة الفاتورة فقط، هل تريد المتابعة؟");
        if (confirmCancel) {
            inv.postedToInventory = false;
            saveSystemDB();
            renderSingleInvoice();
            alert("⚠️ تم إلغاء ترحيل الفاتورة.");
        }
    }
}

function importParkerExcelFile(input) {
    const file = input.files[0];
    if (!file) return;
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });

            if (!workbook.Sheets['Invoice'] || !workbook.Sheets['Packing List']) {
                alert("⚠️ ملف الإكسيل لا يحتوي على ورقتي 'Invoice' و 'Packing List' بالاسم الصحيح!");
                return;
            }

            const invSheet = XLSX.utils.sheet_to_json(workbook.Sheets['Invoice'], { header: 1 });
            const packSheet = XLSX.utils.sheet_to_json(workbook.Sheets['Packing List'], { header: 1 });

            for (let r = 0; r < Math.min(15, invSheet.length); r++) {
                let row = invSheet[r];
                if (!row) continue;
                for (let c = 0; c < row.length; c++) {
                    let cellVal = row[c] ? row[c].toString().trim() : '';
                    if (cellVal.includes('Invoice No') || cellVal.includes('INV') || cellVal.includes('Invoice')) {
                        if (row[c+1]) inv.invNumber = row[c+1].toString().trim();
                    }
                    if (cellVal.includes('Date') || cellVal.includes('التاريخ')) {
                        if (row[c+1] !== undefined && row[c+1] !== null) {
                            inv.date = parseExcelDate(row[c+1]);
                        }
                    }
                }
            }

            let invoiceItemsMap = {}; 
            for (let i = 22; i < invSheet.length; i++) {
                let row = invSheet[i];
                if (!row) continue;
                let code = row[0] ? row[0].toString().trim() : '';
                let desc = row[1] ? row[1].toString().trim() : '';
                let qty = parseNumberClean(row[5]);
                let rate = parseNumberClean(row[7]);

                if (code && code !== 'Shipping Mark' && !code.includes('Freight') && qty > 0 && desc) {
                    let uniqueKey = `${code}_${desc}`;
                    let upperCode = code.toUpperCase();
                    
                    let rememberedArName = desc;
                    if (systemDB.codeDictionary && systemDB.codeDictionary[uniqueKey]) {
                        rememberedArName = systemDB.codeDictionary[uniqueKey];
                    } else if (systemDB.codeDictionary && systemDB.codeDictionary[upperCode]) {
                        rememberedArName = systemDB.codeDictionary[upperCode];
                    }

                    invoiceItemsMap[uniqueKey] = {
                        code: code,
                        nameAr: rememberedArName,
                        nameEn: desc,
                        qty: qty,
                        priceUSD: rate,
                        sellPrice: 0,
                        cartonsDetail: []
                    };
                }
            }

            for (let i = 26; i < packSheet.length; i++) {
                let row = packSheet[i];
                if (!row) continue;
                let numPkgs = parseNumberClean(row[1]);
                let code = row[2] ? row[2].toString().trim() : '';
                let desc = row[3] ? row[3].toString().trim() : '';
                let perPkgStr = row[7] ? row[7].toString().trim() : '';

                if (code && desc) {
                    let uniqueKey = `${code}_${desc}`;
                    if (invoiceItemsMap[uniqueKey]) {
                        let matchQty = perPkgStr.match(/\d+/);
                        let perPkgQty = matchQty ? parseInt(matchQty[0]) : 0;
                        if (numPkgs > 0 && perPkgQty > 0) {
                            invoiceItemsMap[uniqueKey].cartonsDetail.push({
                                cartons: numPkgs,
                                perCarton: perPkgQty
                            });
                        }
                    }
                }
            }

            // تفريغ الأصناف القديمة للفاتورة لو أعيد الاستيراد، ووضع الأصناف الجديدة داخل الفاتورة فقط
            inv.items = [];
            for (let key in invoiceItemsMap) {
                let item = invoiceItemsMap[key];
                inv.items.push({
                    code: item.code,
                    nameAr: item.nameAr,
                    nameEn: item.nameEn,
                    qty: item.qty,
                    priceUSD: item.priceUSD,
                    sellPrice: item.sellPrice || 0,
                    cartonsDetail: item.cartonsDetail
                });
            }

            // تأكيد أن الفاتورة محفوظة فقط ولم يتم ترحيلها للمخزن بعد
            inv.postedToInventory = false;
            
            saveSystemDB();
            renderSingleInvoice();
            alert(`✅ تم استيراد أصناف الفاتورة برقم (${inv.invNumber}) داخل شاشة المشتريات فقط، ولن تؤثر على رصيد المخزن إلا عند النقر على زر "ترحيل للمخزن".`);
        } catch (err) {
            console.error(err);
            alert("حدث خطأ أثناء قراءة ملف الإكسيل: " + err.message);
        }
        input.value = '';
    };
    reader.readAsArrayBuffer(file);
}

function importCodeDictionaryExcel(input) {
    const file = input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const sheet = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1 });

            let importedCount = 0;
            for (let i = 1; i < sheet.length; i++) {
                let row = sheet[i];
                if (!row) continue;
                let code = row[0] ? row[0].toString().trim() : '';
                let nameAr = row[1] ? row[1].toString().trim() : '';

                if (code && nameAr) {
                    let upperCode = code.toUpperCase();
                    if (upperCode !== 'PARKER' && upperCode !== 'UCAL' && upperCode !== 'LOVCO' && upperCode !== 'KERVY' && upperCode !== 'BAJAJ') {
                        systemDB.codeDictionary[upperCode] = nameAr;
                        importedCount++;
                    }
                }
            }

            saveSystemDB();
            alert(`✅ تم تحديث الذاكرة الذكية واستيراد (${importedCount}) اسم عربي فريد بنجاح!`);
        } catch (err) {
            alert("خطأ في قراءة ملف القاموس.");
        }
        input.value = '';
    };
    reader.readAsArrayBuffer(file);
}

function toggleSelectAllItems(master) {
    document.querySelectorAll('.item-checkbox').forEach(cb => cb.checked = master.checked);
}

function deleteSelectedItems() {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    const checkboxes = document.querySelectorAll('.item-checkbox:checked');
    if (checkboxes.length === 0) { alert("حدد أصناف للحذف!"); return; }
    if (confirm(`حذف ${checkboxes.length} صنف؟`)) {
        const idxs = Array.from(checkboxes).map(cb => parseInt(cb.value)).sort((a,b)=>b-a);
        idxs.forEach(i => inv.items.splice(i, 1));
        saveSystemDB();
        renderSingleInvoice();
    }
}

function openEditModal(index) {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    const item = inv.items[index];
    document.getElementById('editItemIndex').value = index;
    document.getElementById('editModalCode').value = item.code || '';
    document.getElementById('editModalNameAr').value = item.nameAr || '';
    document.getElementById('editModalQty').value = item.qty !== undefined ? item.qty : 0;
    document.getElementById('editModalPriceUSD').value = item.priceUSD !== undefined ? item.priceUSD : 0;
    document.getElementById('editModalSellPrice').value = item.sellPrice !== undefined ? item.sellPrice : 0;

    const rate = inv.usdRate !== undefined ? inv.usdRate : 50;
    const totalExpensesEGP = ((inv.shippingUSD || 0) * rate) + (inv.customs || 0) + (inv.transport || 0) + (inv.misc || 0);
    let totalGoodsValueEGP = 0;
    inv.items.forEach(i => {
        totalGoodsValueEGP += ((i.priceUSD || 0) * rate) * (i.qty || 0);
    });

    const qty = parseFloat(item.qty) || 0;
    const priceUSD = parseFloat(item.priceUSD) || 0;
    const baseEGP = priceUSD * rate;
    const rowGoodsValueEGP = baseEGP * qty;
    let itemOverheadPerUnitEGP = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / (qty > 0 ? qty : 1) : 0;
    const unitCostEGP = baseEGP + itemOverheadPerUnitEGP;

    document.getElementById('modalInfoBuyUSD').innerText = priceUSD.toFixed(2) + " $";
    document.getElementById('modalInfoCostEGP').innerText = unitCostEGP.toFixed(2) + " ج.م";

    document.getElementById('editItemModal').style.display = 'flex';
}

function closeEditModal() { document.getElementById('editItemModal').style.display = 'none'; }

function saveEditedItem() {
    const invObj = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!invObj) return;
    const index = parseInt(document.getElementById('editItemIndex').value);
    const item = invObj.items[index];
    if (!item) return;

    const newSellPrice = parseNumberClean(document.getElementById('editModalSellPrice').value);

    const rate = invObj.usdRate !== undefined ? invObj.usdRate : 50;
    const totalExpensesEGP = ((invObj.shippingUSD || 0) * rate) + (invObj.customs || 0) + (invObj.transport || 0) + (invObj.misc || 0);
    let totalGoodsValueEGP = 0;
    invObj.items.forEach(i => {
        totalGoodsValueEGP += ((i.priceUSD || 0) * rate) * (i.qty || 0);
    });

    const qty = parseNumberClean(document.getElementById('editModalQty').value);
    const priceUSD = parseNumberClean(document.getElementById('editModalPriceUSD').value);
    const baseEGP = priceUSD * rate;
    const rowGoodsValueEGP = baseEGP * qty;
    let itemOverheadPerUnitEGP = (totalGoodsValueEGP > 0 && totalExpensesEGP > 0) ? ((rowGoodsValueEGP / totalGoodsValueEGP) * totalExpensesEGP) / (qty > 0 ? qty : 1) : 0;
    const unitCostEGP = baseEGP + itemOverheadPerUnitEGP;

    if (newSellPrice <= unitCostEGP) {
        const confirmed = confirm(`⚠️ تحذير: سعر البيع المدخل (${newSellPrice.toFixed(2)} ج.م) أقل من أو يساوي تكلفة الصنف الحقيقية (${unitCostEGP.toFixed(2)} ج.م)، مما يعني وجود خسارة أو عدم وجود ربح!\n\nهل تريد الاستمرار وحفظ السعر رغم ذلك؟`);
        if (!confirmed) return;
    }

    item.code = document.getElementById('editModalCode').value.trim();
    item.nameAr = document.getElementById('editModalNameAr').value.trim();
    item.nameEn = item.nameEn || "-";
    item.qty = qty;
    item.priceUSD = priceUSD;
    item.sellPrice = newSellPrice;

    if (item.code && item.nameAr) {
        let uniqueKey = `${item.code}_${item.nameEn}`;
        systemDB.codeDictionary[uniqueKey] = item.nameAr;
        systemDB.codeDictionary[item.code.toUpperCase()] = item.nameAr;
    }

    saveSystemDB();
    closeEditModal();
    renderSingleInvoice();
}

function deleteItem(index) {
    const inv = systemDB.invoices.find(i => i.id === currentInvoiceId);
    if (!inv) return;
    if (confirm("حذف هذا الصنف؟")) {
        inv.items.splice(index, 1);
        saveSystemDB();
        renderSingleInvoice();
    }
}

function printDedicatedContainerReport() {
    document.body.classList.remove('print-mode-inventory');
    document.body.classList.add('print-mode-container');
    window.print();
    document.body.classList.remove('print-mode-container');
}

function printContainerInventory() {
    document.body.classList.remove('print-mode-container');
    document.body.classList.add('print-mode-inventory');
    window.print();
    document.body.classList.remove('print-mode-inventory');
}