import React, { useRef, useState } from 'react';
import { Sun, Moon, Download, Upload, Trash2, Phone, FileText } from 'lucide-react';
import { Building } from '../types';
import { getBuildingTotalApts } from '../utils';

interface SettingsTabProps {
  building: Building;
  darkMode: boolean;
  onToggleDarkMode: (val: boolean) => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
  onClearAll: () => void;
  onExportWord: (lang: 'en' | 'ar') => void;
  onExportAccountsPDF: () => void;
  onExportReceipts: () => void;
  onExportReceiptsPDF: () => void;
  buildings: Building[];
  onToggleBuildingStatus: (id: string) => void;
  onAddBuilding?: (name: string, floors: number, aptsPerFloor: number, password?: string) => void;
  onDeleteBuilding?: (id: string) => void;
  onUpdateBuildingPassword?: (id: string, newPass: string) => void;
}

export default function SettingsTab({
  building,
  darkMode,
  onToggleDarkMode,
  onBackup,
  onRestore,
  onClearAll,
  onExportWord,
  onExportAccountsPDF,
  onExportReceipts,
  onExportReceiptsPDF,
  buildings,
  onToggleBuildingStatus,
  onAddBuilding,
  onDeleteBuilding,
  onUpdateBuildingPassword,
}: SettingsTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteValue, setPasteValue] = useState('');

  // Added states for adding new building
  const [newBldName, setNewBldName] = useState('');
  const [newBldFloors, setNewBldFloors] = useState('');
  const [newBldApts, setNewBldApts] = useState('');
  const [newBldPassword, setNewBldPassword] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [authCode, setAuthCode] = useState('');
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [authError, setAuthError] = useState(false);

  // States for deleting a building
  const [deleteBldId, setDeleteBldId] = useState<string | null>(null);
  const [deleteAuthCode, setDeleteAuthCode] = useState('');
  const [deleteAuthError, setDeleteAuthError] = useState(false);

  // States for password management
  const [passwordMgrPassword, setPasswordMgrPassword] = useState('');
  const [isPasswordMgrUnlocked, setIsPasswordMgrUnlocked] = useState(false);
  const [passwordMgrError, setPasswordMgrError] = useState(false);
  const [selectedBldForPassChange, setSelectedBldForPassChange] = useState(buildings[0]?.id || '');
  const [currentBldPassInput, setCurrentBldPassInput] = useState('');
  const [newBldPassInput, setNewBldPassInput] = useState('');
  const [passChangeSuccessMsg, setPassChangeSuccessMsg] = useState('');
  const [passChangeErrorMsg, setPassChangeErrorMsg] = useState('');

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authCode.trim() === '5070') {
      setShowAuthPrompt(false);
      setShowAddForm(true);
      setAuthCode('');
      setAuthError(false);
    } else {
      setAuthError(true);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newBldName.trim();
    const floors = parseInt(newBldFloors);
    const apts = parseInt(newBldApts);

    if (!name) {
      alert('الرجاء إدخال اسم البرج!');
      return;
    }
    if (isNaN(floors) || floors < 1 || floors > 50) {
      alert('الرجاء إدخال عدد أدوار صحيح بين 1 و 50!');
      return;
    }
    if (isNaN(apts) || apts < 1 || apts > 20) {
      alert('الرجاء إدخال عدد شقق صحيح بين 1 و 20!');
      return;
    }

    if (onAddBuilding) {
      onAddBuilding(name, floors, apts, newBldPassword.trim() || undefined);
      setNewBldName('');
      setNewBldFloors('');
      setNewBldApts('');
      setNewBldPassword('');
      setShowAddForm(false);
    }
  };

  const handleDeleteAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteAuthCode.trim() === '5070') {
      if (deleteBldId && onDeleteBuilding) {
        onDeleteBuilding(deleteBldId);
      }
      setDeleteBldId(null);
      setDeleteAuthCode('');
      setDeleteAuthError(false);
    } else {
      setDeleteAuthError(true);
    }
  };

  const handlePasswordMgrAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordMgrPassword.trim() === '552211') {
      setIsPasswordMgrUnlocked(true);
      setPasswordMgrError(false);
      setPasswordMgrPassword('');
      if (buildings.length > 0) {
        setSelectedBldForPassChange(buildings[0].id);
      }
    } else {
      setPasswordMgrError(true);
    }
  };

  const handlePasswordChangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBld = buildings.find(b => b.id === selectedBldForPassChange);
    if (!targetBld) {
      setPassChangeErrorMsg('البرج المحدد غير موجود!');
      setPassChangeSuccessMsg('');
      return;
    }
    if (targetBld.password !== currentBldPassInput.trim()) {
      setPassChangeErrorMsg('الرقم السري الحالي للبرج غير صحيح!');
      setPassChangeSuccessMsg('');
      return;
    }
    if (!newBldPassInput.trim()) {
      setPassChangeErrorMsg('الرجاء إدخال رقم سري جديد صالح!');
      setPassChangeSuccessMsg('');
      return;
    }

    if (onUpdateBuildingPassword) {
      onUpdateBuildingPassword(selectedBldForPassChange, newBldPassInput.trim());
      setPassChangeSuccessMsg(`تم تغيير الرقم السري لـ (${targetBld.name}) بنجاح!`);
      setPassChangeErrorMsg('');
      setCurrentBldPassInput('');
      setNewBldPassInput('');
    }
  };

  const handlePasteImport = () => {
    if (!pasteValue.trim()) {
      alert('الرجاء لصق نص النسخة الاحتياطية أولاً!');
      return;
    }
    try {
      const parsed = JSON.parse(pasteValue.trim());
      if (typeof parsed !== 'object' || parsed === null) {
        throw new Error('البيانات ليست كائن JSON صالح!');
      }
      const blob = new Blob([pasteValue.trim()], { type: 'application/json' });
      const file = new File([blob], 'backup.json', { type: 'application/json' });
      onRestore(file);
    } catch (e: any) {
      alert(`نص النسخة الاحتياطية غير صالح: ${e.message}`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onRestore(file);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in py-4">
      {/* Visual Mode Selector */}
      <div className="theme-card rounded-xl border theme-border p-5 space-y-4">
        <h3 className="font-extrabold text-sm theme-gold-light border-b theme-border pb-2">🎨 المظهر والوضع البصري</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold theme-text">تغيير وضع الألوان</p>
            <p className="text-xs theme-muted">التبديل الفوري بين المظهر الداكن والمظهر الفاتح المريح للعين</p>
          </div>
          <button
            onClick={() => onToggleDarkMode(!darkMode)}
            className="p-2.5 rounded-lg border theme-border theme-text hover:border-amber-500 transition-colors flex items-center gap-2"
          >
            {darkMode ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold">الوضع النهاري</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-bold">الوضع الليلي</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Buildings Configuration Manager */}
      <div className="theme-card rounded-xl border theme-border p-5 space-y-4">
        <h3 className="font-extrabold text-sm theme-gold-light border-b theme-border pb-2">🏢 إدارة وحالة الأبراج السكنية</h3>
        <p className="text-xs theme-muted">بإمكانك غلق أو فتح أو حذف أي برج سكني. الأبراج المغلقة لن تظهر في شريط التنقل أو اللوحة العامة مؤقتاً لتسهيل التركيز.</p>
        <div className="space-y-3">
          {buildings.map((b) => {
            if (deleteBldId === b.id) {
              return (
                <form 
                  key={b.id} 
                  onSubmit={handleDeleteAuthSubmit} 
                  className="space-y-3 bg-red-950/20 p-4 rounded-xl border border-red-500/20 animate-fade-in"
                >
                  <h4 className="text-xs font-black text-red-400 flex items-center gap-1">
                    <span>⚠️ تأكيد حذف ({b.name})</span>
                  </h4>
                  <p className="text-[10px] theme-muted leading-relaxed">
                    عملية الحذف نهائية وسوف تقوم بمسح جميع الشهور وحسابات هذا البرج بالكامل. يرجى إدخال الرقم السري للإدارة لتأكيد الحذف:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      required
                      placeholder="الرمز السري للإدارة"
                      value={deleteAuthCode}
                      onChange={(e) => setDeleteAuthCode(e.target.value)}
                      className="flex-1 theme-input border border-red-500/20 rounded py-1.5 px-3 text-xs theme-text bg-neutral-900 outline-none focus:border-red-500"
                    />
                    <button
                      type="submit"
                      className="py-1.5 px-3 rounded bg-red-600 text-white hover:bg-red-700 text-xs font-bold cursor-pointer"
                    >
                      تأكيد المسح 🗑️
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteBldId(null);
                        setDeleteAuthCode('');
                        setDeleteAuthError(false);
                      }}
                      className="py-1.5 px-3 rounded border theme-border hover:bg-white/5 text-xs font-bold theme-muted cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                  {deleteAuthError && (
                    <p className="text-[10px] text-red-400 font-bold">❌ الرقم السري غير صحيح!</p>
                  )}
                </form>
              );
            }

            return (
              <div key={b.id} className="flex items-center justify-between p-3 rounded-lg border theme-border bg-neutral-900/40">
                <div>
                  <p className="text-xs font-black theme-text flex items-center gap-1.5">
                    <span>🏢 {b.name}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${b.closed ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                      {b.closed ? 'مغلق مؤقتاً' : 'نشط ومفتوح'}
                    </span>
                  </p>
                  <p className="text-[10px] theme-muted mt-0.5">
                    عدد الأدوار: {b.floors} | شقق لكل دور: {b.aptsPerFloor} | إجمالي الشقق: {getBuildingTotalApts(b)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onToggleBuildingStatus(b.id)}
                    className={`py-1.5 px-3 rounded-lg font-bold text-xs transition-colors border ${
                      b.closed
                        ? 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                        : 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                    }`}
                  >
                    {b.closed ? '🔓 فتح البرج' : '🔒 غلق البرج'}
                  </button>
                  <button
                    onClick={() => {
                      setDeleteBldId(b.id);
                      setDeleteAuthCode('');
                      setDeleteAuthError(false);
                    }}
                    className="py-1.5 px-3 rounded-lg font-bold text-xs text-red-400 border border-red-500/20 hover:bg-red-500/10 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t theme-border">
          {!showAddForm && !showAuthPrompt ? (
            <button
              type="button"
              onClick={() => setShowAuthPrompt(true)}
              className="w-full py-2.5 px-4 rounded-lg border border-dashed border-amber-500/40 text-amber-400 hover:bg-amber-500/5 transition-colors font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>➕ إضافة برج سكني جديد</span>
            </button>
          ) : showAuthPrompt ? (
            <form onSubmit={handleAuthSubmit} className="space-y-3 bg-neutral-950/20 p-4 rounded-xl border border-amber-500/10 max-w-sm mx-auto">
              <h4 className="text-xs font-black text-amber-400 flex items-center gap-1">
                <span>🔒 صلاحية الإضافة مطلوبة</span>
              </h4>
              <p className="text-[10px] theme-muted leading-relaxed">
                يرجى إدخال الرقم السري المعتمد لفتح نموذج إضافة برج سكني جديد:
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  placeholder="الرمز السري"
                  value={authCode}
                  onChange={(e) => setAuthCode(e.target.value)}
                  className="flex-1 theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-900"
                />
                <button
                  type="submit"
                  className="py-1.5 px-3 rounded bg-amber-500 text-black hover:bg-amber-600 text-xs font-bold cursor-pointer"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthPrompt(false);
                    setAuthCode('');
                    setAuthError(false);
                  }}
                  className="py-1.5 px-3 rounded border theme-border hover:bg-white/5 text-xs font-bold theme-muted cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
              {authError && (
                <p className="text-[10px] text-red-400 font-bold">❌ الرقم السري غير صحيح!</p>
              )}
            </form>
          ) : (
            <form onSubmit={handleAddSubmit} className="space-y-3.5 bg-white/[0.01] p-4 rounded-xl border border-amber-500/10 animate-fade-in">
              <h4 className="text-xs font-black text-amber-400 flex items-center gap-1">
                <span>🏢 إضافة برج سكني جديد</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] theme-muted font-bold">اسم البرج</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: برج الصفا"
                    value={newBldName}
                    onChange={(e) => setNewBldName(e.target.value)}
                    className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] theme-muted font-bold">عدد الأدوار (1-50)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="50"
                    placeholder="مثال: 12"
                    value={newBldFloors}
                    onChange={(e) => setNewBldFloors(e.target.value)}
                    className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] theme-muted font-bold">شقق بكل دور (1-20)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="20"
                    placeholder="مثال: 4"
                    value={newBldApts}
                    onChange={(e) => setNewBldApts(e.target.value)}
                    className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] theme-muted font-bold">الرقم السري للبرج الجديد</label>
                  <input
                    type="text"
                    placeholder="رمز الدخول الخاص بالبرج"
                    value={newBldPassword}
                    onChange={(e) => setNewBldPassword(e.target.value)}
                    className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20 font-mono"
                  />
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="py-1 px-3 rounded-lg border theme-border text-xs font-bold theme-muted hover:bg-white/5 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="py-1 px-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:bg-amber-500/30 text-xs font-bold cursor-pointer"
                >
                  حفظ البرج الجديد
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Password Management Section */}
      <div className="theme-card rounded-xl border theme-border p-5 space-y-4">
        <h3 className="font-extrabold text-sm theme-gold-light border-b theme-border pb-2">🔑 إدارة وتغيير كلمات السر للأبراج</h3>
        <p className="text-xs theme-muted">يتيح لك هذا القسم تعديل وتحديث الرقم السري لكل برج على حدة للتحكم في خصوصية الملفات المالية.</p>
        
        {!isPasswordMgrUnlocked ? (
          <form onSubmit={handlePasswordMgrAuthSubmit} className="space-y-3 bg-neutral-950/20 p-4 rounded-xl border border-amber-500/10 max-w-sm mx-auto">
            <h4 className="text-xs font-black text-amber-400 flex items-center gap-1">
              <span>🔒 صلاحية إدارة كلمات السر مطلوبة</span>
            </h4>
            <p className="text-[10px] theme-muted leading-relaxed">
              يرجى إدخال الرقم السري الرئيسي لفتح قسم إدارة الأرقام السرية:
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                required
                placeholder="الرمز السري الرئيسي"
                value={passwordMgrPassword}
                onChange={(e) => setPasswordMgrPassword(e.target.value)}
                className="flex-1 theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-900"
              />
              <button
                type="submit"
                className="py-1.5 px-3 rounded bg-amber-500 text-black hover:bg-amber-600 text-xs font-bold cursor-pointer"
              >
                تأكيد
              </button>
            </div>
            {passwordMgrError && (
              <p className="text-[10px] text-red-400 font-bold">❌ الرقم السري الرئيسي غير صحيح!</p>
            )}
          </form>
        ) : (
          <form onSubmit={handlePasswordChangeSubmit} className="space-y-4 bg-white/[0.01] p-4 rounded-xl border border-amber-500/10 animate-fade-in">
            <h4 className="text-xs font-black text-amber-400 flex items-center gap-1">
              <span>🔑 تغيير الرقم السري لبرج سكني</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] theme-muted font-bold">اختيار البرج السكني</label>
                <select
                  value={selectedBldForPassChange}
                  onChange={(e) => {
                    setSelectedBldForPassChange(e.target.value);
                    setPassChangeSuccessMsg('');
                    setPassChangeErrorMsg('');
                  }}
                  className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20"
                >
                  <option value="" disabled>-- اختر البرج --</option>
                  {buildings.map(b => (
                    <option key={b.id} value={b.id} className="bg-neutral-900 text-white">{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] theme-muted font-bold">الرقم السري الحالي للبرج</label>
                <input
                  type="password"
                  required
                  placeholder="الرمز الحالي"
                  value={currentBldPassInput}
                  onChange={(e) => {
                    setCurrentBldPassInput(e.target.value);
                    setPassChangeSuccessMsg('');
                    setPassChangeErrorMsg('');
                  }}
                  className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] theme-muted font-bold">الرقم السري الجديد للبرج</label>
                <input
                  type="text"
                  required
                  placeholder="الرمز الجديد"
                  value={newBldPassInput}
                  onChange={(e) => {
                    setNewBldPassInput(e.target.value);
                    setPassChangeSuccessMsg('');
                    setPassChangeErrorMsg('');
                  }}
                  className="w-full theme-input border theme-border rounded py-1.5 px-3 text-xs theme-text outline-none focus:border-amber-500 bg-neutral-950/20 font-mono"
                />
              </div>
            </div>
            
            <div className="flex items-center justify-between pt-2">
              <div>
                {passChangeSuccessMsg && (
                  <p className="text-xs text-green-400 font-bold">✅ {passChangeSuccessMsg}</p>
                )}
                {passChangeErrorMsg && (
                  <p className="text-xs text-red-400 font-bold">❌ {passChangeErrorMsg}</p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPasswordMgrUnlocked(false);
                    setCurrentBldPassInput('');
                    setNewBldPassInput('');
                    setPassChangeSuccessMsg('');
                    setPassChangeErrorMsg('');
                  }}
                  className="py-1 px-3 rounded-lg border theme-border text-xs font-bold theme-muted hover:bg-white/5 cursor-pointer"
                >
                  إغلاق الإدارة 🔒
                </button>
                <button
                  type="submit"
                  className="py-1 px-4 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:bg-amber-500/30 text-xs font-bold cursor-pointer"
                >
                  تحديث كلمة المرور
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Receipts Exports */}
      <div className="theme-card rounded-xl border theme-border p-5 space-y-4">
        <h3 className="font-extrabold text-sm theme-gold-light border-b theme-border pb-2">🧾 تصدير الإيصالات المطبوعة</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={onExportReceipts}
            className="p-3 text-right theme-input border theme-border hover:border-emerald-500 rounded-lg transition-all group"
          >
            <p className="text-xs font-bold theme-text group-hover:text-emerald-400">🧾 تحميل إيصالات Word</p>
            <p className="text-[10px] theme-muted mt-0.5">5 إيصالات مدمجة بالصفحة - جاهزة للطباعة والتعديل بملف وورد</p>
          </button>
          <button
            onClick={onExportReceiptsPDF}
            className="p-3 text-right theme-input border theme-border hover:border-red-500 rounded-lg transition-all group"
          >
            <p className="text-xs font-bold theme-text group-hover:text-red-400">📄 تحميل إيصالات PDF ملونة</p>
            <p className="text-[10px] theme-muted mt-0.5">إصدارات ملونة أنيقة للطباعة الفورية مع ختم مائي بيضاوي</p>
          </button>
        </div>
      </div>

      {/* Financial Reports Exports */}
      <div className="theme-card rounded-xl border theme-border p-5 space-y-4">
        <h3 className="font-extrabold text-sm theme-gold-light border-b theme-border pb-2">📊 تصدير كشوف الحسابات المعتمدة</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => onExportWord('ar')}
            className="p-3 text-center theme-input border theme-border hover:border-amber-500 rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4 mx-auto theme-gold mb-1" />
            <p className="text-xs font-bold theme-text">كشف مالي بالعربية (Word)</p>
          </button>
          <button
            onClick={() => onExportWord('en')}
            className="p-3 text-center theme-input border theme-border hover:border-amber-500 rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4 mx-auto theme-gold mb-1" />
            <p className="text-xs font-bold theme-text">كشف مالي بالإنجليزية (Word)</p>
          </button>
          <button
            onClick={onExportAccountsPDF}
            className="p-3 text-center theme-input border theme-border hover:border-red-500 rounded-lg transition-colors"
          >
            <FileText className="w-4 h-4 mx-auto text-red-400 mb-1" />
            <p className="text-xs font-bold theme-text">كشف مالي PDF ملون</p>
          </button>
        </div>
      </div>

      {/* Backup and Restore */}
      <div className="theme-card rounded-xl border theme-border p-5 space-y-4">
        <h3 className="font-extrabold text-sm theme-gold-light border-b theme-border pb-2">💾 الحفاظ على البيانات والنسخ الاحتياطي</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col justify-between">
            <div>
              <p className="text-sm font-bold theme-text">نسخة احتياطية مشفرة</p>
              <p className="text-xs theme-muted">تصدير كافة الحسابات والمديونيات والسكان في ملف JSON مستقل للكمبيوتر أو الهاتف</p>
            </div>
            <button
              onClick={onBackup}
              className="mt-3 py-2 px-4 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-colors font-bold text-xs rounded-lg flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              تصدير نسخة احتياطية ⬇
            </button>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <p className="text-sm font-bold theme-text">استعادة نسخة احتياطية</p>
              <p className="text-xs theme-muted">رفع واسترجاع كافة البيانات التاريخية من ملف النسخة الاحتياطية .json الخاص بك</p>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="*/*"
              className="hidden"
            />
            <div className="mt-3 flex flex-col gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="py-2 px-4 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10 transition-colors font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 w-full"
              >
                <Upload className="w-4 h-4" />
                رفع واستيراد نسخة احتياطية ⬆
              </button>
              
              <button
                onClick={() => setShowPaste(!showPaste)}
                className="py-1 px-3 text-[11px] text-amber-500 hover:underline text-center font-bold"
              >
                {showPaste ? "إخفاء خيار اللصق اليدوي ⬆" : "أو لصق نص النسخة الاحتياطية يدوياً 📝"}
              </button>
            </div>

            {showPaste && (
              <div className="mt-3 p-3 border theme-border rounded-lg space-y-2 bg-amber-500/[0.02]">
                <p className="text-[11px] theme-muted text-right">قم بلصق محتويات ملف النسخة الاحتياطية (.json) في المربع أدناه ثم اضغط استيراد:</p>
                <textarea
                  value={pasteValue}
                  onChange={(e) => setPasteValue(e.target.value)}
                  placeholder='{"bq_..."}'
                  dir="ltr"
                  className="w-full h-24 p-2 text-xs font-mono theme-input border theme-border rounded-lg focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={handlePasteImport}
                  className="w-full py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-md transition-colors"
                >
                  استيراد النص المنسوخ الآن ✅
                </button>
              </div>
            )}
          </div>
        </div>
      </div>



      {/* Danger Zone */}
      <div className="theme-card rounded-xl border border-red-500/20 p-5 space-y-4 bg-red-500/[0.01]">
        <h3 className="font-extrabold text-sm text-red-400 border-b border-red-500/10 pb-2">⚠️ منطقة الخطر</h3>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-sm font-bold text-red-400">مسح وحذف كافة البيانات</p>
            <p className="text-xs theme-muted">سيقوم هذا بإلغاء وتصفير كافة سجلات الشهور، السكان، المصروفات، والمديونيات تماماً.</p>
          </div>
          <button
            onClick={() => {
              if (confirm('تنبيه هام جداً: هل تريد بالتأكيد مسح كافة بيانات البرنامج والشهور والمديونيات بشكل كلي ونهائي؟ لا يمكن التراجع عن هذا الإجراء!')) {
                onClearAll();
              }
            }}
            className="py-2 px-4 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg flex items-center gap-1 transition-all hover:scale-[1.01]"
          >
            <Trash2 className="w-4 h-4" />
            مسح كافة البيانات نهائياً
          </button>
        </div>
      </div>

      {/* Engineer credits footer */}
      <div className="text-center space-y-2 py-4">
        <p className="text-xs theme-muted font-bold">{building.name} — تطبيق إدارة الحسابات والواردات</p>
        <div className="text-[10px] theme-muted space-y-0.5">
          <p className="text-amber-500 font-bold">إصدار حديث مع تاب البيانات الموحد v3.0.0</p>
          <p>إعداد وتطوير مالي: المهندس هاني بيومي</p>
          <p className="flex items-center justify-center gap-1 font-mono text-[11px]">
            <Phone className="w-3 h-3 text-green-400" />
            01276502639
          </p>
        </div>
      </div>
    </div>
  );
}
