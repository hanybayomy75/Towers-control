import React, { useState } from 'react';
import { Resident, MonthlyAptData, Debt, Building } from '../types';
import { f, fn, roundRect, dlBlob, getAptDetails, getBuildingTotalApts } from '../utils';
import { Settings, FileText, Check, X, Phone, User, MessageSquare, Image, EyeOff, Save } from 'lucide-react';

interface ReceiptsTabProps {
  building: Building;
  residents: Resident[];
  monthlyApts: MonthlyAptData[];
  updateMonthlyApt: (idx: number, data: Partial<MonthlyAptData>) => void;
  globalNote: string;
  setGlobalNote: (note: string) => void;
  debts: Debt[];
  currentMonthName: string;
  currentYear: number;
  onExportWordReceipts: () => void;
  onExportPDFReceipts: () => void;
}

export default function ReceiptsTab({
  building,
  residents,
  monthlyApts,
  updateMonthlyApt,
  globalNote,
  setGlobalNote,
  debts,
  currentMonthName,
  currentYear,
  onExportWordReceipts,
  onExportPDFReceipts,
}: ReceiptsTabProps) {
  const [editingAptIdx, setEditingAptIdx] = useState<number | null>(null);
  const [editAmt, setEditAmt] = useState('');
  const [editPaid, setEditPaid] = useState(1);
  const [editNote, setEditNote] = useState('');
  const [editSkip, setEditSkip] = useState(0);

  const openEditModal = (idx: number) => {
    const apt = monthlyApts[idx];
    const res = residents[idx];
    setEditingAptIdx(idx);
    const defaultAmt = res?.defaultAmount ?? 200;
    const amt = (apt && apt.amount > 0) ? apt.amount : defaultAmt;
    setEditAmt(amt.toString());
    setEditPaid(apt?.paid ?? 1);
    setEditNote(apt?.note ?? '');
    setEditSkip(apt?.skip ?? 0);
  };

  const handleSaveModal = () => {
    if (editingAptIdx === null) return;
    updateMonthlyApt(editingAptIdx, {
      amount: parseFloat(editAmt) || 0,
      paid: editPaid,
      note: editNote.trim(),
      skip: editSkip,
    });
    setEditingAptIdx(null);
  };

  // Removed handleApplyDefault since default receipt amount settings moved to Residents tab

  // individual receipt generators
  const getReceiptData = (idx: number) => {
    const apt = monthlyApts[idx];
    const res = residents[idx];
    const aptDetails = getAptDetails(building, idx);
    const fl = aptDetails.floor;
    const ltr = aptDetails.ltr;
    const aptDebt = debts.find((d) => d.aptIdx === idx && !d.paid);
    const debtNoteText = aptDebt ? `💳 مديونية: ${fn(aptDebt.amount)} ج.م${aptDebt.note ? ` (${aptDebt.note})` : ''}` : '';
    const finalNote = apt.note || debtNoteText || globalNote;
    const finalAmount = apt.amount > 0 ? apt.amount : res.defaultAmount;

    return {
      name: res.name || '—',
      phone: res.phone || '—',
      amount: finalAmount,
      paid: apt.paid === 1,
      note: finalNote,
      fl,
      ltr,
    };
  };

  const generateReceiptImage = (idx: number, autoDownload: boolean, callback?: (blob: Blob, msg: string, phone: string) => void) => {
    const data = getReceiptData(idx);
    const today = new Date().toLocaleDateString('ar-EG');
    const paidTxt = data.paid ? 'مسدد ✓' : 'لم يُسدد بعد ✗';
    const paidClr = data.paid ? '#1e6e3e' : '#8b1a1a';
    const paidBg = data.paid ? '#e9f7ef' : '#fdecea';
    const amtText = data.amount > 0 ? `${fn(data.amount)} ج.م` : '— ج.م';

    const W = 800;
    let baseH = 520;
    if (data.note) baseH += 60;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = baseH * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Draw background card
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 0, 0, W, baseH, 16, true, false);

    // Header bar
    ctx.fillStyle = '#2c2c2c';
    roundRect(ctx, 0, 0, W, 72, { tl: 16, tr: 16, bl: 0, br: 0 }, true, false);

    ctx.fillStyle = '#d4a843';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`${building.name} 🏢`, W - 22, 46);

    ctx.fillStyle = '#aaaaaa';
    ctx.font = '15px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('إيصال تحصيل شهري', 22, 46);

    // Gold separator line
    ctx.fillStyle = '#d4a843';
    ctx.fillRect(0, 72, W, 2);

    // Info rows
    const rows = [
      ['الشقة', `شقة ${data.fl}${data.ltr} — الدور ${data.fl}`],
      ['الساكن', data.name],
      ['الشهر', `${currentMonthName} ${currentYear}`],
      ['التاريخ', today],
    ];

    let rowY = 90;
    rows.forEach((row, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#f9f9f9' : '#ffffff';
      ctx.fillRect(0, rowY, W, 42);

      ctx.fillStyle = '#888888';
      ctx.font = '14px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(row[0], 20, rowY + 26);

      ctx.fillStyle = '#1a1a1a';
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'right';
      ctx.fillText(row[1], W - 20, rowY + 26);

      rowY += 42;
    });

    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, rowY + 6);
    ctx.lineTo(W - 20, rowY + 6);
    ctx.stroke();

    rowY += 18;

    // Amount box
    ctx.fillStyle = '#fffbea';
    roundRect(ctx, 20, rowY, W - 40, 56, 10, true, false);
    ctx.strokeStyle = '#d4a843';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 20, rowY, W - 40, 56, 10, false, true);

    ctx.fillStyle = '#7d6608';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`💰  ${amtText}`, W / 2, rowY + 37);

    rowY += 70;

    // Paid status box
    ctx.fillStyle = paidBg;
    roundRect(ctx, 20, rowY, W - 40, 52, 10, true, false);
    ctx.strokeStyle = paidClr;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 20, rowY, W - 40, 52, 10, false, true);

    ctx.fillStyle = paidClr;
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(paidTxt, W / 2, rowY + 34);

    rowY += 66;

    // Note box
    if (data.note) {
      ctx.fillStyle = '#fffdf0';
      roundRect(ctx, 20, rowY, W - 40, 50, 8, true, false);
      ctx.strokeStyle = '#e8d5a3';
      ctx.lineWidth = 1;
      roundRect(ctx, 20, rowY, W - 40, 50, 8, false, true);

      ctx.fillStyle = '#666655';
      ctx.font = '15px Arial';
      ctx.textAlign = 'right';
      ctx.fillText(`📝  ${data.note}`, W - 30, rowY + 31);

      rowY += 64;
    }

    // Watermark oval stamp
    const sX = 95;
    const sY = Math.floor(baseH / 2) + 10;
    const sW = 140;
    const sH = 86;

    ctx.save();
    ctx.translate(sX, sY);
    ctx.rotate((-25 * Math.PI) / 180);

    ctx.strokeStyle = 'rgba(26, 82, 188, 0.38)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, sW / 2, sH / 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(26, 82, 188, 0.20)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, sW / 2 - 8, sH / 2 - 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(26, 82, 188, 0.42)';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(building.name, 0, 8);
    ctx.restore();

    // Footer
    ctx.fillStyle = '#f0f0f0';
    roundRect(ctx, 0, rowY, W, baseH - rowY, { tl: 0, tr: 0, bl: 16, br: 16 }, true, false);

    ctx.fillStyle = '#bbbbbb';
    ctx.font = '11px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`${building.name} — تطبيق إدارة الحسابات`, W / 2, rowY + (baseH - rowY) / 2 + 4);

    ctx.strokeStyle = '#2c2c2c';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 1, 1, W - 2, baseH - 2, 16, false, true);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const fname = `receipt-img-${data.fl}${data.ltr}-${currentMonthName}-${currentYear}.png`;

      // Build WA text template
      const nl = '\n';
      let msg = `🏢 *${building.name}*${nl}`;
      msg += `إيصال تحصيل 📜 — ${currentMonthName} ${currentYear}${nl}${nl}`;
      msg += `🏠 الشقة: شقة ${data.fl}${data.ltr} (الدور ${data.fl})${nl}`;
      msg += `👤 الساكن: ${data.name}${nl}`;
      msg += `💰 المبلغ المطلوب: ${data.amount ? fn(data.amount) + ' ج.م' : '—'}${nl}`;
      msg += `📝 الحالة: ${data.paid ? '✅ تم السداد، شكراً لكم' : '❌ لم يتم السداد بعد'}${nl}`;
      if (data.note) msg += `📋 ملاحظات: ${data.note}${nl}`;
      msg += `${nl}شكراً لتعاونكم المثمر 🌸`;

      if (autoDownload) {
        dlBlob(blob, fname);
      }

      if (callback) {
        let phoneNo = data.phone.replace(/[^0-9]/g, '');
        if (phoneNo.startsWith('0')) phoneNo = '2' + phoneNo;
        callback(blob, msg, phoneNo);
      }
    }, 'image/png');
  };

  const handleShareReceipt = (idx: number) => {
    const data = getReceiptData(idx);
    if (data.phone === '—' || !data.phone) {
      alert('لا يوجد رقم موبايل مسجل لهذا الساكن في تاب البيانات!');
      return;
    }
    generateReceiptImage(idx, true, (blob, msg, phone) => {
      const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
      window.open(waUrl, '_blank');
    });
  };

  const downloadReceiptPDF = (idx: number) => {
    const data = getReceiptData(idx);
    const today = new Date().toLocaleDateString('ar-EG');
    const paidTxt = data.paid ? 'مسدد ✓' : 'لم يُسدد بعد ✗';
    const paidClr = data.paid ? '#1e6e3e' : '#8b1a1a';
    const paidBg = data.paid ? '#e9f7ef' : '#fdecea';
    const paidBorder = data.paid ? '#a9dfbf' : '#f1948a';
    const amtText = data.amount > 0 ? `${fn(data.amount)} ج.م` : '— ج.م';

    const html = `<!DOCTYPE html><html lang="ar" dir="rtl" style="background:#fff;color-scheme:light;">
<head><meta charset="UTF-8"><meta name="color-scheme" content="light">
<title>إيصال شقة ${data.fl}${data.ltr} — ${currentMonthName} ${currentYear}</title>
<style>
@page{size:A5 portrait;margin:6mm;}
*{margin:0;padding:0;box-sizing:border-box;}
html,body{background:#fff !important;font-family:Arial,sans-serif;color:#1a1a1a;print-color-adjust:exact;-webkit-print-color-adjust:exact;}
.card{border:2px solid #2c2c2c;border-radius:8px;overflow:hidden;position:relative;}
.hd{background:#2c2c2c;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;}
.ht{color:#d4a843;font-size:14pt;font-weight:900;}
.hs{color:#aaa;font-size:8pt;}
.hb{background:#d4a843;color:#1a1a1a;font-size:11pt;font-weight:900;border-radius:5px;padding:2px 10px;}
.gb{height:3px;background:linear-gradient(90deg,#d4a843,#f0d080,#d4a843);}
.bd{padding:8px 12px;}
.ig{display:grid;grid-template-columns:1fr 1fr;border:1px solid #e0e0e0;border-radius:5px;overflow:hidden;margin-bottom:7px;}
.ic{padding:5px 8px;border-bottom:1px solid #eee;}
.ic:nth-last-child(-n+2){border-bottom:none;}
.ic:nth-child(odd){background:#f9f9f9;border-left:1px solid #eee;}
.ic:nth-child(even){background:#fff;}
.il{font-size:7pt;color:#999;}
.iv{font-size:9.5pt;font-weight:700;color:#1a1a1a;}
.br{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:7px;}
.ab{background:#fffbea;border:1.5px solid #d4a843;border-radius:5px;padding:6px;text-align:center;}
.al{font-size:7pt;color:#a08020;}
.av{font-size:14pt;font-weight:900;color:#7d6608;}
.sb{border-radius:5px;padding:6px;text-align:center;display:flex;align-items:center;justify-content:center;background:${paidBg};border:1.5px solid ${paidBorder};}
.st{font-size:13pt;font-weight:900;color:${paidClr};}
.nb{background:#fffdf0;border:1px solid #e8d5a3;border-radius:4px;padding:4px 8px;margin-bottom:7px;font-size:8pt;color:#555;}
.wm{position:absolute;left:8px;top:45%;transform:translateY(-50%) rotate(-25deg);opacity:0.35;}
.wm-o{width:72px;height:44px;border-radius:50%;border:2.5px solid #1a52bc;display:flex;align-items:center;justify-content:center;position:relative;}
.wm-i{position:absolute;inset:4px;border-radius:50%;border:1px dashed #1a52bc;}
.wm-t{font-size:7pt;font-weight:900;color:#1a52bc;text-align:center;}
.ft{background:#f5f5f5;border-top:1px solid #e0e0e0;text-align:center;padding:3px;font-size:6pt;color:#bbb;}
</style></head><body>
<div class="card">
  <div class="wm"><div class="wm-o"><div class="wm-i"></div><span class="wm-t">${building.name}</span></div></div>
  <div class="hd"><div><div class="ht">🏢 ${building.name}</div><div class="hs">إيصال تحصيل شهري</div></div>
  <div class="hb">شقة ${data.fl}${data.ltr}</div></div>
  <div class="gb"></div>
  <div class="bd">
    <div class="ig">
      <div class="ic"><div class="il">الشقة</div><div class="iv">شقة ${data.fl}${data.ltr} — الدور ${data.fl}</div></div>
      <div class="ic"><div class="il">الساكن</div><div class="iv">${data.name}</div></div>
      <div class="ic"><div class="il">الشهر</div><div class="iv">${currentMonthName} ${currentYear}</div></div>
      <div class="ic"><div class="il">التاريخ</div><div class="iv">${today}</div></div>
    </div>
    <div class="br">
      <div class="ab"><div class="al">المبلغ المطلوب</div><div class="av">${amtText}</div></div>
      <div class="sb"><div class="st">${paidTxt}</div></div>
    </div>
    ${data.note ? `<div class="nb">📝 ${data.note}</div>` : ''}
  </div>
  <div class="ft">${building.name} — تطبيق إدارة الحسابات | إعداد م. هاني بيومي</div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print();},500);};<\/script>
</body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    dlBlob(blob, `receipt-${data.fl}${data.ltr}-${currentMonthName}-${currentYear}.html`);
  };

  return (
    <div className="space-y-6 animate-fade-in py-4">
      {/* Receipts configurations banner */}
      <div className="theme-card rounded-xl p-4 border theme-border">
        <h3 className="text-sm font-bold theme-gold-light mb-3 flex items-center gap-1.5">
          <Settings className="w-4 h-4" />
          إعدادات الإيصالات للشهر الحالي
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label className="text-xs theme-muted font-semibold">ملاحظة عامة تطبع على كافة الإيصالات</label>
            <input
              type="text"
              value={globalNote}
              onChange={(e) => setGlobalNote(e.target.value)}
              placeholder="مثال: يرجى السداد قبل يوم 10 من الشهر..."
              className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
            />
          </div>
          <div className="flex gap-2.5">
            <button
              onClick={onExportWordReceipts}
              className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Word (5 بالصفحة)
            </button>
            <button
              onClick={onExportPDFReceipts}
              className="flex-1 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              إيصالات PDF ملونة
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Floors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: building.floors }, (_, fIdx) => {
          const floorNum = fIdx + 1;
          
          // Get all apartments on this floor dynamically using getAptDetails
          const floorApts: any[] = [];
          const totalAptsCount = getBuildingTotalApts(building);
          for (let idx = 0; idx < totalAptsCount; idx++) {
            const d = getAptDetails(building, idx);
            if (d.floor === floorNum) {
              floorApts.push({
                aptIdx: idx,
                apt: monthlyApts[idx],
                res: residents[idx],
                ltr: d.ltr,
                label: d.label,
                aptDebt: debts.find((debt) => debt.aptIdx === idx && !debt.paid),
              });
            }
          }

          const paidCount = floorApts.filter(item => item.apt && item.apt.paid === 1).length;
          const totalCount = floorApts.length;
          if (totalCount === 0) return null; // Skip floors with no apartments

          let statusText = '— لم يُسدد';
          let statusClr = 'text-gray-400';
          if (paidCount === totalCount) {
            statusText = totalCount > 2 ? '✓ مسدد بالكامل' : '✓ مسدد كلاهما';
            statusClr = 'text-green-400';
          } else if (paidCount > 0) {
            statusText = `◑ مسدد ${paidCount}/${totalCount}`;
            statusClr = 'text-amber-400';
          }

          return (
            <div key={floorNum} className="theme-card rounded-xl border theme-border overflow-hidden flex flex-col shadow-sm">
              {/* Floor Header */}
              <div className="theme-panel px-4 py-2.5 border-b theme-border flex justify-between items-center bg-white/[0.01]">
                <span className="font-extrabold text-sm theme-gold-light">الدور {floorNum}</span>
                <span className={`text-xs font-bold ${statusClr}`}>{statusText}</span>
              </div>

              {/* Apartment details list */}
              <div className="p-3 divide-y theme-divide flex-1 flex flex-col justify-between space-y-3">
                {floorApts.map(({ aptIdx, apt, res, label, aptDebt }, lIdx) => {
                  if (!apt || !res) return null;
                  return (
                    <div key={aptIdx} className="pt-3 first:pt-0 flex justify-between items-center gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                            lIdx % 2 === 0
                              ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                              : 'bg-teal-500/10 border border-teal-500/20 text-teal-400'
                          }`}>
                            شقة {label}
                          </span>
                          {apt.paid === 1 ? (
                            <span className="text-[10px] text-green-400 font-bold bg-green-500/10 px-1.5 rounded-full">✓ مسدد</span>
                          ) : (
                            <span className="text-[10px] text-red-400 font-bold bg-red-500/10 px-1.5 rounded-full">✗ لم يسدد</span>
                          )}
                          {apt.skip === 1 && (
                            <span className="text-[9px] theme-muted theme-input px-1.5 py-0.5 rounded flex items-center gap-0.5 border theme-border">
                              <EyeOff className="w-2.5 h-2.5" /> مغلق
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-extrabold theme-text truncate">{res.name || 'بدون اسم مسجل'}</p>
                        {apt.note && <p className="text-[10px] text-amber-500 font-bold leading-tight">📝 {apt.note}</p>}
                        {aptDebt && (
                          <p className="text-[10px] text-red-400 font-extrabold leading-tight">
                            💳 مديونية: {fn(aptDebt.amount)} ج.م
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <span className="text-xs font-bold theme-gold-light font-mono ml-2">
                          {fn(apt.amount > 0 ? apt.amount : res.defaultAmount)}
                        </span>
                        <button
                          onClick={() => generateReceiptImage(aptIdx, true)}
                          title="تحميل صورة الإيصال"
                          className="p-1 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded border border-purple-500/20 transition-colors cursor-pointer"
                        >
                          <Image className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => downloadReceiptPDF(aptIdx)}
                          title="تحميل إيصال PDF"
                          className="p-1 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded border border-indigo-500/20 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        {res.phone && (
                          <button
                            onClick={() => handleShareReceipt(aptIdx)}
                            title="إرسال على واتساب"
                            className="p-1 bg-green-500/10 hover:bg-green-500/20 text-green-400 rounded border border-green-500/20 transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => openEditModal(aptIdx)}
                          className="px-2 py-1 text-[10px] font-bold border theme-border rounded text-amber-400 hover:border-amber-500 transition-colors bg-white/5 cursor-pointer"
                        >
                          تعديل
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Editing Dialog Modal */}
      {editingAptIdx !== null && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="theme-card rounded-xl border theme-border p-6 max-w-sm w-full space-y-4">
            <h4 className="text-sm font-bold theme-gold-light flex justify-between items-center">
              <span>تعديل إيصال الشقة</span>
              <span className="text-xs theme-muted">
                شقة {getAptDetails(building, editingAptIdx).label}
              </span>
            </h4>

            {/* Resident Name display */}
            <div className="p-2.5 rounded-lg border theme-border bg-white/[0.01]">
              <p className="text-[10px] theme-muted">السكان مسجل كـ:</p>
              <p className="text-xs font-bold theme-text mt-0.5">{residents[editingAptIdx].name || 'بدون اسم'}</p>
              <p className="text-[10px] font-mono theme-muted mt-0.5">{residents[editingAptIdx].phone || 'بدون رقم موبايل'}</p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-semibold">قيمة الإيصال لهذا الشهر (ج.م)</label>
                <input
                  type="number"
                  value={editAmt ?? ''}
                  onChange={(e) => setEditAmt(e.target.value)}
                  className="w-full theme-input border theme-border rounded px-2.5 py-1.5 text-sm theme-text outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-semibold">حالة سداد الإيصال</label>
                <select
                  value={editPaid ?? 1}
                  onChange={(e) => setEditPaid(Number(e.target.value))}
                  className="w-full theme-input border theme-border rounded px-2 py-1.5 text-sm theme-text outline-none focus:border-amber-500"
                >
                  <option value={1}>مسدد ✓</option>
                  <option value={0}>غير مسدد ✗</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-semibold">هل تود إغلاق الإيصال (لا يطبع/يرسل)؟</label>
                <select
                  value={editSkip ?? 0}
                  onChange={(e) => setEditSkip(Number(e.target.value))}
                  className="w-full theme-input border theme-border rounded px-2 py-1.5 text-sm theme-text outline-none focus:border-amber-500"
                >
                  <option value={0}>مفتوح (يُطبع ويُرسل)</option>
                  <option value={1}>مغلق (لا يُطبع ولا يُرسل)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs theme-muted font-semibold">ملاحظات خاصة بهذه الشقة في هذا الشهر</label>
                <input
                  type="text"
                  value={editNote ?? ''}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="مثال: دفع نصف المبلغ"
                  className="w-full theme-input border theme-border rounded px-2.5 py-1.5 text-sm theme-text outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex gap-2.5 justify-end pt-2">
              <button
                onClick={handleSaveModal}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                حفظ التعديلات
              </button>
              <button
                onClick={() => setEditingAptIdx(null)}
                className="px-4 py-2 border theme-border theme-text hover:bg-white/5 font-bold text-xs rounded-lg transition-colors"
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
