let activeCustomerId = null;
let globalCustomersList = [];
let filteredCustomersList = [];
let selectedCustomerIndex = -1;

window.onload = function() {
    loadSystemDB();
    loadAndProcessCustomers();
    setupGlobalKeyboardNavigation();
};



function setupGlobalKeyboardNavigation() {
    document.addEventListener('keydown', function(e) {
        const custModal = document.getElementById('customerModal');
        const profileModal = document.getElementById('customerProfileModal');
        const invPreviewModal = document.getElementById('invoicePreviewModal');
        const statModal = document.getElementById('statDetailModal');

        if (e.key === 'Escape') {
            if (statModal.style.display === 'flex') { closeStatModal(); return; }
            if (invPreviewModal.style.display === 'flex') { closeInvoicePreview(); return; }
            if (custModal.style.display === 'flex') { closeCustomerModal(); return; }
            if (profileModal.style.display === 'flex') { closeProfileModal(); return; }
        }

        if (custModal.style.display === 'flex') {
            if (e.key === 'Enter') {
                e.preventDefault();
                saveCustomerData();
            }
            return;
        }

        if (profileModal.style.display === 'flex') {
            const payAmt = document.getElementById('paymentAmountInput');
            if (document.activeElement === payAmt && e.key === 'Enter') {
                e.preventDefault();
                submitCustomerPayment();
            }
            return;
        }

        if (filteredCustomersList.length > 0 && custModal.style.display !== 'flex' && profileModal.style.display !== 'flex' && statModal.style.display !== 'flex') {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedCustomerIndex = (selectedCustomerIndex + 1) % filteredCustomersList.length;
                highlightCustomerRow();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedCustomerIndex = (selectedCustomerIndex - 1 + filteredCustomersList.length) % filteredCustomersList.length;
                highlightCustomerRow();
            } else if (e.key === 'Enter' && selectedCustomerIndex >= 0) {
                e.preventDefault();
                const cust = filteredCustomersList[selectedCustomerIndex];
                if (cust) {
                    openCustomerProfile(cust.id);
                }
            }
        }
    });
}

function highlightCustomerRow() {
    const tbody = document.getElementById('customersTableBody');
    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, idx) => {
        if (idx === selectedCustomerIndex) {
            row.classList.add('active-row');
            row.scrollIntoView({ block: 'nearest' });
        } else {
            row.classList.remove('active-row');
        }
    });
}

