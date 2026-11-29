function openSecretPasswordModal() {
    const container = document.getElementById('secretAuditContainer');
    if (container.style.display === 'block') {
        container.style.display = 'none';
        return;
    }
    document.getElementById('secretPinInput').value = '';
    document.getElementById('secretPasswordModal').style.display = 'flex';
    setTimeout(() => document.getElementById('secretPinInput').focus(), 50);
}

function closeSecretPasswordModal() {
    document.getElementById('secretPasswordModal').style.display = 'none';
}

function verifySecretPin() {
    const entered = document.getElementById('secretPinInput').value;
    const currentPin = (systemDB.settings && systemDB.settings.secretPin) ? systemDB.settings.secretPin : "1234";

    if (entered === currentPin) {
        closeSecretPasswordModal();
        renderSecretAuditTable();
        document.getElementById('secretAuditContainer').style.display = 'block';
    } else {
        alert("❌ كلمة المرور السرية غير صحيحة!");
        document.getElementById('secretPinInput').value = '';
        document.getElementById('secretPinInput').focus();
    }
}

function openChangeSecretPinModal() {
    document.getElementById('oldPinInput').value = '';
    document.getElementById('newPinInput').value = '';
    document.getElementById('confirmNewPinInput').value = '';
    document.getElementById('changePinModal').style.display = 'flex';
    setTimeout(() => document.getElementById('oldPinInput').focus(), 50);
}

function closeChangeSecretPinModal() {
    document.getElementById('changePinModal').style.display = 'none';
}

function saveNewSecretPin() {
    const oldPin = document.getElementById('oldPinInput').value;
    const newPin = document.getElementById('newPinInput').value.trim();
    const confirmPin = document.getElementById('confirmNewPinInput').value.trim();
    const currentPin = (systemDB.settings && systemDB.settings.secretPin) ? systemDB.settings.secretPin : "1234";

    if (oldPin !== currentPin) {
        alert("❌ كلمة المرور الحالية غير صحيحة!");
        return;
    }
    if (newPin.length < 3) {
        alert("⚠️ أدخل كلمة مرور جديدة لا تقل عن 3 رموز أو أرقام!");
        return;
    }
    if (newPin !== confirmPin) {
        alert("❌ كلمة المرور الجديدة غير متطابقة مع التأكيد!");
        return;
    }

    if (!systemDB.settings) systemDB.settings = {};
    systemDB.settings.secretPin = newPin;
    if (typeof saveSystemDB === 'function') saveSystemDB();
    closeChangeSecretPinModal();
    alert("✅ تم تغيير كلمة المرور السرية بنجاح!");
}

function sendReportToMyEmail() {
    const btn = document.getElementById('sendEmailBtn');
    if(!confirm("هل تريد إرسال التقرير السري فوراً إلى إيميلك الشخصي (basem.mohsen83@gmail.com)؟")) return;
    
    btn.innerText = "جاري الإرسال...";
    btn.disabled = true;

    const dbData = localStorage.getItem('mezaStoreSystem_CoreDB_v1') || JSON.stringify(systemDB || {});
    const apiUrl = 'http://localhost:8910/api/send-email-report';
    
    fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: dbData
    })
    .then(res => res.json())
    .then(data => {
        alert("تم إرسال الطلب وحفظ التقرير بنجاح! ✅");
    })
    .catch(err => {
        alert("تعذر الاتصال بالسيرفر المحلي (تأكد من تشغيل البرنامج عبر desktop_app.py) ❌");
    })
    .finally(() => {
        btn.innerHTML = `<i class="fas fa-envelope"></i> إرسال التقرير للإيميل الآن`;
        btn.disabled = false;
    });
}

