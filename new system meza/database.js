// ==========================================
// محرك إدارة البيانات الآمن - MEZA GROUP (محدث للربط المباشر بسيرفر البايثون والملف اللحظي)
// ==========================================

const DB_KEY = 'MEZA_BRAND_NEW_DESKTOP_SYSTEM_2026_V2';
const AUTO_BACKUP_KEY = 'MEZA_BRAND_NEW_AUTO_BACKUP_2026_V2';

let systemDB = {
    settings: { storeName: "ميزا ستور", currency: "ج.م", secretPin: "1234" },
    invoices: [],
    sales: [],
    pendingSales: [], // الفواتير المعلقة
    customers: [],
    codeDictionary: {},
    inventory: [], // جدول المخزن الموحد
    auditLogs: [], // السجل السري لحركة الفواتير
    customSellPrices: {},
    kits: [],
    damagedItems: []
};

// دالة التحميل المحدثة: تسحب البيانات مباشرة من ملف النسخة اللحظية عبر سيرفر البايثون أو localStorage كاحتياطي
function loadSystemDB() {
    try {
        // محاولة جلب أحدث ملف باكدج محفوظ على الهارد ديسك عبر السيرفر المحلي
        const xhr = new XMLHttpRequest();
        xhr.open("GET", "/Backups/MezaStore_Latest_Backup.json?t=" + Date.now(), false); // طلب متزامن لضمان توفر الداتا فور الفتح
        xhr.send(null);

        if (xhr.status === 200 && xhr.responseText) {
            const parsedFile = JSON.parse(xhr.responseText);
            if (parsedFile && (parsedFile.invoices || parsedFile.sales || parsedFile.inventory)) {
                systemDB = { ...systemDB, ...parsedFile };
                // حفظ نسخة مطابقة في localStorage للأمان
                localStorage.setItem(DB_KEY, JSON.stringify(systemDB));
            }
        } else {
            throw new Error("فشل القراءة من الملف اللحظي، الانتقال للذاكرة المحلية");
        }
    } catch (e) {
        // الاحتياط: القراءة من الـ localStorage لو الملف مش موجود لأي سبب
        try {
            const saved = localStorage.getItem(DB_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                systemDB = { ...systemDB, ...parsed };
            } else {
                const autoSaved = localStorage.getItem(AUTO_BACKUP_KEY);
                if (autoSaved) {
                    const parsedAuto = JSON.parse(autoSaved);
                    systemDB = { ...systemDB, ...parsedAuto };
                }
            }
        } catch (err) {
            console.error("خطأ في قراءة الذاكرة المحلية:", err);
        }
    }

    // التحقق من سلامة الهياكل الأساسية لمنع أي انهيار
    if (!systemDB.settings) systemDB.settings = { storeName: "ميزا ستور", currency: "ج.م", secretPin: "1234" };
    if (!Array.isArray(systemDB.pendingSales)) systemDB.pendingSales = [];
    if (!Array.isArray(systemDB.sales)) systemDB.sales = [];
    if (!Array.isArray(systemDB.auditLogs)) systemDB.auditLogs = [];
    if (!Array.isArray(systemDB.invoices)) systemDB.invoices = [];
    if (!systemDB.customSellPrices) systemDB.customSellPrices = {};
    if (!Array.isArray(systemDB.kits)) systemDB.kits = [];
    if (!Array.isArray(systemDB.damagedItems)) systemDB.damagedItems = [];

    return systemDB;
}

function saveSystemDB() {
    try {
        // 1. الحفظ الأساسي في المتصفح (يعمل في كل مكان: محلي وأونلاين)
        localStorage.setItem(DB_KEY, JSON.stringify(systemDB));
        localStorage.setItem(AUTO_BACKUP_KEY, JSON.stringify(systemDB));

        // 2. محاولة إرسال البيانات لسيرفر البايثون (إن وجد محلياً)
        const dataStr = JSON.stringify(systemDB);
        fetch('/api/auto-backup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: dataStr
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Local python server not active');
            }
        })
        .catch(err => {
            // هذا الخطأ طبيعي جداً على الإنترنت (Netlify) أو الموبايل، 
            // لذلك جعله صامتاً يمنع ظهور أخطاء حمراء مزعجة مع استمرار الحفظ بنجاح.
            console.log("ملاحظة: تم الحفظ محلياً (سيرفر البايثون غير متصل هنا).");
        });

        // 3. إرسال حدث تحديث واجهات التطبيق
        window.dispatchEvent(new Event('storage-updated'));
        
    } catch (e) {
        console.error("خطأ في حفظ قاعدة البيانات:", e);
    }
}
// دالة موحدة ودقيقة جداً لتوليد مفتاح فريد للصنف لمنع تداخل الأكواد والأسماء في الجرد والخصم
function getItemUniqueKey(item) {
    if (!item) return '';
    const code = (item.code || item.itemCode || '').toString().trim().toUpperCase();
    const nameAr = (item.nameAr || item.name || '').toString().trim().toLowerCase();
    const nameEn = (item.nameEn || '').toString().trim().toLowerCase();
    return `${code}___${nameAr}___${nameEn}`;
}

function logSecretInvoiceEvent(type, details, amountDiff, beforeInvoiceSnapshot = null, afterInvoiceSnapshot = null, isCritical = false) {
    if (!Array.isArray(systemDB.auditLogs)) systemDB.auditLogs = [];
    
    const now = new Date();
    const formattedTime = now.toLocaleDateString('en-GB') + ' ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    systemDB.auditLogs.unshift({
        id: Date.now().toString() + "_" + Math.random().toString(36).substr(2, 5),
        time: formattedTime,
        type: type,
        details: details,
        amount: amountDiff || 0,
        isCritical: isCritical,
        beforeSnapshot: beforeInvoiceSnapshot ? JSON.parse(JSON.stringify(beforeInvoiceSnapshot)) : null,
        afterSnapshot: afterInvoiceSnapshot ? JSON.parse(JSON.stringify(afterInvoiceSnapshot)) : null
    });

    if (systemDB.auditLogs.length > 300) {
        systemDB.auditLogs = systemDB.auditLogs.slice(0, 300);
    }
    saveSystemDB();
}

function exportBackup() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(systemDB, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `MezaStore_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

function importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const parsedData = JSON.parse(e.target.result);
            if (parsedData && (parsedData.invoices || parsedData.sales)) {
                systemDB = parsedData;
                if (!Array.isArray(systemDB.pendingSales)) systemDB.pendingSales = [];
                if (!Array.isArray(systemDB.auditLogs)) systemDB.auditLogs = [];
                saveSystemDB();
                alert("تم استرجاع النسخة الاحتياطية بنجاح! ✅ سيتم تحديث الصفحة.");
                location.reload();
            } else {
                alert("ملف النسخة الاحتياطية غير صالح! ❌");
            }
        } catch (err) {
            alert("حدث خطأ أثناء قراءة ملف النسخة الاحتياطية.");
        }
    };
    reader.readAsText(file);
}

loadSystemDB();