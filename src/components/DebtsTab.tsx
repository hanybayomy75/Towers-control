import React, { useState, useEffect } from 'react';
import { Debt, Resident, Building } from '../types';
import { f, fn, roundRect, dlBlob, getAptDetails, getBuildingTotalApts } from '../utils';
import { Plus, Trash, Check, Edit2, Share2, FileText, Image, DollarSign, Calculator } from 'lucide-react';

interface DebtsTabProps {
  building: Building;
  residents: Resident[];
  debts: Debt[];
  onAddDebt: (floor: number, ltr: string, name: string, amount: number, note: string) => void;
  onPayDebt: (id: number) => void;
  onDeleteDebt: (id: number) => void;
  onAddExtraDebt: (id: number, amt: number, note: string) => void;
  onEditDebt: (id: number, floor: number, ltr: string, name: string, amount: number, note: string) => void;
}

export default function DebtsTab({
  building,
  residents,
  debts,
  onAddDebt,
  onPayDebt,
  onDeleteDebt,
  onAddExtraDebt,
  onEditDebt,
}: DebtsTabProps) {
  // Helper to get apartments on a floor
  const getFloorApts = (floor: number) => {
    const arr: { ltr: string; label: string }[] = [];
    const total = getBuildingTotalApts(building);
    for (let idx = 0; idx < total; idx++) {
      const details = getAptDetails(building, idx);
      if (details.floor === floor) {
        arr.push({ ltr: details.ltr, label: details.label });
      }
    }
    return arr;
  };

  // Manual adding fields
  const [dFloor, setDFloor] = useState('');
  const [dLtr, setDLtr] = useState<string>('');
  const [dName, setDName] = useState('');
  const [dAmt, setDAmt] = useState('');
  const [dNote, setDNote] = useState('');

  // Calc rent fields
  const [calcMonth, setCalcMonth] = useState('');
  const [calcMonthlyRate, setCalcMonthlyRate] = useState('');
  const [calcResult, setCalcResult] = useState('');

  // Modals / dialog states
  const [editDebtId, setEditDebtId] = useState<number | null>(null);
  const [edFloor, setEdFloor] = useState('');
  const [edLtr, setEdLtr] = useState<string>('');
  const [edName, setEdName] = useState('');
  const [edAmt, setEdAmt] = useState('');
  const [edNote, setEdNote] = useState('');

  const [extraDebtId, setExtraDebtId] = useState<number | null>(null);
  const [exAmt, setExAmt] = useState('');
  const [exNote, setExNote] = useState('');

  // Sync dLtr when dFloor changes
  useEffect(() => {
    const opts = getFloorApts(parseInt(dFloor) || 1);
    if (opts.length > 0) {
      if (!opts.some((o) => o.ltr === dLtr)) {
        setDLtr(opts[0].ltr);
      }
    } else {
      setDLtr('');
    }
  }, [dFloor, building]);

  // Sync edLtr when edFloor changes
  useEffect(() => {
    const opts = getFloorApts(parseInt(edFloor) || 1);
    if (opts.length > 0) {
      if (!opts.some((o) => o.ltr === edLtr)) {
        setEdLtr(opts[0].ltr);
      }
    } else {
      setEdLtr('');
    }
  }, [edFloor, building]);

  const handleAddDebtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const floor = parseInt(dFloor);
    const amount = parseFloat(dAmt);

    if (isNaN(floor) || floor < 1 || floor > building.floors) {
      alert(`يُرجى إدخال رقم دور صحيح (1-${building.floors})`);
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      alert('يُرجى إدخال مبلغ مديونية صحيح');
      return;
    }

    let aptIdx = -1;
    const totalApts = getBuildingTotalApts(building);
    for (let idx = 0; idx < totalApts; idx++) {
      const details = getAptDetails(building, idx);
      if (details.floor === floor && details.ltr === dLtr) {
        aptIdx = idx;
        break;
      }
    }
    if (aptIdx === -1) {
      for (let idx = 0; idx < totalApts; idx++) {
        const details = getAptDetails(building, idx);
        if (details.floor === floor) {
          aptIdx = idx;
          break;
        }
      }
    }
    // If name is empty, fetch the name of this resident from the master list
    const finalName = dName.trim() || (residents[aptIdx] ? residents[aptIdx].name : '') || `شقة ${floor}${dLtr}`;

    onAddDebt(floor, dLtr, finalName, amount, dNote.trim());

    // Reset inputs
    setDFloor('');
    setDName('');
    setDAmt('');
    setDNote('');
    setCalcResult('');
    setCalcMonth('');
    setCalcMonthlyRate('');
  };

  const handleCalcDebt = () => {
    if (!calcMonth) {
      alert('يُرجى اختيار آخر شهر دفع أولاً');
      return;
    }
    const rate = parseFloat(calcMonthlyRate);
    if (isNaN(rate) || rate <= 0) {
      alert('يُرجى إدخال المبلغ الشهري الصحيح');
      return;
    }

    const [fromY, fromM] = calcMonth.split('-').map(Number);
    const now = new Date();
    const toY = now.getFullYear();
    const toM = now.getMonth() + 1;

    const monthsCount = (toY - fromY) * 12 + (toM - fromM);
    if (monthsCount <= 0) {
      alert('الشهر المختار يجب أن يكون قديماً (قبل الشهر الحالي)');
      return;
    }

    const total = monthsCount * rate;
    setDAmt(total.toFixed(2));
    setCalcResult(`عدد الأشهر: ${monthsCount} × ${fn(rate)} = ${fn(total)} ج.م`);
  };

  const openEditModal = (d: Debt) => {
    setEditDebtId(d.id);
    setEdFloor((d.floor ?? 1).toString());
    setEdLtr(d.ltr ?? '');
    setEdName(d.name ?? '');
    setEdAmt((d.amount ?? 0).toString());
    setEdNote(d.note ?? '');
  };

  const handleSaveEdit = () => {
    const floor = parseInt(edFloor);
    const amount = parseFloat(edAmt);
    if (isNaN(floor) || floor < 1 || floor > building.floors) {
      alert(`يُرجى إدخال رقم دور صحيح (1-${building.floors})`);
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      alert('يُرجى إدخال مبلغ صحيح');
      return;
    }
    if (editDebtId === null) return;

    onEditDebt(editDebtId, floor, edLtr, edName.trim(), amount, edNote.trim());
    setEditDebtId(null);
  };

  const handleConfirmExtra = () => {
    const amt = parseFloat(exAmt);
    if (isNaN(amt) || amt <= 0) {
      alert('يُرجى إدخال مبلغ إضافي صحيح');
      return;
    }
    if (extraDebtId === null) return;

    onAddExtraDebt(extraDebtId, amt, exNote.trim());
    setExtraDebtId(null);
    setExAmt('');
    setExNote('');
  };

  // Export functions
  const shareDebtsText = () => {
    if (debts.length === 0) {
      alert('لا توجد مديونيات للمشاركة!');
      return;
    }
    const total = debts.reduce((sum, d) => sum + d.amount, 0);
    const nl = '\n';
    let txt = `🏢 *${building.name} — كشف المديونيات المعلق*${nl}`;
    txt += `التاريخ: ${new Date().toLocaleDateString('ar-EG')}${nl}${nl}`;

    debts.forEach((d, i) => {
      txt += `${i + 1}. شقة ${d.floor}${d.ltr} (الساكن: ${d.name})${nl}`;
      txt += `   💰 مديونية: ${fn(d.amount)} ج.م`;
      if (d.note) txt += ` (${d.note})`;
      if (d.extras && d.extras.length > 0) {
        d.extras.forEach((x) => {
          txt += `${nl}   + ${fn(x.amt)} ج.م (${x.note || 'إضافي'})`;
        });
      }
      txt += `${nl}`;
    });

    txt += `${nl}📊 الإجمالي المتبقي: ${fn(total)} ج.م${nl}`;
    txt += `_يرجى السداد من كافة السكان المتأخرين في أقرب وقت_ 🙏`;

    if (navigator.share) {
      navigator.share({ title: `كشف المديونيات — ${building.name}`, text: txt }).catch(() => {
        try {
          navigator.clipboard.writeText(txt);
          alert('تم نسخ النص المنسق للحافظة! افتح واتساب والصقه.');
        } catch {
          window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
        }
      });
    } else {
      try {
        navigator.clipboard.writeText(txt);
        alert('تم نسخ النص المنسق للحافظة! افتح واتساب والصقه للجروب.');
      } catch {
        window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
      }
    }
  };

  const downloadDebtImage = (d: Debt) => {
    const W = 700;
    const baseH = 60 + 38 * (4 + (d.note ? 1 : 0)) + (d.extras && d.extras.length ? 28 + d.extras.length * 36 : 0) + 34;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = baseH * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    const r = 14;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 0, 0, W, baseH, r, true, false);

    ctx.fillStyle = '#1a52bc';
    roundRect(ctx, 0, 0, W, 56, { tl: r, tr: r, bl: 0, br: 0 }, true, false);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`${building.name} — بيان مديونية معلقة`, W - 18, 36);

    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(new Date().toLocaleDateString('ar-EG'), 18, 36);

    ctx.fillStyle = '#d4a843';
    ctx.fillRect(0, 56, W, 3);

    let gy = 60;
    const rows = [
      ['الاسم', d.name],
      ['الدور / الشقة', `دور ${d.floor} — شقة ${d.floor}${d.ltr}`],
      ['إجمالي المديونية المعلقة', `${fn(d.amount)} ج.م`],
      ['تاريخ التسجيل', d.date || '—'],
    ];
    if (d.note) rows.push(['ملاحظة', d.note]);

    rows.forEach((row, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#f5f8ff' : '#ffffff';
      ctx.fillRect(0, gy, W, 38);

      ctx.fillStyle = '#888';
      ctx.font = '12px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(row[0], 16, gy + 24);

      ctx.fillStyle = '#1a1a1a';
      ctx.font = 'bold 15px Arial';
      ctx.textAlign = 'right';
      ctx.fillText(row[1], W - 16, gy + 24);

      gy += 38;
    });

    if (d.extras && d.extras.length > 0) {
      ctx.fillStyle = '#f0f4ff';
      ctx.fillRect(0, gy, W, 28);

      ctx.fillStyle = '#1a52bc';
      ctx.font = 'bold 12px Arial';
      ctx.textAlign = 'right';
      ctx.fillText('مديونيات إضافية معلقة:', W - 16, gy + 19);
      gy += 28;

      d.extras.forEach((x, i) => {
        ctx.fillStyle = i % 2 === 0 ? '#f8f9ff' : '#fff';
        ctx.fillRect(0, gy, W, 36);

        ctx.fillStyle = '#555';
        ctx.font = '12px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`${x.note || 'إضافي'} — ${x.date}`, 16, gy + 23);

        ctx.fillStyle = '#9b59b6';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'right';
        ctx.fillText(`${fn(x.amt)} ج.م`, W - 16, gy + 23);
        gy += 36;
      });
    }

    ctx.fillStyle = '#eef2ff';
    ctx.fillRect(0, gy, W, baseH - gy);

    ctx.fillStyle = '#1a52bc';
    ctx.font = '11px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`${building.name} — تطبيق الحسابات | إعداد م. هاني بيومي`, W / 2, gy + (baseH - gy) / 2 + 4);

    ctx.strokeStyle = '#1a52bc';
    ctx.lineWidth = 2;
    roundRect(ctx, 1, 1, W - 2, baseH - 2, r, false, true);

    canvas.toBlob((blob) => {
      if (blob) {
        dlBlob(blob, `debt-${d.floor}${d.ltr}.png`);
      }
    }, 'image/png');
  };

  const downloadAllDebtsReportImg = () => {
    if (debts.length === 0) return;
    const total = debts.reduce((sum, d) => sum + d.amount, 0);

    const W = 794;
    const H = Math.max(400, 120 + debts.length * 52 + 60);

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#1a52bc';
    ctx.fillRect(0, 0, W, 64);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`${building.name} — كشف المديونيات الإجمالي للعملاء`, W - 20, 40);

    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '13px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(new Date().toLocaleDateString('ar-EG'), 20, 40);

    ctx.fillStyle = '#d4a843';
    ctx.fillRect(0, 64, W, 3);

    ctx.fillStyle = '#fef9e7';
    ctx.fillRect(0, 67, W, 36);
    ctx.strokeStyle = '#d4a843';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 67, W, 36);

    ctx.fillStyle = '#7d6608';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`إجمالي قيمة المديونيات المستحقة: ${fn(total)} ج.م`, W / 2, 91);

    const hy = 103;
    ctx.fillStyle = '#e8edf8';
    ctx.fillRect(0, hy, W, 28);
    ctx.strokeStyle = '#c8d4f0';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, hy, W, 28);

    ctx.fillStyle = '#1a52bc';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'right';
    ctx.fillText('الاسم', W - 16, hy + 19);
    ctx.fillText('الشقة', W - 180, hy + 19);
    ctx.textAlign = 'center';
    ctx.fillText('المبلغ', 250, hy + 19);
    ctx.textAlign = 'left';
    ctx.fillText('ملاحظات / التاريخ', 16, hy + 19);

    let ry = 131;
    debts.forEach((d, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#f8f9fc' : '#ffffff';
      ctx.fillRect(0, ry, W, 52);

      ctx.strokeStyle = '#e8ecf4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ry + 52);
      ctx.lineTo(W, ry + 52);
      ctx.stroke();

      ctx.fillStyle = '#1a1a1a';
      ctx.font = 'bold 13px Arial';
      ctx.textAlign = 'right';
      ctx.fillText(d.name, W - 16, ry + 20);

      ctx.fillStyle = '#555';
      ctx.font = '11px Arial';
      ctx.fillText(`شقة ${d.floor}${d.ltr} — الدور ${d.floor}`, W - 16, ry + 38);

      ctx.fillStyle = '#c0392b';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`${fn(d.amount)} ج.م`, 250, ry + 26);

      ctx.fillStyle = '#666';
      ctx.font = '11px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(d.note || d.date, 16, ry + 22);

      if (d.extras && d.extras.length > 0) {
        ctx.fillStyle = '#9b59b6';
        ctx.font = '10px Arial';
        const exTxt = `+ إضافيات: ${d.extras.map((x) => `${fn(x.amt)} (${x.note})`).join(' | ')}`;
        ctx.fillText(exTxt, 16, ry + 38);
      }

      ry += 52;
    });

    ctx.fillStyle = '#f0f4ff';
    ctx.fillRect(0, H - 32, W, 32);
    ctx.fillStyle = '#7a8099';
    ctx.font = '11px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`${building.name} — تطبيق الحسابات`, W / 2, H - 12);

    ctx.strokeStyle = '#c8d4f0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    canvas.toBlob((blob) => {
      if (blob) {
        dlBlob(blob, `debts-report-${new Date().toISOString().slice(0, 10)}.png`);
      }
    }, 'image/png');
  };

  const downloadAllDebtsReportPDF = () => {
    if (debts.length === 0) return;
    const total = debts.reduce((sum, d) => sum + d.amount, 0);

    const rows = debts
      .map(
        (d) => `<tr>
      <td>${d.name}</td>
      <td>الدور ${d.floor} — شقة ${d.floor}${d.ltr}</td>
      <td style="color:#c0392b;font-weight:700;">${fn(d.amount)} ج.م</td>
      <td>${d.note || '—'}</td>
      <td>${d.date || ''}</td>
    </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html><html lang="ar" dir="rtl">
<head><meta charset="UTF-8"><meta name="color-scheme" content="light">
<title>كشف المديونيات</title>
<style>
@page{size:A4;margin:12mm;}
html,body{background:#fff !important;font-family:Arial,sans-serif;color:#1a1a1a;print-color-adjust:exact;}
h2{color:#1a52bc;border-bottom:3px solid #d4a843;padding-bottom:6px;margin-bottom:12px;}
table{width:100%;border-collapse:collapse;}
th{background:#1a52bc;color:#fff;padding:8px;text-align:right;font-size:11pt;}
td{padding:7px 8px;border-bottom:1px solid #e0e0e0;font-size:10pt;}
tr:nth-child(even){background:#f5f7fa;}
.total{background:#fef9e7;border:2px solid #d4a843;border-radius:6px;padding:10px;text-align:center;font-size:13pt;font-weight:700;color:#7d6608;margin-top:12px;}
</style></head><body>
<h2>🏢 ${building.name} — كشف المديونيات</h2>
<p style="color:#888;font-size:9pt;margin-bottom:8px;">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</p>
<table>
  <thead>
    <tr><th>الاسم</th><th>الشقة</th><th>المبلغ</th><th>ملاحظات</th><th>التاريخ</th></tr>
  </thead>
  <tbody>${rows}</tbody>
</table>
<div class="total">إجمالي المديونيات: ${fn(total)} ج.م</div>
<div style="text-align:center;font-size:8pt;color:#aaa;margin-top:16px;">${building.name} — حسابات العمارة</div>
<script>window.onload=function(){setTimeout(function(){window.print();},500);};<\/script>
</body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    dlBlob(blob, `debts-report-${new Date().toISOString().slice(0, 10)}.html`);
  };

  const totalDebtsValue = debts.reduce((s, d) => s + d.amount, 0);

  return (
    <div className="space-y-6 animate-fade-in py-4">
      {/* Debt Adding Form */}
      <div className="theme-card rounded-xl border theme-border overflow-hidden">
        <div className="theme-input px-4 py-3 border-b theme-border flex items-center gap-2 bg-white/[0.01]">
          <span className="bg-amber-500/20 text-amber-400 w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs">➕</span>
          <span className="font-bold text-sm">تسجيل مديونية معلقة جديدة</span>
        </div>

        <form onSubmit={handleAddDebtSubmit} className="p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">الدور (1-{building.floors})</label>
              <input
                type="number"
                value={dFloor}
                onChange={(e) => setDFloor(e.target.value)}
                placeholder="رقم الدور"
                className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
                min="1"
                max={building.floors}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">الشقة</label>
              <select
                value={dLtr}
                onChange={(e) => setDLtr(e.target.value)}
                className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
              >
                {getFloorApts(parseInt(dFloor) || 1).map((opt) => (
                  <option key={opt.ltr} value={opt.ltr}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">الاسم (اختياري - يقرأ من السكان تلقائياً)</label>
              <input
                type="text"
                value={dName}
                onChange={(e) => setDName(e.target.value)}
                placeholder="اسم الساكن"
                className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Calculator helper nested */}
          <div className="p-3 rounded-lg border border-amber-500/10 bg-amber-500/[0.01] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold theme-gold">
              <Calculator className="w-3.5 h-3.5" />
              أداة حاسبة المديونيات السريعة (حسب الشهور المتأخرة)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] theme-muted font-bold">آخر شهر قام الساكن بدفعه</label>
                <input
                  type="month"
                  value={calcMonth}
                  onChange={(e) => setCalcMonth(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1 px-2.5 text-xs theme-text"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] theme-muted font-bold">المعدل المالي الشهري (ج.م)</label>
                <input
                  type="number"
                  placeholder="مثال: 500"
                  value={calcMonthlyRate}
                  onChange={(e) => setCalcMonthlyRate(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1 px-2.5 text-xs theme-text"
                />
              </div>
              <button
                type="button"
                onClick={handleCalcDebt}
                className="py-1 px-3 bg-indigo-500 hover:bg-indigo-600 text-white font-bold text-xs rounded transition-colors h-[28px]"
              >
                احسب القيمة
              </button>
            </div>
            {calcResult && <p className="text-[11px] font-bold text-green-400 mt-1">{calcResult}</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">مبلغ المديونية الإجمالي الأولي (ج.م)</label>
              <input
                type="number"
                value={dAmt}
                onChange={(e) => setDAmt(e.target.value)}
                placeholder="أدخل القيمة أو احسبها بالأداة أعلاه"
                className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
                min="0"
                step="any"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">ملاحظات توضيحية للمديونية</label>
              <input
                type="text"
                value={dNote}
                onChange={(e) => setDNote(e.target.value)}
                placeholder="مثال: متأخرات صيانة المصعد + حارس البوابة"
                className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-black font-extrabold text-sm rounded-lg transition-colors flex items-center justify-center gap-1.5"
          >
            تسجيل المديونية معلقاً ✓
          </button>
        </form>
      </div>

      {/* Reports and Summary Banner */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between theme-card rounded-xl p-4 border theme-border">
        <div className="font-extrabold text-red-400 bg-red-500/10 border border-red-500/20 py-2 px-4 rounded-lg text-center w-full sm:w-auto">
          إجمالي المديونيات المعلقة: {fn(totalDebtsValue)} ج.م
        </div>
        <div className="flex flex-wrap gap-2.5 w-full sm:w-auto justify-end">
          <button
            onClick={downloadAllDebtsReportImg}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors w-full sm:w-auto justify-center"
          >
            <Image className="w-4 h-4" />
            🖼️ تحميل ككشف صورة
          </button>
          <button
            onClick={downloadAllDebtsReportPDF}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors w-full sm:w-auto justify-center"
          >
            <FileText className="w-4 h-4" />
            📄 تحميل كـ PDF
          </button>
          <button
            onClick={shareDebtsText}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors w-full sm:w-auto justify-center"
          >
            <Share2 className="w-4 h-4" />
            📤 مشاركة الكشف المنسق
          </button>
        </div>
      </div>

      {/* Debts Table list */}
      <div className="space-y-4">
        {debts.length === 0 ? (
          <div className="theme-card rounded-xl p-8 text-center text-sm theme-muted border theme-border">
            📂 لا توجد أي مديونيات معلقة مسجلة حالياً.
          </div>
        ) : (
          debts.map((d) => (
            <div
              key={d.id}
              className="theme-card rounded-xl border theme-border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-sm theme-text">{d.name}</h4>
                  <span className="text-[10px] font-black bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded">
                    شقة {d.floor}{d.ltr} — الدور {d.floor}
                  </span>
                  <span className="text-[10px] theme-muted">{d.date}</span>
                </div>
                {d.note && <p className="text-xs theme-muted">📝 {d.note}</p>}

                {/* Additional list */}
                {d.extras && d.extras.length > 0 && (
                  <div className="text-[11px] text-purple-400 space-y-0.5 pt-1.5 border-t theme-border border-dashed mt-2">
                    <p className="font-bold">مبالغ إضافية معلقة:</p>
                    {d.extras.map((ex, exIdx) => (
                      <p key={exIdx}>
                        • {fn(ex.amt)} ج.م — {ex.note} ({ex.date})
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 justify-between md:justify-end border-t md:border-0 pt-3 md:pt-0 theme-border">
                <div className="text-left font-mono">
                  <span className="text-base font-black text-red-400">{fn(d.amount)} ج.م</span>
                  {d.extras && d.extras.length > 0 && (
                    <span className="text-[10px] theme-muted block">
                      منها إضافيات: {fn(d.extras.reduce((s, x) => s + x.amt, 0))} ج.م
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setExtraDebtId(d.id);
                      setExAmt('');
                      setExNote('');
                    }}
                    title="إضافة مديونية ملحقة"
                    className="p-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded border border-purple-500/25 text-xs font-bold px-2.5 flex items-center gap-0.5"
                  >
                    + إضافي
                  </button>
                  <button
                    onClick={() => openEditModal(d)}
                    title="تعديل المديونية"
                    className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded border border-amber-500/25"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => downloadDebtImage(d)}
                    title="تحميل كصورة مستقلة"
                    className="p-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded border border-indigo-500/25"
                  >
                    <Image className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`هل قام ${d.name} بسداد مبلغ المديونية ${fn(d.amount)} ج.م بالكامل؟`)) {
                        onPayDebt(d.id);
                      }
                    }}
                    className="py-1 px-2.5 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded transition-colors flex items-center gap-0.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    سدد ✓
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`هل تريد بالتأكيد شطب مديونية ${d.name}؟`)) {
                        onDeleteDebt(d.id);
                      }
                    }}
                    className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded border border-red-500/25"
                  >
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit Debt Modal Dialog */}
      {editDebtId !== null && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="theme-card rounded-xl border theme-border p-6 max-w-sm w-full space-y-4">
            <h4 className="text-sm font-bold theme-gold-light">✏️ تعديل المديونية المعلقة</h4>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs theme-muted font-bold">الدور</label>
                  <input
                    type="number"
                    value={edFloor}
                    onChange={(e) => setEdFloor(e.target.value)}
                    className="w-full theme-input border theme-border rounded py-1 px-2.5 text-sm theme-text"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs theme-muted font-bold">الشقة</label>
                  <select
                    value={edLtr}
                    onChange={(e) => setEdLtr(e.target.value)}
                    className="w-full theme-input border theme-border rounded py-1 px-2.5 text-sm theme-text"
                  >
                    {getFloorApts(parseInt(edFloor) || 1).map((opt) => (
                      <option key={opt.ltr} value={opt.ltr}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-bold">الاسم</label>
                <input
                  type="text"
                  value={edName}
                  onChange={(e) => setEdName(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1 px-2.5 text-sm theme-text"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-bold">المبلغ الإجمالي (ج.م)</label>
                <input
                  type="number"
                  value={edAmt}
                  onChange={(e) => setEdAmt(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1 px-2.5 text-sm theme-text font-bold"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-bold">الملاحظات</label>
                <input
                  type="text"
                  value={edNote}
                  onChange={(e) => setEdNote(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1 px-2.5 text-sm theme-text"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={handleSaveEdit}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs rounded-lg"
              >
                حفظ التعديل
              </button>
              <button
                onClick={() => setEditDebtId(null)}
                className="px-4 py-2 border theme-border theme-text rounded-lg text-xs"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extra Debt Modal Dialog */}
      {extraDebtId !== null && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="theme-card rounded-xl border theme-border p-6 max-w-sm w-full space-y-4">
            <h4 className="text-sm font-bold theme-gold-light">➕ مديونية إضافية معلقة</h4>
            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-bold">المبلغ الإضافي (ج.م)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={exAmt}
                  onChange={(e) => setExAmt(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1.5 px-3 text-sm theme-text font-bold"
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-bold">البيان / ملاحظة الملحق</label>
                <input
                  type="text"
                  placeholder="مثال: فاتورة المياه لشهر مايو، كود الغاز..."
                  value={exNote}
                  onChange={(e) => setExNote(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1.5 px-3 text-sm theme-text"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={handleConfirmExtra}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-lg"
              >
                إضافة المبلغ الملحق
              </button>
              <button
                onClick={() => setExtraDebtId(null)}
                className="px-4 py-2 border theme-border theme-text rounded-lg text-xs"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