function analyzeModificationTiming(log) {
    const modTimeMs = parseLogTimestamp(log);
    const origTimeMs = extractOriginalInvoiceTimestamp(log);

    if (!modTimeMs || !origTimeMs || modTimeMs < origTimeMs) {
        return {
            isDelayed: false,
            badgeHTML: `<span class="timing-badge timing-instant"><i class="fas fa-bolt"></i> تعديل مسجل</span>`,
            detailText: `توقيت التعديل: ${log.time}`,
            origDateStr: null
        };
    }

    const diffMs = modTimeMs - origTimeMs;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    const remHours = diffHours % 24;
    const remMins = diffMins % 60;

    const origFormatted = formatTimestampArabic(origTimeMs);
    let durationText = '';
    if (diffDays > 0) {
        durationText = `${diffDays} يوم${remHours > 0 ? ` و ${remHours} ساعة` : ''}`;
    } else if (diffHours > 0) {
        durationText = `${diffHours} ساعة${remMins > 0 ? ` و ${remMins} دقيقة` : ''}`;
    } else if (diffMins > 1) {
        durationText = `${diffMins} دقيقة`;
    } else {
        durationText = `أقل من دقيقة (لحظي)`;
    }

    const isDelayed = diffMins >= 15;
    if (isDelayed) {
        return {
            isDelayed: true,
            badgeHTML: `<span class="timing-badge timing-delayed"><i class="fas fa-triangle-exclamation"></i> تعديل متأخر بعد (${durationText})</span>`,
            detailText: `تاريخ اعتماد الفاتورة الأصلي: ${origFormatted} ⬅️ تم التعديل بعد: ${durationText}`,
            origDateStr: origFormatted
        };
    } else {
        return {
            isDelayed: false,
            badgeHTML: `<span class="timing-badge timing-instant"><i class="fas fa-bolt"></i> تعديل لحظي (${durationText})</span>`,
            detailText: `تاريخ اعتماد الفاتورة الأصلي: ${origFormatted} ⬅️ تعديل سريع خلال: ${durationText}`,
            origDateStr: origFormatted
        };
    }
}

function parseLogTimestamp(log) {
    if (log.id && log.id.includes('_')) {
        const ts = parseInt(log.id.split('_')[0], 10);
        if (!isNaN(ts) && ts > 1600000000000) return ts;
    }
    return parseDateStringToMs(log.time);
}

function extractOriginalInvoiceTimestamp(log) {
    const snap = log.beforeSnapshot || log.afterSnapshot;
    if (!snap) return null;

    const liveSale = (systemDB.sales || []).find(s => s.invNumber === snap.invNumber || (snap.id && s.id === snap.id));
    const target = liveSale || snap;

    if (target.createdAt) {
        const parsed = parseDateStringToMs(target.createdAt);
        if (parsed) return parsed;
    }
    if (target.timestamp && !isNaN(target.timestamp)) return Number(target.timestamp);
    if (target.id && typeof target.id === 'string' && /^\d{13}/.test(target.id)) {
        return parseInt(target.id.slice(0, 13), 10);
    }
    if (typeof target.id === 'number' && target.id > 1600000000000) {
        return target.id;
    }
    if (target.date) {
        return parseDateStringToMs(target.date);
    }
    return null;
}

function parseDateStringToMs(str) {
    if (!str) return null;
    if (typeof str === 'number') return str;
    const s = str.toString().trim();

    const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|ص|م)?)?/i);
    if (dmyMatch) {
        const day = parseInt(dmyMatch[1], 10);
        const month = parseInt(dmyMatch[2], 10) - 1;
        const year = parseInt(dmyMatch[3], 10);
        let hour = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
        const min = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
        const sec = dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0;
        const ampm = (dmyMatch[7] || '').toUpperCase();

        if ((ampm === 'PM' || ampm === 'م') && hour < 12) hour += 12;
        if ((ampm === 'AM' || ampm === 'ص') && hour === 12) hour = 0;

        const d = new Date(year, month, day, hour, min, sec);
        if (!isNaN(d.getTime())) return d.getTime();
    }

    const ymdMatch = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (ymdMatch) {
        const year = parseInt(ymdMatch[1], 10);
        const month = parseInt(ymdMatch[2], 10) - 1;
        const day = parseInt(ymdMatch[3], 10);
        const hour = ymdMatch[4] ? parseInt(ymdMatch[4], 10) : 0;
        const min = ymdMatch[5] ? parseInt(ymdMatch[5], 10) : 0;
        const sec = ymdMatch[6] ? parseInt(ymdMatch[6], 10) : 0;
        const d = new Date(year, month, day, hour, min, sec);
        if (!isNaN(d.getTime())) return d.getTime();
    }

    const fallback = Date.parse(s);
    return isNaN(fallback) ? null : fallback;
}

