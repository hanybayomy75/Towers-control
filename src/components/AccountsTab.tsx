import React, { useState } from 'react';
import { Expense } from '../types';
import { f, fn } from '../utils';
import { Plus, Trash, Edit2, Check, HelpCircle } from 'lucide-react';

interface AccountsTabProps {
  prevBalance: number;
  colAmount: number;
  debtPaidAmount: number;
  expenses: Expense[];
  onAddExpense: (name: string, amount: number) => void;
  onDeleteExpense: (id: number) => void;
  onUpdatePrevBalance: (val: number) => void;
  onUpdateColAmount: (val: number) => void;
  onAddColAmount: (val: number) => void;
  onUpdateDebtPaid: (val: number) => void;
  prevMonthSourceLabel: string;
}

export default function AccountsTab({
  prevBalance,
  colAmount,
  debtPaidAmount,
  expenses,
  onAddExpense,
  onDeleteExpense,
  onUpdatePrevBalance,
  onUpdateColAmount,
  onAddColAmount,
  onUpdateDebtPaid,
  prevMonthSourceLabel,
}: AccountsTabProps) {
  const [expName, setExpName] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [addColVal, setAddColVal] = useState('');

  const [editingPrev, setEditingPrev] = useState(false);
  const [tempPrev, setTempPrev] = useState((prevBalance ?? 0).toString());

  const [editingDebtPaid, setEditingDebtPaid] = useState(false);
  const [tempDebtPaid, setTempDebtPaid] = useState((debtPaidAmount ?? 0).toString());

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalCollected = colAmount + debtPaidAmount;
  const totalAvailable = totalCollected + prevBalance;
  const remainingBalance = totalAvailable - totalExpenses;
  const spendPercentage = totalAvailable > 0 ? Math.min(100, (totalExpenses / totalAvailable) * 100) : 0;

  const handleAddExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = expName.trim();
    const amt = parseFloat(expAmt);
    if (!name) {
      alert('يُرجى إدخال اسم المصروف');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      alert('يُرجى إدخال مبلغ صحيح');
      return;
    }
    onAddExpense(name, amt);
    setExpName('');
    setExpAmt('');
  };

  const handleAddColAmountSubmit = () => {
    const val = parseFloat(addColVal);
    if (isNaN(val) || val <= 0) {
      alert('يُرجى إدخال مبلغ صحيح لإضافته');
      return;
    }
    onAddColAmount(val);
    setAddColVal('');
  };

  const handleSavePrev = () => {
    const val = parseFloat(tempPrev);
    if (isNaN(val) || val < 0) {
      alert('يُرجى إدخال رصيد صحيح');
      return;
    }
    onUpdatePrevBalance(val);
    setEditingPrev(false);
  };

  const handleSaveDebtPaid = () => {
    const val = parseFloat(tempDebtPaid);
    if (isNaN(val) || val < 0) {
      alert('يُرجى إدخال مبلغ صحيح للديون المسددة');
      return;
    }
    onUpdateDebtPaid(val);
    setEditingDebtPaid(false);
  };

  return (
    <div className="space-y-6 animate-fade-in py-4">
      {/* Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Previous Balance */}
        <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-purple-500 before:to-indigo-500">
          <p className="text-xs theme-muted font-bold mb-1">الرصيد السابق</p>
          <p className="text-lg md:text-xl font-extrabold text-indigo-400">
            {f(prevBalance)} <span className="text-xs font-normal">ج.م</span>
          </p>
        </div>

        {/* Collected Amount */}
        <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-green-500 before:to-emerald-500">
          <p className="text-xs theme-muted font-bold mb-1">المبلغ المحصل</p>
          <p className="text-lg md:text-xl font-extrabold text-green-400">
            {f(totalCollected)} <span className="text-xs font-normal">ج.م</span>
          </p>
          {debtPaidAmount > 0 && (
            <p className="text-[10px] theme-muted mt-1 leading-tight">
              محصل شهري: {fn(colAmount)} | مديونيات: {fn(debtPaidAmount)}
            </p>
          )}
        </div>

        {/* Total Expenses */}
        <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-red-500 before:to-rose-500">
          <p className="text-xs theme-muted font-bold mb-1">إجمالي المصروفات</p>
          <p className="text-lg md:text-xl font-extrabold text-red-400">
            {f(totalExpenses)} <span className="text-xs font-normal">ج.m</span>
          </p>
        </div>

        {/* Remaining Balance */}
        <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-amber-500 before:to-yellow-500">
          <p className="text-xs theme-muted font-bold mb-1">الرصيد المتبقي</p>
          <p className="text-lg md:text-xl font-extrabold theme-gold-light">
            {f(remainingBalance)} <span className="text-xs font-normal">ج.م</span>
          </p>
        </div>
      </div>

      {/* Spend Progress Bar */}
      <div className="theme-card rounded-xl p-4 border theme-border">
        <div className="flex justify-between items-center text-xs font-bold mb-2">
          <span className="theme-muted">نسبة الصرف من الإجمالي المتاح ({fn(totalAvailable)} ج.م)</span>
          <span className={spendPercentage > 90 ? 'text-red-400' : spendPercentage > 75 ? 'text-amber-400' : 'text-green-400'}>
            {spendPercentage.toFixed(1)}% مُصرَف
          </span>
        </div>
        <div className="w-full theme-input rounded-full h-2.5 overflow-hidden border theme-border">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              spendPercentage > 90
                ? 'bg-gradient-to-r from-red-500 to-rose-600'
                : spendPercentage > 75
                ? 'bg-gradient-to-r from-amber-500 to-yellow-600'
                : 'bg-gradient-to-r from-green-500 to-emerald-600'
            }`}
            style={{ width: `${spendPercentage}%` }}
          />
        </div>
      </div>

      {/* Adding & Modifying Finance Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add Expense Panel */}
        <div className="theme-card rounded-xl border theme-border overflow-hidden">
          <div className="theme-input px-4 py-3 border-b theme-border flex items-center gap-2 bg-white/[0.01]">
            <span className="bg-red-500/20 text-red-400 w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs">+</span>
            <span className="font-bold text-sm">إضافة مصروف جديد</span>
          </div>
          <form onSubmit={handleAddExpenseSubmit} className="p-4 space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">اسم المصروف</label>
              <input
                type="text"
                placeholder="مثال: صيانة مصعد، فاتورة مياه عمومية، ..."
                value={expName}
                onChange={(e) => setExpName(e.target.value)}
                className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs theme-muted font-bold">المبلغ (ج.م)</label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={expAmt}
                  onChange={(e) => setExpAmt(e.target.value)}
                  className="w-full theme-input border theme-border rounded-lg py-2 px-3 text-sm theme-text outline-none focus:border-amber-500"
                  min="0"
                  step="any"
                />
              </div>
              <button
                type="submit"
                className="py-2 px-4 theme-bg theme-text hover:bg-amber-500 hover:text-black font-bold text-sm rounded-lg border theme-border hover:border-amber-500 transition-all flex items-center justify-center gap-1.5 h-[38px]"
              >
                <Plus className="w-4 h-4" />
                إضافة مصروف
              </button>
            </div>
          </form>
        </div>

        {/* Collected Money & Manual Overrides */}
        <div className="theme-card rounded-xl border theme-border overflow-hidden">
          <div className="theme-input px-4 py-3 border-b theme-border flex items-center gap-2 bg-white/[0.01]">
            <span className="bg-green-500/20 text-green-400 w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs">💰</span>
            <span className="font-bold text-sm">تفاصيل الرصيد والوارد</span>
          </div>
          <div className="p-4 space-y-4">
            {/* Previous Balance Option */}
            <div className="flex flex-col gap-1">
              <label className="text-xs theme-muted font-bold">
                الرصيد السابق (يُحسب تلقائياً من الشهر الماضي)
              </label>
              <div className="flex gap-2">
                {editingPrev ? (
                  <div className="flex gap-1.5 w-full">
                    <input
                      type="number"
                      value={tempPrev}
                      onChange={(e) => setTempPrev(e.target.value)}
                      className="flex-1 theme-input border theme-border rounded-lg py-1.5 px-3 text-sm font-bold theme-text"
                      min="0"
                      step="any"
                    />
                    <button
                      onClick={handleSavePrev}
                      className="px-3 bg-green-500/10 border border-green-500/30 text-green-400 rounded-lg font-bold text-xs hover:bg-green-500/20"
                    >
                      حفظ
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between w-full theme-input/40 border theme-border rounded-lg py-1.5 px-3">
                    <span className="font-bold text-indigo-400">{fn(prevBalance)} ج.م</span>
                    <button
                      onClick={() => {
                        setTempPrev(prevBalance.toString());
                        setEditingPrev(true);
                      }}
                      className="text-xs font-bold text-amber-500 hover:underline"
                    >
                      تعديل
                    </button>
                  </div>
                )}
              </div>
              {prevMonthSourceLabel && (
                <span className="text-[10px] theme-muted block mt-0.5">{prevMonthSourceLabel}</span>
              )}
            </div>

            {/* Collected amount adder */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs theme-muted font-bold">المبلغ المحصل هذا الشهر</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="أدخل مبلغ لإضافته، مثال: 500"
                  value={addColVal}
                  onChange={(e) => setAddColVal(e.target.value)}
                  className="flex-1 theme-input border theme-border rounded-lg py-1.5 px-3 text-sm theme-text outline-none focus:border-amber-500"
                  min="0"
                  step="any"
                />
                <button
                  onClick={handleAddColAmountSubmit}
                  className="px-4 bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs rounded-lg transition-colors whitespace-nowrap"
                >
                  إضافة +
                </button>
              </div>
              <p className="text-[10px] theme-muted">
                الإجمالي المحصل المباشر الحالي: <span className="font-bold text-green-400">{fn(colAmount)} ج.م</span>
              </p>
            </div>

            {/* Paid debts override */}
            <div className="p-2.5 rounded-lg border border-green-500/10 bg-green-500/[0.02]">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold text-green-400">💳 مديونيات مسددة هذا الشهر</span>
                {editingDebtPaid ? (
                  <button
                    onClick={handleSaveDebtPaid}
                    className="text-[10px] font-bold bg-green-500/20 text-green-400 border border-green-500/30 px-2 py-0.5 rounded"
                  >
                    حفظ
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setTempDebtPaid(debtPaidAmount.toString());
                      setEditingDebtPaid(true);
                    }}
                    className="text-[10px] font-bold text-amber-500 hover:underline"
                  >
                    تعديل المديونيات
                  </button>
                )}
              </div>
              {editingDebtPaid ? (
                <input
                  type="number"
                  value={tempDebtPaid}
                  onChange={(e) => setTempDebtPaid(e.target.value)}
                  className="w-full theme-input border theme-border rounded py-1 px-2 text-xs theme-text"
                  min="0"
                  step="any"
                />
              ) : (
                <p className="text-sm font-black text-green-400">{fn(debtPaidAmount)} ج.م</p>
              )}
              <p className="text-[9px] theme-muted mt-1">تضاف مبالغ الديون المسددة تلقائياً للوارد الكلي للبرج.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Expenses Log Table */}
      <div className="theme-card rounded-xl border theme-border overflow-hidden">
        <div className="theme-input px-4 py-3 border-b theme-border flex justify-between items-center bg-white/[0.01]">
          <span className="font-bold text-sm">سجل ومصاريف الشهر الحالي</span>
          <span className="text-xs theme-muted font-bold">{expenses.length} مصروفات</span>
        </div>
        {expenses.length === 0 ? (
          <div className="p-8 text-center text-sm theme-muted">📂 لم يتم تسجيل أي مصروفات في هذا الشهر بعد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm border-collapse">
              <thead>
                <tr className="theme-input border-b theme-border">
                  <th className="p-3 font-bold theme-muted text-xs w-12 text-center">#</th>
                  <th className="p-3 font-bold theme-gold">المصروف / البيان</th>
                  <th className="p-3 font-bold theme-gold text-center">التاريخ</th>
                  <th className="p-3 font-bold theme-gold text-left">المبلغ</th>
                  <th className="p-3 font-bold theme-gold text-center w-16">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e, index) => (
                  <tr key={e.id} className="border-b theme-border hover:bg-white/[0.01] transition-colors">
                    <td className="p-3 text-center text-xs theme-muted">{index + 1}</td>
                    <td className="p-3 font-bold theme-text">{e.name}</td>
                    <td className="p-3 text-center text-xs theme-muted">{e.date}</td>
                    <td className="p-3 text-left font-extrabold text-red-400 font-mono">{fn(e.amount)} ج.م</td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => {
                          if (confirm(`هل تريد بالتأكيد حذف مصروف: ${e.name}؟`)) {
                            onDeleteExpense(e.id);
                          }
                        }}
                        className="p-1 text-red-400 hover:bg-red-500/10 rounded transition-colors"
                      >
                        <Trash className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