function downloadExcelTemplate() {
    const templateData = [
        { "الاسم": "أحمد محمد علي (مثال)", "الهاتف": "01012345678", "العنوان": "القاهرة - مدينة نصر" },
        { "الاسم": "شركة النور للتجارة (مثال)", "الهاتف": "01123456789", "العنوان": "الجيزة - الدقي" }
    ];
    const worksheet = XLSX.utils.json_to_sheet(templateData);
    worksheet['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 35 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "العملاء");
    XLSX.writeFile(workbook, "نموذج_استيراد_العملاء.xlsx");
}

function loadAndProcessCustomers() {
    if (!systemDB.customers) systemDB.customers = [];
    if (!systemDB.customerPayments) systemDB.customerPayments = {};

    let totalRegInvoicesCount = 0;
    let totalPendingInvoicesCount = 0;
    let totalSystemDebts = 0;

    if (systemDB.sales && Array.isArray(systemDB.sales)) {
        totalRegInvoicesCount = systemDB.sales.length;
    }

    if (systemDB.pendingSales && Array.isArray(systemDB.pendingSales)) {
        totalPendingInvoicesCount = systemDB.pendingSales.length;
    }

    globalCustomersList = systemDB.customers.map(cust => {
        let invoicesCount = 0;
        let totalSales = 0;
        let totalPaidFromInvoices = 0;

        if (systemDB.sales) {
            systemDB.sales.forEach(sale => {
                if (sale.customer && sale.customer.trim().toLowerCase() === cust.name.trim().toLowerCase()) {
                    invoicesCount++;
                    const invTotal = sale.totalAmount || 0;
                    const invPaid = sale.paidAmount !== undefined ? sale.paidAmount : invTotal;
                    totalSales += invTotal;
                    totalPaidFromInvoices += invPaid;
                }
            });
        }

        const paymentsList = systemDB.customerPayments[cust.id] || [];
        let totalManualPayments = 0;
        paymentsList.forEach(p => totalManualPayments += p.amount);

        const totalPaid = totalPaidFromInvoices + totalManualPayments;
        const remainingDebt = Math.max(0, totalSales - totalPaid);

        totalSystemDebts += remainingDebt;

        return {
            ...cust,
            invoicesCount,
            totalSales,
            totalPaid,
            remainingDebt
        };
    });

    document.getElementById('statRegInvCount').innerText = `${totalRegInvoicesCount} فاتورة`;
    document.getElementById('statPendingInvCount').innerText = `${totalPendingInvoicesCount} فاتورة`;
    document.getElementById('statTotalDebtsValue').innerText = `${Math.round(totalSystemDebts).toLocaleString('en-US')} EGP`;

    filteredCustomersList = [...globalCustomersList];
    renderCustomersTable(filteredCustomersList);
}

function openStatModal(type) {
    const modalTitle = document.getElementById('statModalTitle');
    const headers = document.getElementById('statModalTableHeaders');
    const body = document.getElementById('statModalTableBody');
    body.innerHTML = '';

    if (type === 'registeredInvoices') {
        modalTitle.innerHTML = `<i class="fas fa-file-invoice-dollar" style="color: var(--blue-accent);"></i> تفاصيل الفواتير المسجلة للعملاء`;
        headers.innerHTML = `<th>رقم الفاتورة</th><th>التاريخ</th><th>اسم العميل</th><th>إجمالي الفاتورة</th>`;
        
        if (!systemDB.sales || systemDB.sales.length === 0) {
            body.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 25px;">لا توجد فواتير مسجلة حالياً.</td></tr>`;
        } else {
            systemDB.sales.forEach(sale => {
                body.innerHTML += `
                    <tr>
                        <td><span class="clickable-link" onclick="closeStatModal(); openInvoiceDetails('${sale.invNumber}')">${sale.invNumber}</span></td>
                        <td style="color: var(--text-secondary);">${sale.date || '-'}</td>
                        <td><b>${sale.customer || 'عميل نقدي'}</b></td>
                        <td style="direction: ltr; text-align: right; font-weight: bold; color: var(--blue-accent);">${Math.round(sale.totalAmount || 0).toLocaleString('en-US')} EGP</td>
                    </tr>
                `;
            });
        }
    } else if (type === 'pendingInvoices') {
        modalTitle.innerHTML = `<i class="fas fa-pause-circle" style="color: var(--warning);"></i> تفاصيل الفواتير المعلقة للعملاء`;
        headers.innerHTML = `<th>رقم الفاتورة المعلقة</th><th>التاريخ</th><th>اسم العميل</th><th>القيمة</th>`;
        
        if (!systemDB.pendingSales || systemDB.pendingSales.length === 0) {
            body.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 25px;">لا توجد فواتير معلقة حالياً.</td></tr>`;
        } else {
            systemDB.pendingSales.forEach(pend => {
                body.innerHTML += `
                    <tr>
                        <td style="direction: ltr; text-align: right; font-weight: bold; color: var(--warning);">${pend.pendingNumber}</td>
                        <td style="color: var(--text-secondary);">${pend.date || '-'}</td>
                        <td><b>${pend.customer || 'عميل نقدي'}</b></td>
                        <td style="direction: ltr; text-align: right; font-weight: bold; color: #fff;">${Math.round(pend.totalAmount || 0).toLocaleString('en-US')} EGP</td>
                    </tr>
                `;
            });
        }
    } else if (type === 'customerDebts') {
        modalTitle.innerHTML = `<i class="fas fa-hand-holding-usd" style="color: var(--danger);"></i> تفاصيل مديونيات العملاء المستحقة`;
        headers.innerHTML = `<th>اسم العميل</th><th>رقم التليفون</th><th>إجمالي المديونية المستحقة</th><th style="text-align: center;">إجراء</th>`;
        
        const debtors = globalCustomersList.filter(c => c.remainingDebt > 0);
        if (debtors.length === 0) {
            body.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 25px;">لا توجد مديونيات على أي عميل حالياً.</td></tr>`;
        } else {
            debtors.forEach(cust => {
                body.innerHTML += `
                    <tr>
                        <td><b class="clickable-link" onclick="closeStatModal(); openCustomerProfile('${cust.id}')">${cust.name}</b></td>
                        <td style="direction: ltr; text-align: right;">${cust.phone || '-'}</td>
                        <td style="direction: ltr; text-align: right; font-weight: bold; color: var(--danger);">${Math.round(cust.remainingDebt).toLocaleString('en-US')} EGP</td>
                        <td style="text-align: center;">
                            <button class="btn" style="background: rgba(59, 130, 246, 0.15); color: var(--blue-accent); padding: 4px 10px;" onclick="closeStatModal(); openCustomerProfile('${cust.id}')">كارت الحساب</button>
                        </td>
                    </tr>
                `;
            });
        }
    }

    document.getElementById('statDetailModal').style.display = 'flex';
}

function closeStatModal() {
    document.getElementById('statDetailModal').style.display = 'none';
}

function filterCustomersTable() {
    const query = document.getElementById('customerSearchInput').value.toLowerCase().trim();
    filteredCustomersList = globalCustomersList.filter(cust => {
        const nameMatch = cust.name.toLowerCase().includes(query);
        const phoneMatch = cust.phone && cust.phone.toLowerCase().includes(query);
        return nameMatch || phoneMatch;
    });
    selectedCustomerIndex = filteredCustomersList.length > 0 ? 0 : -1;
    renderCustomersTable(filteredCustomersList);
    if (selectedCustomerIndex >= 0) highlightCustomerRow();
}

function renderCustomersTable(listToRender) {
    const tbody = document.getElementById('customersTableBody');
    tbody.innerHTML = '';

    if (listToRender.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-secondary); padding: 30px;">لا توجد عملاء مطابقة للبحث.</td></tr>`;
        return;
    }

    listToRender.forEach((cust, index) => {
        tbody.innerHTML += `
            <tr>
                <td style="color: var(--text-secondary);">${index + 1}</td>
                <td><b class="clickable-link" onclick="openCustomerProfile('${cust.id}')" title="اضغط لفتح الملف الشخصي">${cust.name}</b></td>
                <td style="direction: ltr; text-align: right;">${cust.phone || '-'}</td>
                <td style="direction: ltr; text-align: right;"><span class="clickable-link" onclick="openCustomerProfile('${cust.id}')">${cust.invoicesCount} فواتير</span></td>
                <td style="font-weight: bold; color: #38bdf8; direction: ltr; text-align: right;">${Math.round(cust.totalSales).toLocaleString('en-US')} EGP</td>
                <td style="font-weight: bold; color: var(--accent); direction: ltr; text-align: right;">${Math.round(cust.totalPaid).toLocaleString('en-US')} EGP</td>
                <td style="font-weight: bold; color: var(--danger); direction: ltr; text-align: right;">${Math.round(cust.remainingDebt).toLocaleString('en-US')} EGP</td>
                <td style="text-align: center; display: flex; justify-content: center; gap: 6px;">
                    <button class="btn" style="background: rgba(59, 130, 246, 0.15); color: var(--blue-accent); padding: 6px 10px;" onclick="openCustomerProfile('${cust.id}')" title="كارت الحساب"><i class="fas fa-id-card"></i></button>
                    <button class="btn" style="background: rgba(245, 158, 11, 0.15); color: var(--warning); padding: 6px 10px;" onclick="openEditCustomerModal('${cust.id}')" title="تعديل"><i class="fas fa-edit"></i></button>
                    <button class="btn" style="background: rgba(239, 68, 68, 0.15); color: var(--danger); padding: 6px 10px;" onclick="deleteCustomer('${cust.id}')" title="حذف"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    });
}

function importCustomersFromExcel(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const excelRows = XLSX.utils.sheet_to_json(worksheet);

            if (excelRows.length === 0) { alert("ملف الإكسل فارغ!"); return; }

            if (!systemDB.customers) systemDB.customers = [];
            let addedCount = 0;

            excelRows.forEach(row => {
                const name = row['الاسم'] || row['اسم العميل'] || row['Name'] || row['Customer'];
                const phone = row['الهاتف'] || row['التليفون'] || row['Phone'] || row['Mobile'] || '';
                const address = row['العنوان'] || row['Address'] || '';

                if (name && String(name).trim() !== "") {
                    const exists = systemDB.customers.some(c => c.name.trim().toLowerCase() === String(name).trim().toLowerCase());
                    if (!exists) {
                        systemDB.customers.push({
                            id: Date.now().toString() + Math.floor(Math.random() * 1000),
                            name: String(name).trim(),
                            phone: String(phone).trim(),
                            address: String(address).trim()
                        });
                        addedCount++;
                    }
                }
            });

            saveSystemDB();
            loadAndProcessCustomers();
            alert(`تم استيراد وإضافة ${addedCount} عميل جديد بنجاح! ✅`);
        } catch (error) {
            alert("حدث خطأ أثناء قراءة ملف الإكسل.");
            console.error(error);
        }
        event.target.value = '';
    };
    reader.readAsArrayBuffer(file);
}

function openCustomerProfile(custId) {
    const cust = systemDB.customers.find(c => c.id === custId);
    if (!cust) return;

    activeCustomerId = custId;
    document.getElementById('profileCustName').innerText = cust.name;
    document.getElementById('paymentAmountInput').value = '';
    document.getElementById('paymentNotesInput').value = '';

    let totalSales = 0;
    let totalPaidFromInvoices = 0;
    let timelineItems = [];

    if (systemDB.sales) {
        systemDB.sales.forEach(sale => {
            if (sale.customer && sale.customer.trim().toLowerCase() === cust.name.trim().toLowerCase()) {
                const invTotal = sale.totalAmount || 0;
                const invPaid = sale.paidAmount !== undefined ? sale.paidAmount : invTotal;
                totalSales += invTotal;
                totalPaidFromInvoices += invPaid;

                timelineItems.push({
                    date: sale.date || '-',
                    invNumber: sale.invNumber || 'مبيعات',
                    type: 'فاتورة مبيعات',
                    amount: invTotal,
                    isSale: true,
                    saleObj: sale
                });

                if (invPaid > 0) {
                    timelineItems.push({
                        date: sale.date || '-',
                        invNumber: 'سداد فوري (' + sale.invNumber + ')',
                        type: 'دفعة مرتبطة بالفاتورة',
                        amount: -invPaid,
                        isSale: false
                    });
                }
            }
        });
    }

    if (!systemDB.customerPayments) systemDB.customerPayments = {};
    const paymentsList = systemDB.customerPayments[custId] || [];
    let totalManualPayments = 0;
    paymentsList.forEach(pay => {
        totalManualPayments += pay.amount;
        timelineItems.push({
            date: pay.date || '-',
            invNumber: 'سند قبض (' + pay.method + ')',
            type: 'سداد دفعة: ' + (pay.notes || '-'),
            amount: -pay.amount,
            isSale: false
        });
    });

    const totalPaid = totalPaidFromInvoices + totalManualPayments;
    const remaining = Math.max(0, totalSales - totalPaid);

    document.getElementById('profileTotalPurchases').innerText = Math.round(totalSales).toLocaleString('en-US') + " EGP";
    document.getElementById('profileTotalPaid').innerText = Math.round(totalPaid).toLocaleString('en-US') + " EGP";
    document.getElementById('profileTotalRemaining').innerText = Math.round(remaining).toLocaleString('en-US') + " EGP";

    const tbody = document.getElementById('profileInvoicesTableBody');
    tbody.innerHTML = '';

    if (timelineItems.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 20px;">لا توجد معاملات مسجلة لهذا العميل.</td></tr>`;
    } else {
        timelineItems.forEach(item => {
            let numberCol = item.isSale ? 
                `<span class="clickable-link" onclick="openInvoiceDetails('${item.saleObj.invNumber}')">${item.invNumber}</span>` : 
                `<b>${item.invNumber}</b>`;

            tbody.innerHTML += `
                <tr>
                    <td>${numberCol}</td>
                    <td style="color: var(--text-secondary);">${item.date}</td>
                    <td><span style="color: ${item.isSale ? 'var(--warning)' : 'var(--accent)'}; font-weight: bold;">${item.type}</span></td>
                    <td style="direction: ltr; text-align: right; font-weight: bold; color: ${item.isSale ? '#fff' : 'var(--accent)'};">
                        ${item.isSale ? Math.round(item.amount).toLocaleString('en-US') + ' EGP' : '-' + Math.round(-item.amount).toLocaleString('en-US') + ' EGP'}
                    </td>
                </tr>
            `;
        });
    }

    document.getElementById('customerProfileModal').style.display = 'flex';
    setTimeout(() => document.getElementById('paymentAmountInput')?.focus(), 50);
}

function closeProfileModal() {
    document.getElementById('customerProfileModal').style.display = 'none';
    activeCustomerId = null;
}

function openInvoiceDetails(invNumber) {
    if (!systemDB.sales) return;
    const sale = systemDB.sales.find(s => s.invNumber === invNumber);
    if (!sale) return;

    document.getElementById('prevInvNum').innerText = sale.invNumber;
    document.getElementById('prevInvDate').innerText = sale.date;
    document.getElementById('prevInvCustomer').innerText = sale.customer;
    document.getElementById('prevInvTotal').innerText = Math.round(sale.totalAmount).toLocaleString('en-US') + " EGP";

    const tbody = document.getElementById('prevInvItemsBody');
    tbody.innerHTML = '';

    if (sale.items) {
        sale.items.forEach(item => {
            tbody.innerHTML += `
                <tr>
                    <td style="direction: ltr; text-align: right; color: var(--blue-accent); font-weight: bold;">${item.code}</td>
                    <td>${item.nameAr}</td>
                    <td style="direction: ltr; text-align: right;">${item.qty}</td>
                    <td style="direction: ltr; text-align: right;">${Math.round(item.sellPrice)} EGP</td>
                    <td style="direction: ltr; text-align: right; font-weight: bold; color: #fff;">${Math.round(item.qty * item.sellPrice)} EGP</td>
                </tr>
            `;
        });
    }

    document.getElementById('invoicePreviewModal').style.display = 'flex';
}

function closeInvoicePreview() {
    document.getElementById('invoicePreviewModal').style.display = 'none';
}

function submitCustomerPayment() {
    if (!activeCustomerId) return;
    const amount = parseFloat(document.getElementById('paymentAmountInput').value) || 0;
    const method = document.getElementById('paymentMethodSelect').value;
    const notes = document.getElementById('paymentNotesInput').value.trim();

    if (amount <= 0) { alert("يرجى إدخال مبلغ صحيح للسداد!"); return; }

    if (!systemDB.customerPayments) systemDB.customerPayments = {};
    if (!systemDB.customerPayments[activeCustomerId]) systemDB.customerPayments[activeCustomerId] = [];

    systemDB.customerPayments[activeCustomerId].push({
        amount: amount,
        method: method,
        notes: notes,
        date: new Date().toISOString().split('T')[0]
    });

    saveSystemDB();
    alert(`تم تسجيل وسداد الدفعة بقيمة ${amount} EGP بنجاح! ✅`);
    openCustomerProfile(activeCustomerId);
    loadAndProcessCustomers();
}

function openAddCustomerModal() {
    document.getElementById('customerModalTitle').innerHTML = `<i class="fas fa-user-plus"></i> إضافة عميل جديد`;
    document.getElementById('editCustId').value = '';
    document.getElementById('custNameInput').value = '';
    document.getElementById('custPhoneInput').value = '';
    document.getElementById('custAddressInput').value = '';
    document.getElementById('customerModal').style.display = 'flex';
    setTimeout(() => document.getElementById('custNameInput').focus(), 100);
}

function openEditCustomerModal(custId) {
    const cust = systemDB.customers.find(c => c.id === custId);
    if (!cust) return;

    document.getElementById('customerModalTitle').innerHTML = `<i class="fas fa-user-edit"></i> تعديل بيانات العميل`;
    document.getElementById('editCustId').value = cust.id;
    document.getElementById('custNameInput').value = cust.name;
    document.getElementById('custPhoneInput').value = cust.phone || '';
    document.getElementById('custAddressInput').value = cust.address || '';
    document.getElementById('customerModal').style.display = 'flex';
    setTimeout(() => document.getElementById('custNameInput').focus(), 100);
}

function closeCustomerModal() {
    document.getElementById('customerModal').style.display = 'none';
}

function saveCustomerData() {
    const editId = document.getElementById('editCustId').value;
    const name = document.getElementById('custNameInput').value.trim();
    const phone = document.getElementById('custPhoneInput').value.trim();
    const address = document.getElementById('custAddressInput').value.trim();

    if (!name) { alert("يرجى إدخال اسم العميل!"); return; }
    if (!systemDB.customers) systemDB.customers = [];

    if (editId) {
        const cust = systemDB.customers.find(c => c.id === editId);
        if (cust) { cust.name = name; cust.phone = phone; cust.address = address; }
        alert("تم تحديث بيانات العميل بنجاح! ✅");
    } else {
        systemDB.customers.push({ id: Date.now().toString(), name: name, phone: phone, address: address });
        alert("تم حفظ العميل الجديد بنجاح! ✅");
    }

    saveSystemDB();
    closeCustomerModal();
    loadAndProcessCustomers();
    if (activeCustomerId === editId) { openCustomerProfile(editId); }
}

function deleteCustomer(id) {
    if (confirm("هل أنت متأكد من حذف هذا العميل نهائياً؟")) {
        systemDB.customers = systemDB.customers.filter(c => c.id !== id);
        saveSystemDB();
        loadAndProcessCustomers();
    }
}