function formatTimestampArabic(ms) {
    const d = new Date(ms);
    return d.toLocaleDateString('en-GB') + ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function computeDetailedDiff(beforeSnap, afterSnap) {
    const summaryItems = [];
    const changedCodes = new Set();
    const addedCodes = new Set();
    const removedCodes = new Set();
    const fieldChanges = {
        discount: false,
        totalAmount: false,
        paidAmount: false,
        remainingDebt: false,
        customer: false
    };

    if (!beforeSnap && afterSnap) {
        summaryItems.push(`تم إنشاء أو استعادة الفاتورة بالكامل بإجمالي <b>${afterSnap.totalAmount || 0} EGP</b>.`);
        return { summaryItems, changedCodes, addedCodes, removedCodes, fieldChanges };
    }
    if (beforeSnap && !afterSnap) {
        summaryItems.push(`تم حذف الفاتورة بالكامل (كانت بقيمة <b>${beforeSnap.totalAmount || 0} EGP</b>).`);
        return { summaryItems, changedCodes, addedCodes, removedCodes, fieldChanges };
    }
    if (!beforeSnap && !afterSnap) {
        return { summaryItems, changedCodes, addedCodes, removedCodes, fieldChanges };
    }

    if ((beforeSnap.customer || 'عميل نقدي') !== (afterSnap.customer || 'عميل نقدي')) {
        fieldChanges.customer = true;
        summaryItems.push(`تغيير اسم العميل: من <b>"${beforeSnap.customer || 'عميل نقدي'}"</b> إلى <b>"${afterSnap.customer || 'عميل نقدي'}"</b>.`);
    }
    if (Number(beforeSnap.discount || 0) !== Number(afterSnap.discount || 0)) {
        fieldChanges.discount = true;
        summaryItems.push(`تعديل الخصم: من <b style="direction:ltr;">${beforeSnap.discount || 0} EGP</b> إلى <b style="direction:ltr; color:#fde047;">${afterSnap.discount || 0} EGP</b>.`);
    }
    if (Number(beforeSnap.totalAmount || 0) !== Number(afterSnap.totalAmount || 0)) {
        fieldChanges.totalAmount = true;
        const diff = Number(afterSnap.totalAmount || 0) - Number(beforeSnap.totalAmount || 0);
        summaryItems.push(`تعديل الإجمالي النهائي للفاتورة: من <b style="direction:ltr;">${beforeSnap.totalAmount || 0} EGP</b> إلى <b style="direction:ltr; color:#fca5a5;">${afterSnap.totalAmount || 0} EGP</b> (فارق: <b style="direction:ltr;">${diff > 0 ? '+' : ''}${Math.round(diff)} EGP</b>).`);
    }
    const oldPaid = beforeSnap.paidAmount !== undefined ? Number(beforeSnap.paidAmount) : Number(beforeSnap.totalAmount || 0);
    const newPaid = afterSnap.paidAmount !== undefined ? Number(afterSnap.paidAmount) : Number(afterSnap.totalAmount || 0);
    if (oldPaid !== newPaid) {
        fieldChanges.paidAmount = true;
        summaryItems.push(`تعديل المبلغ المدفوع: من <b style="direction:ltr;">${oldPaid} EGP</b> إلى <b style="direction:ltr; color:#fde047;">${newPaid} EGP</b>.`);
    }
    if (Number(beforeSnap.remainingDebt || 0) !== Number(afterSnap.remainingDebt || 0)) {
        fieldChanges.remainingDebt = true;
        summaryItems.push(`تعديل المبلغ المتبقي (الآجل): من <b style="direction:ltr;">${beforeSnap.remainingDebt || 0} EGP</b> إلى <b style="direction:ltr; color:#fca5a5;">${afterSnap.remainingDebt || 0} EGP</b>.`);
    }

    const beforeMap = {};
    (beforeSnap.items || []).forEach(it => {
        const key = ((it.code || '') + '___' + (it.nameAr || '')).toLowerCase();
        beforeMap[key] = it;
    });

    const afterMap = {};
    (afterSnap.items || []).forEach(it => {
        const key = ((it.code || '') + '___' + (it.nameAr || '')).toLowerCase();
        afterMap[key] = it;
    });

    Object.keys(beforeMap).forEach(key => {
        const bItem = beforeMap[key];
        const aItem = afterMap[key];
        if (!aItem) {
            removedCodes.add(key);
            summaryItems.push(`حذف صنف: <b>${bItem.nameAr}</b> (${bItem.code}) — كان بكمية <b>${bItem.qty}</b> وسعر <b>${bItem.sellPrice} EGP</b>.`);
        } else {
            const priceChanged = Number(bItem.sellPrice) !== Number(aItem.sellPrice);
            const qtyChanged = Number(bItem.qty) !== Number(aItem.qty);
            if (priceChanged || qtyChanged) {
                changedCodes.add(key);
                let parts = [];
                if (priceChanged) parts.push(`السعر من <b>${bItem.sellPrice}</b> إلى <b style="color:#fde047;">${aItem.sellPrice} EGP</b>`);
                if (qtyChanged) parts.push(`الكمية من <b>${bItem.qty}</b> إلى <b style="color:#fde047;">${aItem.qty}</b>`);
                summaryItems.push(`تعديل الصنف <b>${aItem.nameAr}</b> (${aItem.code}): ${parts.join(' ، ')}.`);
            }
        }
    });

    Object.keys(afterMap).forEach(key => {
        if (!beforeMap[key]) {
            const aItem = afterMap[key];
            addedCodes.add(key);
            summaryItems.push(`إضافة صنف جديد للفاتورة: <b>${aItem.nameAr}</b> (${aItem.code}) — كمية <b>${aItem.qty}</b> بسعر <b>${aItem.sellPrice} EGP</b>.`);
        }
    });

    if (summaryItems.length === 0) {
        summaryItems.push(`تم فتح وحفظ الفاتورة دون تغيير في الأرقام الظاهرة.`);
    }

    return { summaryItems, changedCodes, addedCodes, removedCodes, fieldChanges };
}

function renderSecretAuditTable() {
    const tbody = document.getElementById('secretAuditBody');
    tbody.innerHTML = '';
    
    const filteredLogs = (systemDB && systemDB.auditLogs) 
        ? systemDB.auditLogs.filter(log => {
            const t = (log.type || '').toLowerCase();
            if (t.includes('فتح') || t.includes('تشغيل') || t.includes('دخول')) return false;
            return true;
        }) 
        : [];

    if (filteredLogs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-secondary); padding: 25px;">لا توجد أي تعديلات مريبة أو تغييرات في الفواتير مسجلة حتى الآن.</td></tr>`;
        return;
    }

    filteredLogs.forEach((log) => {
        const hasSnapshot = !!(log.beforeSnapshot || log.afterSnapshot);
        const timing = analyzeModificationTiming(log);
        const diffInfo = computeDetailedDiff(log.beforeSnapshot, log.afterSnapshot);
        const isHighRisk = log.isCritical || timing.isDelayed || diffInfo.fieldChanges.totalAmount;

        const badgeColor = isHighRisk ? 'var(--danger)' : 'var(--warning)';
        const rowBg = timing.isDelayed ? 'rgba(239, 68, 68, 0.14)' : (log.isCritical ? 'rgba(239, 68, 68, 0.08)' : 'transparent');

        const shortSummary = diffInfo.summaryItems.length > 0
            ? `<div style="font-size: 0.78rem; color: #cbd5e1; margin-top: 4px; line-height: 1.5;">• ${diffInfo.summaryItems.slice(0, 2).join('<br>• ')}${diffInfo.summaryItems.length > 2 ? `<br><span style="color: var(--warning);">+ ${diffInfo.summaryItems.length - 2} تغييرات أخرى...</span>` : ''}</div>`
            : '';

        tbody.innerHTML += `
            <tr class="audit-row-clickable" style="background: ${rowBg};" onclick="${hasSnapshot ? `openAuditDiffModal('${log.id}')` : ''}">
                <td style="text-align: right; font-size: 0.82rem;">
                    <div style="direction: ltr; text-align: right; color: var(--text-secondary);">${log.time}</div>
                    ${timing.badgeHTML}
                </td>
                <td><b style="color: ${badgeColor};">${log.type}</b></td>
                <td>
                    <div>${log.details}</div>
                    ${shortSummary}
                </td>
                <td style="direction: ltr; text-align: right; font-weight: bold; color: ${log.amount < 0 ? 'var(--danger)' : (log.amount > 0 ? 'var(--warning)' : 'var(--accent)')};">
                    ${log.amount !== 0 ? (log.amount > 0 ? '+' : '') + Math.round(log.amount).toLocaleString('en-US') + ' EGP' : '0 EGP'}
                </td>
                <td style="text-align: center;">
                    ${hasSnapshot 
                        ? `<button class="btn" style="background: rgba(239, 68, 68, 0.25); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.5); padding: 5px 11px; font-size: 0.78rem;" onclick="event.stopPropagation(); openAuditDiffModal('${log.id}')"><i class="fas fa-search"></i> كشف التغييرات</button>` 
                        : `<span style="color: var(--text-secondary); font-size: 0.75rem;">-</span>`}
                </td>
            </tr>
        `;
    });
}

