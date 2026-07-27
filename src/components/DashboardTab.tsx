import React, { useState } from 'react';
import { Building } from '../types';
import { f, fn, getBuildingTotalApts } from '../utils';
import { 
  Building2, 
  TrendingUp, 
  DollarSign, 
  ArrowLeftRight, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ChevronLeft,
  BookOpen,
  Receipt,
  PiggyBank,
  Users,
  Lock,
  ArrowDownToLine,
  HelpCircle,
  FileSpreadsheet
} from 'lucide-react';

interface DashboardTabProps {
  buildings: Building[];
  onSelectBuilding: (id: string) => void;
  activeBuildingId: string;
  selectedMonth: string;
  selectedYear: number;
  onSwitchTab: (tab: 'dashboard' | 'accounts' | 'receipts' | 'debts' | 'data' | 'bulk' | 'settings') => void;
}

export default function DashboardTab({
  buildings,
  onSelectBuilding,
  activeBuildingId,
  selectedMonth,
  selectedYear,
  onSwitchTab,
}: DashboardTabProps) {
  const MONTHS = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];
  
  const monthIndex = MONTHS.indexOf(selectedMonth) + 1;
  const monthKey = `${selectedYear}-${String(monthIndex).padStart(2, '0')}`;

  // Get active building object
  const activeBuilding = buildings.find(b => b.id === activeBuildingId) || buildings[0];

  // Helper to load financial stats for a specific building
  const getBuildingStats = (b: Building) => {
    const suffix = b.id === 'brg_alquds' ? '' : `_${b.id}`;
    const masterAptsKey = `bq${suffix}_master_apts`;
    const monthDataKey = `bq${suffix}_m_${monthKey}`;

    // Load master residents count
    const rawMaster = localStorage.getItem(masterAptsKey);
    let totalUnits = getBuildingTotalApts(b);
    if (rawMaster) {
      try {
        const parsed = JSON.parse(rawMaster);
        if (Array.isArray(parsed)) totalUnits = parsed.length;
      } catch {}
    }

    // Load monthly data
    const rawMonth = localStorage.getItem(monthDataKey);
    let totalCollected = 0;
    let totalExpenses = 0;
    let prevBalance = 0;
    let paidCount = 0;
    let skippedCount = 0;
    let isInitialized = false;

    if (rawMonth) {
      try {
        const parsed = JSON.parse(rawMonth);
        isInitialized = true;
        totalCollected = (parsed.col || 0) + (parsed.debtPaid || 0);
        prevBalance = parsed.prev || 0;
        
        if (Array.isArray(parsed.exps)) {
          totalExpenses = parsed.exps.reduce((sum: number, e: any) => sum + (e.amount || 0), 0);
        }

        if (Array.isArray(parsed.apts)) {
          parsed.apts.forEach((apt: any) => {
            if (apt.paid === 1) paidCount++;
            if (apt.skip === 1) skippedCount++;
          });
        }
      } catch {}
    }

    const netBalance = prevBalance + totalCollected - totalExpenses;
    const billableUnits = totalUnits - skippedCount;
    const collectionRate = billableUnits > 0 ? (paidCount / billableUnits) * 100 : 0;

    return {
      totalUnits,
      billableUnits,
      paidCount,
      skippedCount,
      totalCollected,
      totalExpenses,
      prevBalance,
      netBalance,
      collectionRate,
      isInitialized,
    };
  };

  const activeStats = getBuildingStats(activeBuilding);

  // Guide Tabs State
  const [guideTab, setGuideTab] = useState<'intro' | 'start_month' | 'receipts' | 'debts' | 'backup'>('intro');

  return (
    <div className="space-y-8 animate-fade-in py-4">
      
      {/* Top Banner focused on active building */}
      <div className="relative overflow-hidden theme-card border border-amber-500/20 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_top_right,rgba(212,168,67,0.06),transparent_50%)]">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded bg-amber-500/10 text-amber-500 text-xs font-bold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 animate-spin" /> البرج النشط حالياً
            </span>
            <span className="text-xs theme-muted">تغطية مالية شاملة للبرج المحدد</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-black theme-text">
            {activeBuilding.name} 🏢
          </h2>
          <p className="text-sm theme-muted max-w-xl">
            تستعرض هذه الصفحة البيانات الإحصائية والتحليلات المالية المخصصة لشهر <span className="text-amber-400 font-bold">{selectedMonth} {selectedYear}</span>. يمكنك إدخال البيانات المباشرة وإصدار الإيصالات للبرج النشط عبر علامات التبويب المتاحة.
          </p>
        </div>

        {/* Quick Month Widget */}
        <div className="flex items-center gap-3 p-3 rounded-xl border theme-border bg-neutral-900/40">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500 font-bold text-lg">
            📅
          </div>
          <div>
            <p className="text-[10px] theme-muted font-bold">الشهر النشط للبرج</p>
            <p className="text-sm font-black text-amber-400">{selectedMonth} {selectedYear}</p>
          </div>
        </div>
      </div>

      {/* Active Building Financial Statistics (Only Active Building - No Aggregation) */}
      <div className="space-y-3">
        <h3 className="font-extrabold text-xs theme-muted tracking-wider uppercase flex items-center gap-1.5">
          <span>📊 الحالة المالية والتحليلات الخاصة بـ ({activeBuilding.name})</span>
        </h3>
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Net Balance */}
          <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-amber-500 before:to-yellow-500 shadow-lg shadow-black/10">
            <div className="flex justify-between items-start">
              <p className="text-xs theme-muted font-bold mb-1">صافي رصيد الخزينة</p>
              <DollarSign className="w-4 h-4 theme-gold-light" />
            </div>
            <p className="text-lg md:text-xl font-extrabold theme-gold-light">
              {f(activeStats.netBalance)} <span className="text-xs font-normal">ج.م</span>
            </p>
            <p className="text-[9px] theme-muted mt-1 leading-tight">الرصيد الفعلي المتوفر بخزينة هذا البرج</p>
          </div>

          {/* Collected */}
          <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-green-500 before:to-emerald-500 shadow-lg shadow-black/10">
            <div className="flex justify-between items-start">
              <p className="text-xs theme-muted font-bold mb-1">إجمالي المقبوضات</p>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-lg md:text-xl font-extrabold text-green-400">
              {f(activeStats.totalCollected)} <span className="text-xs font-normal">ج.م</span>
            </p>
            <p className="text-[9px] theme-muted mt-1 leading-tight">المبالغ الشهرية المحصلة + الديون المسددة</p>
          </div>

          {/* Expenses */}
          <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-red-500 before:to-rose-500 shadow-lg shadow-black/10">
            <div className="flex justify-between items-start">
              <p className="text-xs theme-muted font-bold mb-1">إجمالي المصروفات</p>
              <ArrowLeftRight className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-lg md:text-xl font-extrabold text-red-400">
              {f(activeStats.totalExpenses)} <span className="text-xs font-normal">ج.م</span>
            </p>
            <p className="text-[9px] theme-muted mt-1 leading-tight">كافة مصاريف الصيانة والتشغيل للبرج</p>
          </div>

          {/* Collection Rate */}
          <div className="theme-card rounded-xl p-4 border theme-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-1 before:bg-gradient-to-r before:from-indigo-500 before:to-purple-500 shadow-lg shadow-black/10">
            <div className="flex justify-between items-start">
              <p className="text-xs theme-muted font-bold mb-1">نسبة سداد الاشتراكات</p>
              <CheckCircle2 className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-lg md:text-xl font-extrabold text-indigo-400">
              {activeStats.collectionRate.toFixed(1)}%
            </p>
            <p className="text-[9px] theme-muted mt-1 leading-tight">
              تم تحصيل {activeStats.paidCount} من {activeStats.billableUnits} شقة نشطة
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Active Building Details & Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Active Tower Big Status Card */}
        <div className="lg:col-span-1 theme-card rounded-2xl border border-amber-500/20 p-5 space-y-5 relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 p-4 opacity-[0.02]">
            <Building2 className="w-40 h-40" />
          </div>

          <div className="space-y-4">
            <div className="border-b theme-border pb-3">
              <span className="text-[10px] text-amber-400 font-extrabold uppercase tracking-wide">الملف الفني والهيكل</span>
              <h4 className="text-lg font-black theme-text mt-0.5">{activeBuilding.name}</h4>
              <p className="text-xs theme-muted mt-1">
                البرج يحتوي على <span className="text-amber-400 font-bold">{activeBuilding.floors}</span> دوراً سكنياً، بمعدل شقق <span className="text-amber-400 font-bold">{activeBuilding.aptsPerFloor}</span> بكل دور.
              </p>
            </div>

            {/* Quick Specs */}
            <div className="grid grid-cols-2 gap-3 text-right">
              <div className="p-3 rounded-xl bg-neutral-900/30 border theme-border">
                <span className="text-[10px] theme-muted block font-bold">إجمالي الشقق</span>
                <span className="text-sm font-black theme-text">{activeStats.totalUnits} شقة</span>
              </div>
              <div className="p-3 rounded-xl bg-neutral-900/30 border theme-border">
                <span className="text-[10px] theme-muted block font-bold">الشقق المستبعدة</span>
                <span className="text-sm font-black theme-text">{activeStats.skippedCount} شقة</span>
              </div>
            </div>

            {/* Progress of Collection bar */}
            <div className="space-y-2 pt-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="theme-muted">مؤشر الإنجاز والتحصيل</span>
                <span className="text-amber-400">{activeStats.collectionRate.toFixed(1)}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full theme-input overflow-hidden border theme-border">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-600 rounded-full transition-all duration-500"
                  style={{ width: `${activeStats.collectionRate}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] theme-muted">
                <span>مسدد: {activeStats.paidCount} شقق</span>
                <span>مستهدف: {activeStats.billableUnits} شقة</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-5 border-t theme-border">
            {/* Status alerts */}
            {!activeStats.isInitialized ? (
              <div className="p-3 rounded-xl bg-red-500/5 border border-red-500/10 flex items-center gap-2 text-xs text-red-400 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>الشهر المالي غير مهيأ لهذا البرج السكني بعد!</span>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10 flex items-center gap-2 text-xs text-emerald-400 font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>الشهر مفعّل بالكامل وجاهز للتحصيل.</span>
              </div>
            )}

            {/* Quick Actions Router */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => onSwitchTab('accounts')}
                className="w-full py-2 px-3 rounded-xl bg-amber-500 text-black hover:bg-amber-600 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>دخول لإدارة الحسابات والمصروفات</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => onSwitchTab('receipts')}
                className="w-full py-2 px-3 rounded-xl border theme-border hover:border-amber-500/40 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-amber-400"
              >
                <span>إصدار الإيصالات الملونة والحرارية</span>
              </button>
            </div>
          </div>
        </div>

        {/* Developer interactive Guide / Manual Section (تنويعات عن التطبيق وكيفية استخدامه) */}
        <div className="lg:col-span-2 theme-card rounded-2xl border theme-border p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b theme-border pb-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-black theme-text">كتيب الإرشادات التشغيلية المطور</h4>
                <p className="text-[10px] theme-muted mt-0.5">تفاصيل تشغيل التطبيق والتحكم المالي الذكي بالأبراج</p>
              </div>
            </div>

            {/* Interactive horizontal mini guide tabs */}
            <div className="flex flex-wrap gap-1.5 border-b theme-border pb-2.5">
              {[
                { id: 'intro', label: 'ℹ️ لمحة عن التطبيق', icon: HelpCircle },
                { id: 'start_month', label: '📅 بدء شهر جديد', icon: Building2 },
                { id: 'receipts', label: '🧾 الإيصالات والطباعة', icon: Receipt },
                { id: 'debts', label: '⚠️ الديون والتحصيل', icon: PiggyBank },
                { id: 'backup', label: '💾 الحفظ الاحتياطي', icon: ArrowDownToLine }
              ].map(tab => {
                const Icon = tab.icon;
                const isSelected = guideTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setGuideTab(tab.id as any)}
                    className={`py-1.5 px-2.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      isSelected 
                        ? 'bg-amber-500/10 border border-amber-500/30 text-amber-400 font-black' 
                        : 'border border-transparent theme-text hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Guide content switcher */}
            <div className="pt-2 text-right leading-relaxed text-xs theme-muted space-y-3 min-h-[160px]">
              
              {guideTab === 'intro' && (
                <div className="space-y-2.5 animate-fade-in">
                  <p className="font-bold text-amber-400">🏢 نظام الحسابات وإدارة الأبراج السكنية الموحد:</p>
                  <p className="text-[11px]">
                    تم تصميم هذا التطبيق لخدمة مكاتب الإدارة ومجالس إدارة العقارات لتسهيل أعمال المحاسبة الدورية (الشهرية والسنوية) للوحدات السكنية. يتيح لك التطبيق بشكل مرن إدارة حسابات كل برج على حدة، وتوزيع المصروفات المشتركة، وحساب نسب التحصيل بدقة متناهية.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-neutral-900/20 border theme-border flex items-start gap-2">
                      <span className="text-amber-500">✔️</span>
                      <span><strong>فصل الحسابات بالكامل:</strong> لكل برج سكناته وإيصالاته ومصروفاته المستقلة، مع حماية بكلمة مرور خاصة لضمان الأمان.</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-neutral-900/20 border theme-border flex items-start gap-2">
                      <span className="text-amber-500">✔️</span>
                      <span><strong>متوافق مع طابعات الفواتير:</strong> توليد إيصالات حرارية مصغرة بمقاس 80 مم وتصديرها بصيغة ملفات وورد مدمجة.</span>
                    </div>
                  </div>
                </div>
              )}

              {guideTab === 'start_month' && (
                <div className="space-y-2.5 animate-fade-in">
                  <p className="font-bold text-amber-400">📅 كيفية تهيئة وبدء شهر إحصائي جديد للبرج:</p>
                  <ul className="list-decimal list-inside space-y-1.5 text-[11px]">
                    <li>قم باختيار البرج النشط من القائمة العلوية.</li>
                    <li>اختر الشهر والسنة المراد البدء بهما من الشريط العلوي.</li>
                    <li>في حال كان الشهر غير مهيأ، توجه إلى تبويب <strong>الحسابات والمصروفات</strong>.</li>
                    <li>سيظهر لك زر <strong>"ابدأ تشغيل وتهيئة هذا الشهر"</strong>، انقر عليه ليتم تفعيل الشهر الحالي للبرج.</li>
                    <li><strong>ميزة الترحيل التلقائي:</strong> سيقوم النظام تلقائياً بترحيل الرصيد الصافي المتبقي من الشهر الماضي ليكون رصيداً افتتاحياً (مدوراً) للشهر الحالي، مما يوفر عناء الحساب اليدوي!</li>
                  </ul>
                </div>
              )}

              {guideTab === 'receipts' && (
                <div className="space-y-2.5 animate-fade-in">
                  <p className="font-bold text-amber-400">🧾 آلية إصدار الإيصالات ومشاركتها عبر الواتساب:</p>
                  <ul className="list-decimal list-inside space-y-1.5 text-[11px]">
                    <li>بعد تحصيل المبلغ الشهري من الشقة، انقر على أيقونة الإيصال.</li>
                    <li>يمكنك طباعة <strong>إيصال منفرد ملون</strong> بتنسيق PDF مميز يحتوي على شعار مائي وتفاصيل الدفع والديون المتبقية إن وجدت.</li>
                    <li><strong>التحصيل والطباعة الجماعية:</strong> من تبويب "الارسال المتعدد والواتساب"، يمكنك تحميل كشوفات التحصيل الشهرية جماعياً بصيغة Word مدمجة (5 إيصالات مدمجة بالورقة الواحدة لتوفير الورق).</li>
                    <li><strong>الإرسال عبر الواتساب:</strong> بنقرة زر واحدة، يمكنك توليد رابط إرسال مباشر يفتح تطبيق الواتساب ويرسل رسالة نصية مخصصة ومصاغة بشكل رسمي وممتاز لمالك الشقة تفيد باستلام المبلغ المطلوب.</li>
                  </ul>
                </div>
              )}

              {guideTab === 'debts' && (
                <div className="space-y-2.5 animate-fade-in">
                  <p className="font-bold text-amber-400">⚠️ التعامل المتقدم مع الديون والمتأخرات:</p>
                  <p className="text-[11px]">
                    يوفر التطبيق نظاماً ذكياً لإدارة ديون الشقق المتراكمة أو المبالغ الإضافية (مثل مبالغ صيانة الأسانسير الطارئة أو واجهات المبنى):
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[11px]">
                    <li><strong>إضافة دين:</strong> يمكنك إضافة دين جديد على أي شقة، وتخصيص تاريخه، وقيمته، مع تدوين ملاحظة تفسيرية.</li>
                    <li><strong>الديون المتعددة للشقة:</strong> يسمح التطبيق بإضافة أكثر من دين للوحدة الواحدة ومتابعة حالة الدفع المستقلة لكل دين.</li>
                    <li><strong>سداد الديون:</strong> عند قيام الساكن بسداد دين، يتم تسجيله تلقائياً كإيراد إضافي للبرج يسمى "الديون المسددة" ويضاف لخزانة الشهر الحالي.</li>
                  </ul>
                </div>
              )}

              {guideTab === 'backup' && (
                <div className="space-y-2.5 animate-fade-in">
                  <p className="font-bold text-amber-400">💾 النسخ الاحتياطي وحماية البيانات من الضياع:</p>
                  <p className="text-[11px]">
                    لأن كافة البيانات تُخزن محلياً بمتصفحك لضمان السرية والسرعة الفائقة دون الحاجة لإنترنت دائم، يُنصح بشدة باتباع الآتي:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[11px]">
                    <li>من تبويب <strong>الإعدادات والأرشفة</strong>، انقر على زر <strong>تحميل نسخة احتياطية كاملة (JSON)</strong> بشكل أسبوعي أو شهري.</li>
                    <li>قم بحفظ الملف في مكان آمن (Google Drive أو على جهاز كمبيوتر مستقل).</li>
                    <li>في حال قمت بتغيير الهاتف أو المتصفح، يمكنك ببساطة النقر على <strong>استرجاع نسخة احتياطية</strong> واختيار الملف لتعود كافة بيانات الأبراج والدفعات والديون كما كانت فوراً!</li>
                  </ul>
                </div>
              )}

            </div>
          </div>

          {/* Quick tips footer */}
          <div className="pt-3 border-t theme-border flex items-center justify-between text-[11px] theme-muted">
            <span className="flex items-center gap-1"><FileSpreadsheet className="w-3.5 h-3.5 text-green-500" /> يدعم التصدير لـ Word و PDF</span>
            <span>نظام التشغيل v3.2 - حماية معتمدة 🔒</span>
          </div>
        </div>

      </div>

      {/* Suggestion alert for changing towers */}
      <div className="p-4 rounded-xl border border-amber-500/10 bg-amber-500/[0.01] text-xs theme-muted flex items-start gap-2.5 leading-relaxed">
        <span className="p-1 rounded bg-amber-500/10 text-amber-500 font-bold shrink-0">💡 ملحوظة</span>
        <p>
          لقد قمنا بإلغاء الإحصائيات المجمعة لتسهيل التركيز وحماية خصوصية الأرقام المالية لكل برج سكني على حدة. لتصفح بيانات برج آخر، الرجاء الانتقال إليه مباشرة عن طريق قائمة <strong>"المبنى النشط"</strong> المنسدلة في أعلى يمين الشاشة.
        </p>
      </div>

    </div>
  );
}
