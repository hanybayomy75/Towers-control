import React, { useState } from 'react';
import { Resident, MonthlyAptData, Building } from '../types';
import { Search, User, Phone, DollarSign, Edit, Save, RefreshCw, Settings, CheckCircle2, AlertCircle, Building2 } from 'lucide-react';
import { fn, getAptDetails, getBuildingTotalApts } from '../utils';

interface DataTabProps {
  building: Building;
  residents: Resident[];
  updateResident: (idx: number, updated: Partial<Resident>) => void;
  resetResidents: () => void;
  monthlyApts: MonthlyAptData[];
  updateMonthlyApt: (idx: number, data: Partial<MonthlyAptData>) => void;
  applyDefaultAmountToAll: (amt: number) => void;
  defaultReceiptAmount: number;
  setDefaultReceiptAmount: (amt: number) => void;
}

export default function DataTab({
  building,
  residents,
  updateResident,
  resetResidents,
  monthlyApts,
  updateMonthlyApt,
  applyDefaultAmountToAll,
  defaultReceiptAmount,
  setDefaultReceiptAmount,
}: DataTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAmount, setEditAmount] = useState<number>(200);
  const [editSkip, setEditSkip] = useState<number>(0);
  const [isBulkEdit, setIsBulkEdit] = useState(false);

  // Filter residents based on search term (name, phone, apartment floor)
  const filteredResidentsWithIndices = residents
    .map((r, idx) => ({ ...r, originalIndex: idx }))
    .filter((r) => {
      const term = searchTerm.toLowerCase();
      const aptNum = `شقة ${r.floor}${r.ltr}`;
      const floorNum = `الدور ${r.floor}`;
      return (
        r.name.toLowerCase().includes(term) ||
        r.phone.includes(term) ||
        aptNum.includes(term) ||
        floorNum.includes(term)
      );
    });

  const startEditing = (idx: number) => {
    const res = residents[idx];
    const apt = monthlyApts[idx];
    setEditingIndex(idx);
    setEditName(res?.name ?? '');
    setEditPhone(res?.phone ?? '');
    setEditAmount(res?.defaultAmount ?? 200);
    setEditSkip(apt?.skip ?? 0);
  };

  const handleSave = (idx: number) => {
    updateResident(idx, {
      name: editName.trim(),
      phone: editPhone.trim(),
      defaultAmount: editAmount,
    });
    updateMonthlyApt(idx, {
      skip: editSkip,
    });
    setEditingIndex(null);
  };

  const handleApplyDefault = () => {
    if (defaultReceiptAmount <= 0) {
      alert('يُرجى إدخال مبلغ افتراضي صحيح');
      return;
    }
    applyDefaultAmountToAll(defaultReceiptAmount);
    alert(`تم تطبيق المبلغ الافتراضي بنجاح على جميع إيصالات هذا الشهر وكافة السكان في كشف البيانات الـ ${residents.length} مباشرةً دفعة واحدة. ⚡`);
  };

  // Scope toggle state: 'open' | 'all'
  const [calcScope, setCalcScope] = useState<'open' | 'all'>('open');

  // Helper to determine amount for an apartment index
  const getAptAmount = (idx: number) => {
    const apt = monthlyApts[idx];
    const res = residents[idx];
    if (apt && apt.amount > 0) return apt.amount;
    return res && res.defaultAmount > 0 ? res.defaultAmount : 200;
  };

  // Quick stats counts
  const openAptsCount = monthlyApts ? monthlyApts.filter((apt) => apt.skip === 0).length : residents.length;
  const closedAptsCount = monthlyApts ? monthlyApts.filter((apt) => apt.skip === 1).length : 0;

  // Paid counts
  const openPaidAptsCount = residents.reduce((acc, _, idx) => {
    const apt = monthlyApts[idx];
    if ((!apt || apt.skip === 0) && apt && apt.paid === 1) {
      return acc + 1;
    }
    return acc;
  }, 0);

  const allPaidAptsCount = monthlyApts ? monthlyApts.filter((apt) => apt.paid === 1).length : 0;

  // Open Apartments Totals
  const openTargetTotal = residents.reduce((sum, _, idx) => {
    const apt = monthlyApts[idx];
    if (!apt || apt.skip === 0) {
      return sum + getAptAmount(idx);
    }
    return sum;
  }, 0);

  const openCollectedTotal = residents.reduce((sum, _, idx) => {
    const apt = monthlyApts[idx];
    if ((!apt || apt.skip === 0) && apt && apt.paid === 1) {
      return sum + getAptAmount(idx);
    }
    return sum;
  }, 0);

  const openRemainingTotal = openTargetTotal - openCollectedTotal;
  const openCollectionRate = openTargetTotal > 0 ? (openCollectedTotal / openTargetTotal) * 100 : 0;

  // All Apartments Totals
  const allTargetTotal = residents.reduce((sum, _, idx) => {
    return sum + getAptAmount(idx);
  }, 0);

  const allCollectedTotal = residents.reduce((sum, _, idx) => {
    const apt = monthlyApts[idx];
    if (apt && apt.paid === 1) {
      return sum + getAptAmount(idx);
    }
    return sum;
  }, 0);

  const allRemainingTotal = allTargetTotal - allCollectedTotal;
  const allCollectionRate = allTargetTotal > 0 ? (allCollectedTotal / allTargetTotal) * 100 : 0;

  // Selected Scope Totals
  const currentCollectedTotal = calcScope === 'open' ? openCollectedTotal : allCollectedTotal;
  const currentTargetTotal = calcScope === 'open' ? openTargetTotal : allTargetTotal;
  const currentRemainingTotal = calcScope === 'open' ? openRemainingTotal : allRemainingTotal;
  const currentPaidCount = calcScope === 'open' ? openPaidAptsCount : allPaidAptsCount;
  const currentTotalUnits = calcScope === 'open' ? openAptsCount : residents.length;
  const currentRate = calcScope === 'open' ? openCollectionRate : allCollectionRate;

  return (
    <div className="space-y-6 animate-fade-in py-4">
      {/* Financial Summary & Collection Totals Card */}
      <div className="theme-card rounded-xl p-5 border theme-border space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b theme-border pb-3">
          <div>
            <h3 className="text-sm font-extrabold theme-gold-light flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-amber-400" />
              إجمالي المبالغ المحصلة والمستحقة للشقق
            </h3>
            <p className="text-xs theme-muted mt-0.5">
              يمكنك التبديل بين عرض إحصائيات التحصيل للشقق المفتوحة فقط أو جميع الشقق
            </p>
          </div>

          {/* Scope Selection Selector Toggle */}
          <div className="flex items-center gap-1 bg-neutral-900/80 p-1 rounded-lg border theme-border self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setCalcScope('open')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                calcScope === 'open'
                  ? 'bg-amber-500 text-black shadow-md font-black'
                  : 'theme-muted hover:theme-text hover:bg-white/5'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
              مجموع الشقق المفتوحة
            </button>
            <button
              type="button"
              onClick={() => setCalcScope('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                calcScope === 'all'
                  ? 'bg-amber-500 text-black shadow-md font-black'
                  : 'theme-muted hover:theme-text hover:bg-white/5'
              }`}
            >
              🏢 مجموع جميع الشقق
            </button>
          </div>
        </div>

        {/* Dynamic Metric Cards based on selected scope */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Collected Amount Card */}
          <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {calcScope === 'open' ? 'المبلغ المحصل (المفتوحة)' : 'المبلغ المحصل (كافة الشقق)'}
              </span>
            </div>
            <p className="text-2xl font-black text-emerald-400 my-1">
              {fn(currentCollectedTotal)} <span className="text-xs font-semibold">ج.م</span>
            </p>
            <p className="text-[11px] theme-muted">
              تم تحصيل {currentPaidCount} من أصل {currentTotalUnits} شقة ({currentRate.toFixed(0)}%)
            </p>
          </div>

          {/* Target Required Amount Card */}
          <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5" />
                {calcScope === 'open' ? 'إجمالي المطلوب (المفتوحة)' : 'إجمالي المطلوب (كافة الشقق)'}
              </span>
            </div>
            <p className="text-2xl font-black text-amber-400 my-1">
              {fn(currentTargetTotal)} <span className="text-xs font-semibold">ج.م</span>
            </p>
            <p className="text-[11px] theme-muted">
              إجمالي القيمة المستحقة لهذه الشقق
            </p>
          </div>

          {/* Remaining Uncollected Card */}
          <div className="bg-red-950/30 border border-red-500/40 rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-red-400 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                المتبقي (غير المحصل)
              </span>
            </div>
            <p className="text-2xl font-black text-red-400 my-1">
              {fn(currentRemainingTotal)} <span className="text-xs font-semibold">ج.م</span>
            </p>
            <p className="text-[11px] theme-muted">
              المستحق المتبقي للتسديد
            </p>
          </div>

          {/* Apartments Breakdown Card */}
          <div className="theme-card border theme-border rounded-xl p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold theme-gold-light flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                أعداد وتصنيف الشقق
              </span>
            </div>
            <div className="my-1 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="theme-muted">الشقق المفتوحة:</span>
                <span className="font-bold text-emerald-400">{openAptsCount} شقة</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="theme-muted">الشقق المغلقة:</span>
                <span className="font-bold text-red-400">{closedAptsCount} شقة</span>
              </div>
            </div>
            <p className="text-[11px] theme-muted border-t theme-border pt-1.5 mt-1">
              إجمالي عدد الشقق: <span className="font-bold theme-text">{residents.length} شقة</span>
            </p>
          </div>
        </div>

        {/* Comparative summary footnote */}
        <div className="bg-neutral-900/50 rounded-lg p-2.5 border theme-border flex flex-wrap items-center justify-between text-xs gap-2 theme-muted">
          <div className="flex items-center gap-2">
            <span className="font-bold theme-text">💡 ملخص مقارنة:</span>
            <span>مجموع المفتوحة: <strong className="text-emerald-400">{fn(openCollectedTotal)} ج.م</strong> (من {fn(openTargetTotal)} ج.م)</span>
            <span className="hidden sm:inline">|</span>
            <span>مجموع كافة الشقق: <strong className="text-amber-400">{fn(allCollectedTotal)} ج.م</strong> (من {fn(allTargetTotal)} ج.م)</span>
          </div>
          {closedAptsCount > 0 && (
            <span className="text-[11px] text-amber-400/90 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 font-semibold">
              توجد {closedAptsCount} شقة مغلقة مستبعدة
            </span>
          )}
        </div>
      </div>
      {/* Default Receipt Amount Settings Card */}
      <div className="theme-card rounded-xl p-5 border theme-border">
        <h3 className="text-sm font-bold theme-gold-light mb-3 flex items-center gap-1.5">
          <Settings className="w-4 h-4" />
          إعدادات القيمة الافتراضية للتحصيل الشهري
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs theme-muted font-semibold">المبلغ الافتراضي للإيصال (ج.م)</label>
            <input
              type="number"
              value={defaultReceiptAmount ?? ''}
              onChange={(e) => setDefaultReceiptAmount(Number(e.target.value))}
              placeholder="مثال: 200"
              className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
            />
          </div>
          <button
            onClick={handleApplyDefault}
            className="py-2.5 px-4 bg-amber-500 text-black hover:bg-amber-600 active:scale-[0.98] font-extrabold text-xs rounded-lg border border-amber-600 hover:border-amber-700 transition-all text-center cursor-pointer shadow-md"
          >
            تطبيق المبلغ على كافة الإيصالات والسكان ⚡
          </button>
          <div className="text-xs theme-muted leading-relaxed">
            عند النقر على زر تطبيق المبلغ، سيتم تحديث كافة قيم إيصالات هذا الشهر وكذلك قيم التحصيل الافتراضية لكافة السكان الـ {residents.length} مباشرةً دفعة واحدة.
          </div>
        </div>
      </div>

      {/* Search and general control header */}
      <div className="theme-card p-4 rounded-xl border theme-border flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="بحث بالاسم، الموبايل، أو الشقة (مثال: شقة 5)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full theme-input border theme-border rounded-lg py-2.5 pr-10 pl-4 text-sm theme-text outline-none focus:border-amber-500"
          />
          <Search className="absolute right-3 top-3 w-4 h-4 theme-muted" />
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto justify-end">
          <button
            onClick={() => setIsBulkEdit(!isBulkEdit)}
            className="px-4 py-2 text-xs font-bold rounded-lg border theme-border theme-text hover:border-amber-500 transition-colors flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isBulkEdit ? 'عرض كبطاقات أدوار' : 'تعديل سريع كجدول'}
          </button>
          <button
            onClick={() => {
              if (confirm('هل أنت متأكد من تصفير أسماء وهواتف جميع الشقق؟ لا يمكن التراجع!')) {
                resetResidents();
              }
            }}
            className="px-4 py-2 text-xs font-bold rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors"
          >
            تصفير كافة السكان 🗑️
          </button>
        </div>
      </div>

      {/* Quick metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="theme-card p-4 rounded-xl border theme-border text-center">
          <p className="text-xs theme-muted font-bold">إجمالي الشقق</p>
          <p className="text-xl font-extrabold theme-gold-light mt-1">{residents.length} شقة</p>
        </div>
        <div className="theme-card p-4 rounded-xl border theme-border text-center">
          <p className="text-xs theme-muted font-bold">شقق مفتوحة</p>
          <p className="text-xl font-extrabold text-green-400 mt-1">{openAptsCount} شقة</p>
        </div>
        <div className="theme-card p-4 rounded-xl border theme-border text-center">
          <p className="text-xs theme-muted font-bold">شقق مغلقة</p>
          <p className="text-xl font-extrabold text-red-400 mt-1">{closedAptsCount} شقة</p>
        </div>
      </div>

      {/* Bulk edit / list spreadsheet-like view */}
      {isBulkEdit || searchTerm ? (
        <div className="theme-card rounded-xl border theme-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="theme-input border-b theme-border">
                  <th className="p-3 font-bold theme-gold">الشقة / الدور</th>
                  <th className="p-3 font-bold theme-gold">اسم الساكن (الاسم الرئيسي)</th>
                  <th className="p-3 font-bold theme-gold">رقم الموبايل للواتساب</th>
                  <th className="p-3 font-bold theme-gold text-center">القيمة الافتراضية (ج.م)</th>
                  <th className="p-3 font-bold theme-gold text-center">حالة الشقة</th>
                  <th className="p-3 font-bold theme-gold text-center">حفظ / تعديل</th>
                </tr>
              </thead>
              <tbody>
                {filteredResidentsWithIndices.map((r) => {
                  const isEditing = editingIndex === r.originalIndex;
                  const apt = monthlyApts[r.originalIndex];
                  return (
                    <tr
                      key={r.originalIndex}
                      className="border-b theme-border hover:bg-white/[0.01] transition-colors"
                    >
                      <td className="p-3 font-semibold text-xs whitespace-nowrap">
                        <span className="theme-input text-amber-400 border border-amber-500/20 px-2 py-1 rounded">
                          شقة {r.floor}{r.ltr} (الدور {r.floor})
                        </span>
                      </td>
                      <td className="p-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full theme-input border theme-border rounded px-2.5 py-1 text-sm theme-text"
                            placeholder="مثال: م. هاني بيومي"
                            autoFocus
                          />
                        ) : r.name ? (
                          <span className="font-bold theme-text">{r.name}</span>
                        ) : (
                          <span className="text-gray-500 text-xs italic">شاغرة / لا يوجد ساكن</span>
                        )}
                      </td>
                      <td className="p-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            className="w-full theme-input border theme-border rounded px-2.5 py-1 text-sm theme-text text-left ltr"
                            placeholder="مثال: 01276502639"
                          />
                        ) : r.phone ? (
                          <span className="theme-muted font-mono">{r.phone}</span>
                        ) : (
                          <span className="text-gray-500 text-xs">—</span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(Number(e.target.value))}
                            className="w-24 text-center theme-input border theme-border rounded px-2.5 py-1 text-sm theme-text"
                            min="0"
                          />
                        ) : (
                          <span className="font-semibold text-green-400">{fn(r.defaultAmount)} ج.م</span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        {isEditing ? (
                          <select
                            value={editSkip}
                            onChange={(e) => setEditSkip(Number(e.target.value))}
                            className="theme-input border theme-border rounded px-2 py-1 text-xs theme-text"
                          >
                            <option value={0}>مفتوحة</option>
                            <option value={1}>مغلقة</option>
                          </select>
                        ) : apt && apt.skip === 1 ? (
                          <span className="text-xs font-bold text-red-400 bg-red-500/10 px-2 py-1 rounded">مغلقة</span>
                        ) : (
                          <span className="text-xs font-bold text-green-400 bg-green-500/10 px-2 py-1 rounded">مفتوحة</span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        {isEditing ? (
                          <button
                            onClick={() => handleSave(r.originalIndex)}
                            className="p-1.5 bg-green-500/10 text-green-400 border border-green-500/30 rounded hover:bg-green-500/20 transition-colors inline-flex items-center gap-1 text-xs px-2.5 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            حفظ
                          </button>
                        ) : (
                          <button
                            onClick={() => startEditing(r.originalIndex)}
                            className="p-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded hover:bg-amber-500/20 transition-colors inline-flex items-center gap-1 text-xs px-2.5 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            تعديل
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Floor-by-Floor Cards View (Dynamic) */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: building.floors }, (_, fIdx) => {
            const floorNum = fIdx + 1;
            
            return (
              <div
                key={floorNum}
                className="theme-card rounded-xl border theme-border overflow-hidden flex flex-col shadow-sm animate-fade-in"
              >
                {/* Floor Header */}
                <div className="theme-panel px-4 py-3 border-b theme-border flex justify-between items-center bg-white/[0.02]">
                  <span className="font-extrabold text-sm theme-gold-light">الدور {floorNum}</span>
                </div>

                {/* Apartments on this floor */}
                <div className="p-4 divide-y theme-divide space-y-4">
                  {(() => {
                    const floorApts: any[] = [];
                    const totalAptsCount = getBuildingTotalApts(building);
                    for (let idx = 0; idx < totalAptsCount; idx++) {
                      const d = getAptDetails(building, idx);
                      if (d.floor === floorNum) {
                        floorApts.push({
                          aptIdx: idx,
                          r: residents[idx],
                          apt: monthlyApts[idx],
                          label: d.label,
                        });
                      }
                    }

                    return floorApts.map(({ aptIdx, r, apt, label }, itemIdx) => {
                      if (!r) return null;
                      const isEditing = editingIndex === aptIdx;

                      return (
                        <div key={aptIdx} className="pt-3 first:pt-0">
                          <div className="flex justify-between items-start mb-1.5">
                            <span className={`text-xs font-black px-2 py-0.5 rounded ${
                              itemIdx % 2 === 0
                                ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                                : 'bg-teal-500/10 border border-teal-500/20 text-teal-400'
                            }`}>
                              شقة {label}
                            </span>
                            {isEditing ? (
                              <button
                                onClick={() => handleSave(aptIdx)}
                                className="text-[10px] font-bold bg-green-500/10 text-green-400 border border-green-500/30 px-2 py-0.5 rounded flex items-center gap-0.5 hover:bg-green-500/20 cursor-pointer"
                              >
                                <Save className="w-3 h-3" /> حفظ
                              </button>
                            ) : (
                              <button
                                onClick={() => startEditing(aptIdx)}
                                className="text-[10px] font-bold bg-white/5 text-amber-400 border theme-border hover:border-amber-500/40 px-2 py-0.5 rounded flex items-center gap-0.5 cursor-pointer"
                              >
                                <Edit className="w-3 h-3" /> تعديل
                              </button>
                            )}
                          </div>

                          {isEditing ? (
                            <div className="space-y-2 mt-2 bg-white/[0.01] p-2.5 rounded-lg border theme-border">
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full theme-input border theme-border rounded px-2 py-1 text-xs theme-text"
                                placeholder="الاسم"
                              />
                              <input
                                type="text"
                                value={editPhone}
                                onChange={(e) => setEditPhone(e.target.value)}
                                className="w-full theme-input border theme-border rounded px-2 py-1 text-xs theme-text text-left ltr"
                                placeholder="الموبايل"
                              />
                              <div className="flex gap-2 items-center">
                                <span className="text-[10px] theme-muted whitespace-nowrap">القيمة:</span>
                                <input
                                  type="number"
                                  value={editAmount}
                                  onChange={(e) => setEditAmount(Number(e.target.value))}
                                  className="w-full theme-input border theme-border rounded px-2 py-1 text-xs theme-text"
                                />
                              </div>
                              <div className="flex gap-2 items-center">
                                <span className="text-[10px] theme-muted whitespace-nowrap">الحالة:</span>
                                <select
                                  value={editSkip}
                                  onChange={(e) => setEditSkip(Number(e.target.value))}
                                  className="w-full theme-input border theme-border rounded px-2 py-1 text-xs theme-text"
                                >
                                  <option value={0}>مفتوحة</option>
                                  <option value={1}>مغلقة</option>
                                </select>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="text-xs font-bold flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 theme-gold" />
                                {r.name ? (
                                  <span className="theme-text">{r.name}</span>
                                ) : (
                                  <span className="text-gray-500 italic text-[10px]">لا يوجد ساكن مسجل</span>
                                )}
                              </div>
                              <div className="text-[11px] theme-muted flex items-center gap-1.5 font-semibold">
                                <Phone className="w-3.5 h-3.5 text-green-400" />
                                {r.phone ? (
                                  <span className="font-mono">{r.phone}</span>
                                ) : (
                                  <span className="text-gray-500 italic text-[10px]">بلا هاتف</span>
                                )}
                              </div>
                              <div className="text-[11px] text-green-400 flex items-center gap-1.5 font-semibold">
                                <DollarSign className="w-3.5 h-3.5" />
                                <span>القيمة الشهرية الافتراضية: {fn(r.defaultAmount)} ج.م</span>
                              </div>
                              <div className="text-[11px] flex items-center gap-1.5">
                                <span className="font-bold">حالة الشقة:</span>
                                {apt && apt.skip === 1 ? (
                                  <span className="text-[10px] font-bold text-red-400 bg-red-500/10 px-2 py-0.5 rounded">مغلقة ✗</span>
                                ) : (
                                  <span className="text-[10px] font-bold text-green-400 bg-green-500/10 px-2 py-0.5 rounded">مفتوحة ✓</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