function openAuditDiffModal(logId) {
    const log = (systemDB.auditLogs || []).find(l => l.id === logId);
    if (!log) return;

    const timing = analyzeModificationTiming(log);
    const diffInfo = computeDetailedDiff(log.beforeSnapshot, log.afterSnapshot);

    document.getElementById('diffModalTitle').innerHTML = `<i class="fas fa-code-compare"></i> ${log.type}`;
    document.getElementById('diffModalSub').innerText = `${log.details} — وقت تسجيل التعديل: ${log.time}`;
    document.getElementById('diffTimingBanner').innerHTML = `
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px;">
            ${timing.badgeHTML}
            <span style="font-size: 0.82rem; color: #e2e8f0;">${timing.detailText}</span>
        </div>
    `;

    document.getElementById('diffChangesSummaryBox').innerHTML = `
        <div style="font-weight: bold; color: #fbbf24; margin-bottom: 6px; font-size: 0.9rem;">
            <i class="fas fa-magnifying-glass-chart"></i> ملخص التعديلات المكتشفة في الفاتورة:
        </div>
        <ul style="margin-right: 18px; font-size: 0.85rem; color: #f8fafc; line-height: 1.7;">
            ${diffInfo.summaryItems.map(item => `<li>${item}</li>`).join('')}
        </ul>
    `;

    document.getElementById('beforeInvoiceBox').innerHTML = renderSnapshotHTML(log.beforeSnapshot, "لا توجد بيانات سابقة", diffInfo, 'before');
    document.getElementById('afterInvoiceBox').innerHTML = renderSnapshotHTML(log.afterSnapshot, "تم حذف الفاتورة بالكامل", diffInfo, 'after');

    document.getElementById('auditDiffModal').style.display = 'flex';
}

