import React, { useState, useEffect } from 'react';
import { Resident, MonthlyAptData, Debt, Building } from '../types';
import { fn, getAptDetails } from '../utils';
import { FileText, Send, CheckSquare, Square, Check, X, Edit, MessageSquare, AlertCircle } from 'lucide-react';

interface BulkSendTabProps {
  building: Building;
  residents: Resident[];
  monthlyApts: MonthlyAptData[];
  debts: Debt[];
  currentMonthName: string;
  currentYear: number;
  globalNote: string;
  onEditApt: (idx: number) => void;
  onExportPDFBulk: (skipClosed: boolean) => void;
  onExportWordBulk: (skipClosed: boolean) => void;
  generateReceiptCanvas: (
    idx: number,
    cb: (blob: Blob, msg: string, phone: string) => void
  ) => void;
}

export default function BulkSendTab({
  building,
  residents,
  monthlyApts,
  debts,
  currentMonthName,
  currentYear,
  globalNote,
  onEditApt,
  onExportPDFBulk,
  onExportWordBulk,
  generateReceiptCanvas,
}: BulkSendTabProps) {
  const [skipClosed, setSkipClosed] = useState(true);
  const [selectedIndices, setSelectedIndices] = useState<Record<number, boolean>>({});

  // Bulk send queue state
  const [isSending, setIsSending] = useState(false);
  const [sendQueue, setSendQueue] = useState<number[]>([]);
  const [currentQueueIdx, setCurrentQueueIdx] = useState(0);
  const [sendProgressLabel, setSendProgressLabel] = useState('');
  const [sendProgressPct, setSendProgressPct] = useState(0);

  // Initialize selected indices on load or when skipClosed changes
  useEffect(() => {
    const initialSelected: Record<number, boolean> = {};
    for (let i = 0; i < residents.length; i++) {
      const apt = monthlyApts[i];
      const res = residents[i];
      if (!apt || !res) continue;
      const hasPhone = res.phone.trim() !== '';
      const isClosed = apt.skip === 1;

      if (hasPhone && (!skipClosed || !isClosed)) {
        initialSelected[i] = true;
      } else {
        initialSelected[i] = false;
      }
    }
    setSelectedIndices(initialSelected);
  }, [skipClosed, residents, monthlyApts]);

  const toggleSelectAll = (checked: boolean) => {
    const updated: Record<number, boolean> = {};
    for (let i = 0; i < residents.length; i++) {
      const apt = monthlyApts[i];
      const res = residents[i];
      if (!apt || !res) continue;
      const hasPhone = res.phone.trim() !== '';
      const isClosed = apt.skip === 1;

      if (hasPhone) {
        if (checked) {
          if (!skipClosed || !isClosed) {
            updated[i] = true;
          } else {
            updated[i] = false;
          }
        } else {
          updated[i] = false;
        }
      } else {
        updated[i] = false;
      }
    }
    setSelectedIndices(updated);
  };

  const handleCheckboxChange = (idx: number, checked: boolean) => {
    setSelectedIndices((prev) => ({
      ...prev,
      [idx]: checked,
    }));
  };

  const selectedCount = Object.values(selectedIndices).filter(Boolean).length;

  // Calcul totals for open and total
  let totalOpenAmount = 0;
  let totalAllAmount = 0;
  for (let i = 0; i < residents.length; i++) {
    const apt = monthlyApts[i];
    const res = residents[i];
    if (!apt || !res) continue;
    const amt = apt.amount > 0 ? apt.amount : res.defaultAmount;
    totalAllAmount += amt;
    if (apt.skip === 0) {
      totalOpenAmount += amt;
    }
  }

  // Trigger individual fast whatsapp share
  const handleSingleSend = (idx: number) => {
    const res = residents[idx];
    if (!res) return;
    if (!res.phone) {
      alert('عذراً، هذا الساكن ليس لديه رقم موبايل مسجل!');
      return;
    }

    generateReceiptCanvas(idx, (blob, msg, phone) => {
      // Trigger receipt image download
      const aptDetails = getAptDetails(building, idx);
      const fl = aptDetails.floor;
      const ltr = aptDetails.ltr;
      const fname = `receipt-wa-fast-${fl}${ltr}-${currentMonthName}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Open WA
      setTimeout(() => {
        const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
        window.open(waUrl, '_blank');
      }, 500);
    });
  };

  // Run the sequential bulk sending process
  const startBulkSend = () => {
    const queue = Object.entries(selectedIndices)
      .filter(([_, sel]) => sel)
      .map(([idx]) => parseInt(idx));

    if (queue.length === 0) {
      alert('يُرجى تحديد ساكن واحد على الأقل لإرسال الإيصالات إليه مجمعاً!');
      return;
    }

    if (
      !confirm(
        `تنبيه: سيقوم البرنامج الآن بتحميل الإيصالات الصورية لـ (${queue.length}) شقة متتالية، وفتح نافذة واتساب منفصلة لكل منها. هل تود البدء الآن؟`
      )
    ) {
      return;
    }

    setIsSending(true);
    setSendQueue(queue);
    setCurrentQueueIdx(0);
    setSendProgressPct(0);
    processQueueItem(queue, 0);
  };

  const processQueueItem = (queue: number[], qIdx: number) => {
    if (qIdx >= queue.length) {
      // Finished!
      setSendProgressPct(100);
      setSendProgressLabel('✅ اكتمل إرسال وتحميل كافة الإيصالات المحددة بنجاح!');
      setIsSending(false);
      alert('اكتملت العملية! تم تحميل كافة إيصالات الشقق المحددة وفتح صفحات واتساب لإرسالها.');
      return;
    }

    const aptIdx = queue[qIdx];
    const res = residents[aptIdx];
    const aptDetails = getAptDetails(building, aptIdx);
    const fl = aptDetails.floor;
    const ltr = aptDetails.ltr;
    const aptLabel = aptDetails.label;

    setSendProgressPct(Math.round((qIdx / queue.length) * 100));
    setSendProgressLabel(`جاري تحضير وتحميل إيصال شقة ${aptLabel} (${res.name || 'بدون اسم'}) ... ${qIdx + 1}/${queue.length}`);

    generateReceiptCanvas(aptIdx, (blob, msg, phone) => {
      // Trigger receipt image download
      const fname = `receipt-${aptLabel}-${currentMonthName}-${currentYear}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Open WA tab
      setTimeout(() => {
        const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
        window.open(waUrl, '_blank');

        // Move to next after a delay of 2.5 seconds
        setCurrentQueueIdx(qIdx + 1);
        setTimeout(() => {
          processQueueItem(queue, qIdx + 1);
        }, 2200);
      }, 700);
    });
  };

  return (
    <div className="space-y-6 animate-fade-in py-4">
      {/* Top action and quick filters bar */}
      <div className="theme-card p-4 rounded-xl border theme-border flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer font-bold text-xs">
            <input
              type="checkbox"
              className="w-4 h-4 accent-amber-500 rounded"
              onChange={(e) => toggleSelectAll(e.target.checked)}
            />
            تحديد الكل للشحن والطباعة
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-bold text-xs">
            <input
              type="checkbox"
              checked={skipClosed}
              onChange={(e) => setSkipClosed(e.target.checked)}
              className="w-4 h-4 accent-amber-500 rounded"
            />
            استثناء الشقق المغلقة / الشاغرة
          </label>
          <span className="text-xs bg-amber-500/10 border border-amber-500/20 text-amber-400 px-3 py-1 rounded-full font-bold">
            {selectedCount} شقق محددة
          </span>
        </div>

        {/* Financial info summary */}
        <div className="text-xs space-y-1 text-right w-full md:w-auto">
          <p className="font-extrabold theme-gold-light">
            إجمالي قيمة الشقق المفتوحة: {fn(totalOpenAmount)} ج.م
          </p>
          <p className="text-[10px] theme-muted font-bold">
            الكلي (شامل المغلقة): {fn(totalAllAmount)} ج.م
          </p>
        </div>
      </div>

      {/* Bulk sending progress bar overlay inline */}
      {isSending && (
        <div className="theme-card p-4 rounded-xl border border-amber-500/40 bg-amber-500/[0.02] space-y-3">
          <div className="flex justify-between items-center text-xs font-bold">
            <span className="theme-gold-light flex items-center gap-1.5 animate-pulse">
              <AlertCircle className="w-4 h-4" />
              {sendProgressLabel}
            </span>
            <span className="theme-muted">{sendProgressPct}%</span>
          </div>
          <div className="w-full theme-input rounded-full h-2 overflow-hidden border theme-border">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-600 rounded-full transition-all duration-300"
              style={{ width: `${sendProgressPct}%` }}
            />
          </div>
          <p className="text-[10px] theme-muted">
            تنبيه: لا تغلق المتصفح أو تقم بتثبيط التنزيلات أثناء تحميل الإيصالات المتعاقبة لضمان اكتمال السلسلة بشكل آمن.
          </p>
        </div>
      )}

      {/* Grid actions for reports downloads */}
      <div className="grid grid-cols-2 gap-4">
        <button
          onClick={() => onExportPDFBulk(skipClosed)}
          className="py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <FileText className="w-4 h-4" />
          📄 تصدير الكشف الإجمالي كـ PDF للطباعة
        </button>
        <button
          onClick={() => onExportWordBulk(skipClosed)}
          className="py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <FileText className="w-4 h-4" />
          📝 تصدير الكشف الإجمالي كـ Word
        </button>
      </div>

      {/* Master table listing all 36 units */}
      <div className="theme-card rounded-xl border theme-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm border-collapse">
            <thead>
              <tr className="theme-input border-b theme-border">
                <th className="p-3 font-bold theme-gold text-center w-12">تحديد</th>
                <th className="p-3 font-bold theme-gold text-center w-12">م</th>
                <th className="p-3 font-bold theme-gold">الاسم الرئيسي للساكن</th>
                <th className="p-3 font-bold theme-gold text-center">رقم الشقة</th>
                <th className="p-3 font-bold theme-gold">رقم الموبايل</th>
                <th className="p-3 font-bold theme-gold text-center">المبلغ</th>
                <th className="p-3 font-bold theme-gold text-center">حالة السداد</th>
                <th className="p-3 font-bold theme-gold text-center">مفتوحة/مغلقة</th>
                <th className="p-3 font-bold theme-gold text-center w-36">ملاحظات الشهر</th>
                <th className="p-3 font-bold theme-gold text-center">إجراء سريع</th>
              </tr>
            </thead>
            <tbody>
              {residents.map((res, idx) => {
                const apt = monthlyApts[idx];
                if (!apt) return null;
                const aptDetails = getAptDetails(building, idx);
                const fl = aptDetails.floor;
                const ltr = aptDetails.ltr;
                const isClosed = apt.skip === 1;

                if (skipClosed && isClosed) return null;

                const hasPhone = res.phone.trim() !== '';
                const finalAmt = apt.amount > 0 ? apt.amount : res.defaultAmount;
                const aptDebt = debts.find((d) => d.aptIdx === idx && !d.paid);

                return (
                  <tr
                    key={idx}
                    className={`border-b theme-border hover:bg-white/[0.01] transition-colors ${
                      isClosed ? 'opacity-40 bg-red-500/[0.01]' : ''
                    }`}
                  >
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={!!selectedIndices[idx]}
                        disabled={!hasPhone}
                        onChange={(e) => handleCheckboxChange(idx, e.target.checked)}
                        className="w-4 h-4 accent-amber-500 rounded disabled:opacity-20 cursor-pointer"
                      />
                    </td>
                    <td className="p-3 text-center text-xs theme-muted">{idx + 1}</td>
                    <td className="p-3">
                      <span className="font-bold theme-text">{res.name || <span className="text-gray-500 italic">شاغرة</span>}</span>
                    </td>
                    <td className="p-3 text-center font-bold text-xs whitespace-nowrap text-indigo-400">
                      د{fl} / ش{fl}{ltr}
                    </td>
                    <td className="p-3 font-mono text-xs ltr text-right whitespace-nowrap theme-muted">
                      {res.phone || <span className="text-gray-500 italic">بدون موبايل</span>}
                    </td>
                    <td className="p-3 text-center font-bold text-green-400 font-mono">{fn(finalAmt)}</td>
                    <td className="p-3 text-center">
                      {apt.paid === 1 ? (
                        <span className="text-green-400 font-extrabold text-xs">✓ مسدد</span>
                      ) : (
                        <span className="text-red-400 font-extrabold text-xs">✗ معلق</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {isClosed ? (
                        <span className="text-red-400 text-xs">✗ مغلقة</span>
                      ) : (
                        <span className="text-green-400 text-xs">✓ مفتوحة</span>
                      )}
                    </td>
                    <td className="p-3 text-xs theme-muted max-w-[120px] truncate" title={apt.note}>
                      {apt.note || (aptDebt ? `💳 مديونية معلقة` : '—')}
                    </td>
                    <td className="p-3 text-center whitespace-nowrap">
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => onEditApt(idx)}
                          className="px-2 py-1 text-[10px] font-bold theme-card hover:theme-input border theme-border rounded theme-text cursor-pointer"
                        >
                          تعديل
                        </button>
                        {hasPhone && (
                          <button
                            onClick={() => handleSingleSend(idx)}
                            className="p-1 bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/30 rounded cursor-pointer"
                            title="إرسال إيصال فردي"
                          >
                            <Send className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Core Trigger Button for Multi-WhatsApp */}
      <button
        onClick={startBulkSend}
        disabled={selectedCount === 0 || isSending}
        className="w-full py-3.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-black rounded-xl shadow-lg shadow-green-900/10 transition-all hover:scale-[1.01] flex items-center justify-center gap-2 hover:shadow-green-500/10 disabled:opacity-50 disabled:pointer-events-none"
      >
        <Send className="w-5 h-5" />
        📲 إرسال كافة الإيصالات المحددة ({selectedCount}) للسكان مجمعاً عبر الواتساب
      </button>
    </div>
  );
}