function renderSnapshotHTML(snap, emptyMsg, diffInfo, side) {
    if (!snap) {
        return `<div style="padding: 30px; text-align: center; color: var(--text-secondary);">${emptyMsg}</div>`;
    }

    let itemsRows = '';
    (snap.items || []).forEach((it, idx) => {
        const key = ((it.code || '') + '___' + (it.nameAr || '')).toLowerCase();
        const isChanged = diffInfo && diffInfo.changedCodes.has(key);
        const isAdded = side === 'after' && diffInfo && diffInfo.addedCodes.has(key);
        const isRemoved = side === 'before' && diffInfo && diffInfo.removedCodes.has(key);

        let rowClass = '';
        let statusTag = '';
        if (isRemoved) {
            rowClass = 'diff-removed-row';
            statusTag = `<span style="background:#ef4444; color:#fff; font-size:0.68rem; padding:1px 5px; border-radius:4px; margin-right:4px;">حُذف</span>`;
        } else if (isAdded) {
            rowClass = 'diff-added-row';
            statusTag = `<span style="background:#10b981; color:#fff; font-size:0.68rem; padding:1px 5px; border-radius:4px; margin-right:4px;">جديد</span>`;
        } else if (isChanged) {
            rowClass = 'diff-highlight-row';
            statusTag = `<span style="background:#f59e0b; color:#000; font-weight:bold; font-size:0.68rem; padding:1px 5px; border-radius:4px; margin-right:4px;">مُعدّل</span>`;
        }

        const priceDisplay = (isChanged && side === 'after')
            ? `<span class="diff-cell-changed">${it.sellPrice}</span>`
            : `${it.sellPrice}`;
        const qtyDisplay = (isChanged && side === 'after')
            ? `<span class="diff-cell-changed">${it.qty}</span>`
            : `${it.qty}`;
        const lineTotal = Math.round(it.qty * it.sellPrice);
        const totalDisplay = (isChanged && side === 'after')
            ? `<span class="diff-cell-changed">${lineTotal}</span>`
            : `${lineTotal}`;

        itemsRows += `
            <tr class="${rowClass}">
                <td style="padding: 6px; border-bottom: 1px solid rgba(255,255,255,0.08);">${idx + 1}</td>
                <td style="padding: 6px; border-bottom: 1px solid rgba(255,255,255,0.08); direction: ltr; text-align: right; color: #38bdf8;">${it.code}</td>
                <td style="padding: 6px; border-bottom: 1px solid rgba(255,255,255,0.08);">${it.nameAr} ${statusTag}</td>
                <td style="padding: 6px; border-bottom: 1px solid rgba(255,255,255,0.08); direction: ltr; text-align: center; font-weight: bold;">${qtyDisplay}</td>
                <td style="padding: 6px; border-bottom: 1px solid rgba(255,255,255,0.08); direction: ltr; text-align: center;">${priceDisplay}</td>
                <td style="padding: 6px; border-bottom: 1px solid rgba(255,255,255,0.08); direction: ltr; text-align: center; font-weight: bold;">${totalDisplay}</td>
            </tr>
        `;
    });

    const fc = diffInfo ? diffInfo.fieldChanges : {};
    const customerBadge = (fc.customer && side === 'after')
        ? `<span class="diff-cell-changed">${snap.customer || 'عميل نقدي'}</span>`
        : `${snap.customer || 'عميل نقدي'}`;
    const discountVal = (fc.discount && side === 'after')
        ? `<span class="diff-cell-changed">${snap.discount || 0} EGP</span>`
        : `<b style="direction: ltr; color: var(--warning);">${snap.discount || 0} EGP</b>`;
    const totalVal = (fc.totalAmount && side === 'after')
        ? `<span class="diff-cell-changed">${snap.totalAmount || 0} EGP</span>`
        : `<b style="direction: ltr; color: #fff;">${snap.totalAmount || 0} EGP</b>`;
    const paidRaw = snap.paidAmount !== undefined ? snap.paidAmount : snap.totalAmount;
    const paidVal = (fc.paidAmount && side === 'after')
        ? `<span class="diff-cell-changed">${paidRaw} EGP</span>`
        : `<b style="direction: ltr; color: var(--accent);">${paidRaw} EGP</b>`;
    const debtVal = (fc.remainingDebt && side === 'after')
        ? `<span class="diff-cell-changed">${snap.remainingDebt || 0} EGP</span>`
        : `<b style="direction: ltr; color: var(--danger);">${snap.remainingDebt || 0} EGP</b>`;

    return `
        <div style="font-size: 0.85rem; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
            <span><b>رقم الفاتورة:</b> <span style="direction: ltr;">${snap.invNumber}</span></span>
            <span><b>العميل:</b> ${customerBadge}</span>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 0.8rem; margin-bottom: 12px;">
            <thead>
                <tr style="background: rgba(0,0,0,0.3);">
                    <th style="padding: 6px;">م</th>
                    <th style="padding: 6px;">الكود</th>
                    <th style="padding: 6px;">الصنف</th>
                    <th style="padding: 6px; text-align: center;">الكمية</th>
                    <th style="padding: 6px; text-align: center;">السعر</th>
                    <th style="padding: 6px; text-align: center;">الإجمالي</th>
                </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
        </table>
        <div style="background: rgba(0,0,0,0.25); padding: 10px; border-radius: 8px; font-size: 0.85rem; display: flex; flex-direction: column; gap: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: center;"><span>الخصم:</span>${discountVal}</div>
            <div style="display: flex; justify-content: space-between; align-items: center;"><span>الإجمالي النهائي:</span>${totalVal}</div>
            <div style="display: flex; justify-content: space-between; align-items: center;"><span>المدفوع:</span>${paidVal}</div>
            <div style="display: flex; justify-content: space-between; align-items: center;"><span>المتبقي:</span>${debtVal}</div>
        </div>
    `;
}

function closeAuditDiffModal() {
    document.getElementById('auditDiffModal').style.display = 'none';
}