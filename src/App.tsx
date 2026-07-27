import React, { useState, useEffect } from 'react';
import { Resident, Expense, MonthlyAptData, MonthlyData, Debt, Building } from './types';
import { f, fn, roundRect, dlBlob, getBuildingTotalApts, getAptDetails } from './utils';
import {
  exportWordReceipts,
  exportWordAccounts,
  exportWordBulkList,
} from './wordExporter';

// Tab Components
import DashboardTab from './components/DashboardTab';
import AccountsTab from './components/AccountsTab';
import DataTab from './components/DataTab';
import ReceiptsTab from './components/ReceiptsTab';
import DebtsTab from './components/DebtsTab';
import BulkSendTab from './components/BulkSendTab';
import SettingsTab from './components/SettingsTab';
import LockScreen from './components/LockScreen';

// Lucide Icons
import {
  Building2,
  DollarSign,
  FileText,
  ClipboardList,
  Users,
  Settings,
  Calendar,
} from 'lucide-react';

const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const BUILDINGS: Building[] = [
  {
    id: 'brg_alquds',
    name: 'برج القدس',
    floors: 18,
    aptsPerFloor: 2,
    aptLetters: ['أ', 'ب'],
    password: '5522',
  },
  {
    id: 'brg_almoataz_10',
    name: 'برج المعتز 10',
    floors: 12,
    aptsPerFloor: 14,
    aptLetters: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'],
    password: '1010',
  },
];

// Generate standard blank apartments list
function createBlankResidents(b: Building): Resident[] {
  const arr: Resident[] = [];
  const count = getBuildingTotalApts(b);
  for (let i = 0; i < count; i++) {
    const d = getAptDetails(b, i);
    arr.push({ floor: d.floor, ltr: d.ltr, name: '', phone: '', defaultAmount: 200 });
  }
  return arr;
}

function createBlankMonthlyApts(b: Building): MonthlyAptData[] {
  const arr: MonthlyAptData[] = [];
  const count = getBuildingTotalApts(b);
  for (let i = 0; i < count; i++) {
    arr.push({ paid: 1, amount: 0, note: '', skip: 0 });
  }
  return arr;
}

export default function App() {
  // Navigation / Theme
  const [activeTab, setActiveTab] = useState<'dashboard' | 'accounts' | 'receipts' | 'debts' | 'data' | 'bulk' | 'settings'>('dashboard');
  const [darkMode, setDarkMode] = useState(true);

  // Load list of buildings from localStorage, or default to BUILDINGS constant
  const [buildings, setBuildings] = useState<Building[]>(() => {
    const raw = localStorage.getItem('bq_buildings_list');
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Building[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((b) => {
            if (b.id === 'brg_alquds' && (!b.password || b.password === '111')) b.password = '5522';
            if (b.id === 'brg_almoataz_10' && (!b.password || b.password === '222')) b.password = '1010';
            return b;
          });
        }
      } catch (e) {
        console.error('Failed to parse buildings list:', e);
      }
    }
    return BUILDINGS;
  });

  // Building selector state
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(() => {
    const defaultBld = localStorage.getItem('bq_selected_bld') || 'brg_alquds';
    const list = localStorage.getItem('bq_buildings_list');
    if (list) {
      try {
        const parsed = JSON.parse(list) as Building[];
        const activeOpen = parsed.filter(b => !b.closed);
        if (activeOpen.length > 0 && !activeOpen.some(b => b.id === defaultBld)) {
          return activeOpen[0].id;
        }
      } catch {}
    }
    return defaultBld;
  });

  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId) || buildings[0];

  // Keep track of unlocked building IDs
  const [unlockedBuildingIds, setUnlockedBuildingIds] = useState<string[]>(() => {
    try {
      const raw = sessionStorage.getItem('bq_unlocked_blds');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleUnlockBuilding = (pin: string): boolean => {
    if (!selectedBuilding) return false;
    if (selectedBuilding.password === pin) {
      const updated = [...unlockedBuildingIds, selectedBuildingId];
      setUnlockedBuildingIds(updated);
      sessionStorage.setItem('bq_unlocked_blds', JSON.stringify(updated));
      return true;
    }
    return false;
  };

  const isBuildingLocked = (bldId: string) => {
    const bld = buildings.find(b => b.id === bldId);
    if (!bld || !bld.password) return false;
    return !unlockedBuildingIds.includes(bldId);
  };

  const handleToggleBuildingStatus = (bldId: string) => {
    const updated = buildings.map((b) => {
      if (b.id === bldId) {
        return { ...b, closed: !b.closed };
      }
      return b;
    });

    const openCount = updated.filter((b) => !b.closed).length;
    if (openCount === 0) {
      alert('يجب الإبقاء على مبنى واحد نشط على الأقل ولا يمكن غلق كافة الأبراج السكنية!');
      return;
    }

    setBuildings(updated);
    localStorage.setItem('bq_buildings_list', JSON.stringify(updated));

    const targetBld = updated.find((b) => b.id === selectedBuildingId);
    if (targetBld && targetBld.closed) {
      const firstOpen = updated.find((b) => !b.closed);
      if (firstOpen) {
        setSelectedBuildingId(firstOpen.id);
        localStorage.setItem('bq_selected_bld', firstOpen.id);
      }
    }
  };

  const handleCreateBuilding = (name: string, floors: number, aptsPerFloor: number, password?: string) => {
    const sanitizedName = name.replace(/\s+/g, '_').toLowerCase();
    const cleanId = `brg_${sanitizedName}_${Date.now()}`;

    const generateAptLetters = (count: number): string[] => {
      const letters = ['أ', 'ب', 'ج', 'د'];
      if (count <= 4) {
        return letters.slice(0, count);
      }
      return Array.from({ length: count }, (_, i) => String(i + 1));
    };

    const newBld: Building = {
      id: cleanId,
      name,
      floors,
      aptsPerFloor,
      aptLetters: generateAptLetters(aptsPerFloor),
      closed: false,
      password,
    };

    const updated = [...buildings, newBld];
    setBuildings(updated);
    localStorage.setItem('bq_buildings_list', JSON.stringify(updated));

    if (password) {
      const unlocked = [...unlockedBuildingIds, cleanId];
      setUnlockedBuildingIds(unlocked);
      sessionStorage.setItem('bq_unlocked_blds', JSON.stringify(unlocked));
    }

    setSelectedBuildingId(cleanId);
    localStorage.setItem('bq_selected_bld', cleanId);
    setActiveTab('dashboard');
  };

  const handleDeleteBuilding = (bldId: string) => {
    if (buildings.length <= 1) {
      alert('يجب الإبقاء على برج واحد على الأقل في النظام ولا يمكن حذفه!');
      return;
    }
    const updated = buildings.filter((b) => b.id !== bldId);
    setBuildings(updated);
    localStorage.setItem('bq_buildings_list', JSON.stringify(updated));

    // If deleting the currently selected building, switch to another one
    if (selectedBuildingId === bldId) {
      const remainingOpen = updated.find(b => !b.closed) || updated[0];
      setSelectedBuildingId(remainingOpen.id);
      localStorage.setItem('bq_selected_bld', remainingOpen.id);
    }
  };

  const handleUpdateBuildingPassword = (bldId: string, newPass: string) => {
    const updated = buildings.map((b) => {
      if (b.id === bldId) {
        return { ...b, password: newPass };
      }
      return b;
    });
    setBuildings(updated);
    localStorage.setItem('bq_buildings_list', JSON.stringify(updated));
  };

  // Month selectors
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [monthKeysList, setMonthKeysList] = useState<string[]>([]);

  // Core Data States
  const [residents, setResidents] = useState<Resident[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlyData | null>(null);
  const [debts, setDebts] = useState<Debt[]>([]);

  // Global Receipts settings
  const [globalNote, setGlobalNote] = useState('يُرجى السداد قبل العاشر من الشهر');
  const [defaultReceiptAmount, setDefaultReceiptAmount] = useState<number>(200);

  // Informative labels
  const [prevMonthSourceLabel, setPrevMonthSourceLabel] = useState('');

  // active key e.g. "2026-06"
  const currentKey = selectedMonth
    ? `${selectedYear}-${String(MONTHS.indexOf(selectedMonth) + 1).padStart(2, '0')}`
    : '';

  // Get keys mapped dynamically for the current selected building
  const getKeys = (bldId: string) => {
    const suffix = bldId === 'brg_alquds' ? '' : `_${bldId}`;
    return {
      masterApts: `bq${suffix}_master_apts`,
      debts: `bq${suffix}_debts`,
      monthData: (key: string) => `bq${suffix}_m_${key}`,
      months: `bq${suffix}_months`,
      recNote: `bq${suffix}_rec_note`,
      recDef: `bq${suffix}_rec_def`,
    };
  };

  const keys = getKeys(selectedBuilding.id);

  // 1. Initial Load & Migrations
  useEffect(() => {
    // A. Theme
    const storedTheme = localStorage.getItem('bq_theme');
    if (storedTheme === 'light') {
      setDarkMode(false);
      document.body.classList.add('light-mode');
    } else {
      setDarkMode(true);
      document.body.classList.remove('light-mode');
    }

    // E. Initialize current month selection
    const now = new Date();
    const currM = MONTHS[now.getMonth()];
    const currY = now.getFullYear();
    setSelectedMonth(currM);
    setSelectedYear(currY);
  }, []);

  // Reload master building data and settings when selectedBuildingId changes
  useEffect(() => {
    const currentKeys = getKeys(selectedBuilding.id);

    // B. Global receipts settings
    const storedNote = localStorage.getItem(currentKeys.recNote);
    if (storedNote) {
      setGlobalNote(storedNote);
    } else {
      setGlobalNote('يُرجى السداد قبل العاشر من الشهر');
    }

    const storedDefAmt = localStorage.getItem(currentKeys.recDef);
    if (storedDefAmt) {
      setDefaultReceiptAmount(parseFloat(storedDefAmt) || 200);
    } else {
      setDefaultReceiptAmount(200);
    }

    // C. Debts list
    const storedDebts = localStorage.getItem(currentKeys.debts);
    if (storedDebts) {
      setDebts(JSON.parse(storedDebts));
    } else {
      setDebts([]);
    }

    // D. Residents Directory (Single Source of Truth!)
    const masterRaw = localStorage.getItem(currentKeys.masterApts);
    const expectedLength = getBuildingTotalApts(selectedBuilding);

    if (masterRaw) {
      try {
        const parsed = JSON.parse(masterRaw);
        if (Array.isArray(parsed) && parsed.length === expectedLength) {
          setResidents(parsed);
        } else if (selectedBuilding.id === 'brg_alquds' && Array.isArray(parsed) && parsed.length === 36) {
          // Legacy migration
          const mapped: Resident[] = parsed.map((item: any, idx: number) => {
            const floor = Math.floor(idx / 2) + 1;
            const ltr = idx % 2 === 0 ? 'أ' : 'ب';
            return {
              floor,
              ltr,
              name: item.name || '',
              phone: item.phone || '',
              defaultAmount: item.amount || 200,
            };
          });
          setResidents(mapped);
          localStorage.setItem(currentKeys.masterApts, JSON.stringify(mapped));
        } else {
          setResidents(createBlankResidents(selectedBuilding));
        }
      } catch {
        setResidents(createBlankResidents(selectedBuilding));
      }
    } else {
      // Data Migration for برج القدس only
      let migrated = false;
      if (selectedBuilding.id === 'brg_alquds') {
        const allKeys = Object.keys(localStorage);
        const mKeys = allKeys.filter((k) => k.startsWith('bq_m_')).sort();

        if (mKeys.length > 0) {
          const latestKey = mKeys[mKeys.length - 1];
          const rawLatest = localStorage.getItem(latestKey);
          if (rawLatest) {
            try {
              const data = JSON.parse(rawLatest);
              if (data.apts && Array.isArray(data.apts) && data.apts.length === 36) {
                const mapped: Resident[] = data.apts.map((item: any, idx: number) => {
                  const floor = Math.floor(idx / 2) + 1;
                  const ltr = idx % 2 === 0 ? 'أ' : 'ب';
                  return {
                    floor,
                    ltr,
                    name: item.name || '',
                    phone: item.phone || '',
                    defaultAmount: item.amount || 200,
                  };
                });
                setResidents(mapped);
                localStorage.setItem(currentKeys.masterApts, JSON.stringify(mapped));
                migrated = true;
              }
            } catch (e) {
              console.error('Migration failed', e);
            }
          }
        }
      }

      if (!migrated) {
        setResidents(createBlankResidents(selectedBuilding));
      }
    }

    // F. Load month archive indices
    const storedMonths = localStorage.getItem(currentKeys.months);
    if (storedMonths) {
      setMonthKeysList(JSON.parse(storedMonths));
    } else {
      setMonthKeysList([]);
    }
  }, [selectedBuildingId]);

  // 2. Load month specific details whenever currentKey or selectedBuildingId changes
  useEffect(() => {
    if (!currentKey) return;

    const currentKeys = getKeys(selectedBuilding.id);
    const expectedLength = getBuildingTotalApts(selectedBuilding);

    // Load from local storage
    const raw = localStorage.getItem(currentKeys.monthData(currentKey));
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        // Ensure apartments overrides exist and have correct sizes
        let apts = parsed.apts;
        if (!apts || !Array.isArray(apts) || apts.length !== expectedLength) {
          apts = createBlankMonthlyApts(selectedBuilding);
        }
        setMonthlyData({
          col: parsed.col || 0,
          prev: parsed.prev || 0,
          exps: parsed.exps || [],
          apts: apts,
          debtPaid: parsed.debtPaid || 0,
        });
        setPrevMonthSourceLabel('');
      } catch {
        initializeNewMonth(currentKey);
      }
    } else {
      initializeNewMonth(currentKey);
    }
  }, [currentKey, selectedBuildingId]);

  // Save changes to localStorage
  const saveCurrentMonthData = (data: MonthlyData) => {
    if (!currentKey) return;
    const currentKeys = getKeys(selectedBuilding.id);
    localStorage.setItem(currentKeys.monthData(currentKey), JSON.stringify(data));

    // Update archive list index
    if (!monthKeysList.includes(currentKey)) {
      const newList = [...monthKeysList, currentKey].sort();
      setMonthKeysList(newList);
      localStorage.setItem(currentKeys.months, JSON.stringify(newList));
    }
  };

  // 3. Initialize a brand new month & carry forward balance
  const initializeNewMonth = (targetKey: string) => {
    const currentKeys = getKeys(selectedBuilding.id);

    // A. Calculate previous carried forward balance
    const [tYear, tMon] = targetKey.split('-').map(Number);
    let prevMon = tMon - 1;
    let prevYr = tYear;
    if (prevMon === 0) {
      prevMon = 12;
      prevYr = tYear - 1;
    }
    const prevKey = `${prevYr}-${String(prevMon).padStart(2, '0')}`;
    const prevRaw = localStorage.getItem(currentKeys.monthData(prevKey));

    let carriedBalance = 0;
    let sourceLabel = '';

    if (prevRaw) {
      try {
        const pData = JSON.parse(prevRaw);
        const prevRevenue = (pData.col || 0) + (pData.debtPaid || 0);
        const prevBalanceVal = pData.prev || 0;
        const prevExpenses = (pData.exps || []).reduce((sum: number, e: any) => sum + e.amount, 0);

        carriedBalance = prevRevenue + prevBalanceVal - prevExpenses;
        carriedBalance = Math.max(0, carriedBalance);

        sourceLabel = `مُرحّل من شهر ${MONTHS[prevMon - 1]} ${prevYr}: ${fn(carriedBalance)} ج.م`;
      } catch (e) {
        console.error('Failed to parse previous month data', e);
      }
    }

    setPrevMonthSourceLabel(sourceLabel);

    const newMonthObj: MonthlyData = {
      col: 0,
      prev: carriedBalance,
      exps: [],
      apts: createBlankMonthlyApts(selectedBuilding),
      debtPaid: 0,
    };

    setMonthlyData(newMonthObj);
    localStorage.setItem(currentKeys.monthData(targetKey), JSON.stringify(newMonthObj));

    // Save index
    if (!monthKeysList.includes(targetKey)) {
      const newList = [...monthKeysList, targetKey].sort();
      setMonthKeysList(newList);
      localStorage.setItem(currentKeys.months, JSON.stringify(newList));
    }
  };

  // Toggle Dark/Light visual Mode
  const handleToggleDarkMode = (isDark: boolean) => {
    setDarkMode(isDark);
    if (isDark) {
      document.body.classList.remove('light-mode');
      localStorage.setItem('bq_theme', 'dark');
    } else {
      document.body.classList.add('light-mode');
      localStorage.setItem('bq_theme', 'light');
    }
  };

  // 4. State updates handlers
  const handleUpdateResident = (idx: number, updated: Partial<Resident>) => {
    const updatedResidents = [...residents];
    updatedResidents[idx] = { ...updatedResidents[idx], ...updated };
    setResidents(updatedResidents);
    localStorage.setItem(keys.masterApts, JSON.stringify(updatedResidents));

    // If defaultAmount is updated, let's also update the monthly receipt amount to match!
    if (updated.defaultAmount !== undefined && monthlyData) {
      const updatedApts = [...monthlyData.apts];
      updatedApts[idx] = { ...updatedApts[idx], amount: updated.defaultAmount };
      const updatedMonth = { ...monthlyData, apts: updatedApts };
      setMonthlyData(updatedMonth);
      saveCurrentMonthData(updatedMonth);
    }

    // Synchronize debts notes if resident name/phone is changed
    syncDebtNoteToApt(idx, updatedResidents);
  };

  const handleResetResidents = () => {
    const fresh = createBlankResidents(selectedBuilding);
    setResidents(fresh);
    localStorage.setItem(keys.masterApts, JSON.stringify(fresh));
    // Clear all legacy debt notes as well
    for (let i = 0; i < residents.length; i++) {
      syncDebtNoteToApt(i, fresh);
    }
  };

  const handleUpdateMonthlyApt = (idx: number, data: Partial<MonthlyAptData>) => {
    if (!monthlyData) return;
    const updatedApts = [...monthlyData.apts];
    updatedApts[idx] = { ...updatedApts[idx], ...data };

    const updatedMonth = { ...monthlyData, apts: updatedApts };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  const handleApplyDefaultAmountToAll = (amt: number) => {
    if (!monthlyData) return;
    
    // 1. Update all receipts in the current month to this amount
    const updatedApts = monthlyData.apts.map((apt) => {
      return { ...apt, amount: amt };
    });

    const updatedMonth = { ...monthlyData, apts: updatedApts };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);

    // 2. Update all residents' defaultAmount to this amount, and persist it!
    const updatedResidents = residents.map((r) => {
      return { ...r, defaultAmount: amt };
    });
    setResidents(updatedResidents);
    localStorage.setItem(keys.masterApts, JSON.stringify(updatedResidents));
  };

  const handleAddExpense = (name: string, amount: number) => {
    if (!monthlyData) return;
    const newExp: Expense = {
      id: Date.now(),
      name,
      amount,
      date: new Date().toLocaleDateString('ar-EG'),
    };
    const updatedMonth = {
      ...monthlyData,
      exps: [...monthlyData.exps, newExp],
    };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  const handleDeleteExpense = (id: number) => {
    if (!monthlyData) return;
    const updatedMonth = {
      ...monthlyData,
      exps: monthlyData.exps.filter((e) => e.id !== id),
    };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  const handleUpdatePrevBalance = (val: number) => {
    if (!monthlyData) return;
    const updatedMonth = { ...monthlyData, prev: val };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  const handleUpdateColAmount = (val: number) => {
    if (!monthlyData) return;
    const updatedMonth = { ...monthlyData, col: val };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  const handleAddColAmount = (val: number) => {
    if (!monthlyData) return;
    const updatedMonth = { ...monthlyData, col: monthlyData.col + val };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  const handleUpdateDebtPaid = (val: number) => {
    if (!monthlyData) return;
    const updatedMonth = { ...monthlyData, debtPaid: val };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  // 5. DEBTS SYSTEM ACTIONS
  const handleAddDebt = (floor: number, ltr: string, name: string, amount: number, note: string) => {
    const ltrIdx = selectedBuilding.aptLetters.indexOf(ltr);
    const aptIdx = (floor - 1) * selectedBuilding.aptsPerFloor + (ltrIdx !== -1 ? ltrIdx : 0);
    const newDebt: Debt = {
      id: Date.now(),
      aptIdx,
      floor,
      ltr,
      name,
      amount,
      note,
      paid: false,
      date: new Date().toLocaleDateString('ar-EG'),
    };

    const updatedDebts = [...debts, newDebt];
    setDebts(updatedDebts);
    localStorage.setItem(keys.debts, JSON.stringify(updatedDebts));

    // Update note badge in local state residents list
    syncDebtNoteToApt(aptIdx, residents, updatedDebts);
  };

  const handlePayDebt = (id: number) => {
    const debt = debts.find((d) => d.id === id);
    if (!debt) return;

    // Remove from active debts list
    const updatedDebts = debts.filter((d) => d.id !== id);
    setDebts(updatedDebts);
    localStorage.setItem(keys.debts, JSON.stringify(updatedDebts));

    // Load paid list of this specific month
    const suffix = selectedBuilding.id === 'brg_alquds' ? '' : `_${selectedBuilding.id}`;
    const paidListKey = `bq${suffix}_paid_debts_${currentKey}`;
    const rawPaid = localStorage.getItem(paidListKey);
    const paidList = rawPaid ? JSON.parse(rawPaid) : [];

    // Add to paid list
    paidList.push({
      id: debt.id,
      name: debt.name,
      aptFloor: debt.floor,
      aptLtr: debt.ltr,
      amount: debt.amount,
      date: new Date().toLocaleDateString('ar-EG'),
    });
    localStorage.setItem(paidListKey, JSON.stringify(paidList));

    // Update monthly debtPaid sum in state
    if (monthlyData) {
      const totalPaidThisMonth = paidList.reduce((sum: number, item: any) => sum + item.amount, 0);
      const updatedMonth = { ...monthlyData, debtPaid: totalPaidThisMonth };
      setMonthlyData(updatedMonth);
      saveCurrentMonthData(updatedMonth);
    }

    // Refresh notes
    syncDebtNoteToApt(debt.aptIdx, residents, updatedDebts);
  };

  const handleDeleteDebt = (id: number) => {
    const debt = debts.find((d) => d.id === id);
    if (!debt) return;

    const updatedDebts = debts.filter((d) => d.id !== id);
    setDebts(updatedDebts);
    localStorage.setItem(keys.debts, JSON.stringify(updatedDebts));

    syncDebtNoteToApt(debt.aptIdx, residents, updatedDebts);
  };

  const handleAddExtraDebt = (id: number, amt: number, note: string) => {
    const updatedDebts = debts.map((d) => {
      if (d.id === id) {
        const extras = d.extras || [];
        const newExtras = [
          ...extras,
          { amt, note, date: new Date().toLocaleDateString('ar-EG') },
        ];
        return {
          ...d,
          amount: d.amount + amt,
          extras: newExtras,
        };
      }
      return d;
    });

    setDebts(updatedDebts);
    localStorage.setItem(keys.debts, JSON.stringify(updatedDebts));

    const target = updatedDebts.find((d) => d.id === id);
    if (target) {
      syncDebtNoteToApt(target.aptIdx, residents, updatedDebts);
    }
  };

  const handleEditDebt = (id: number, floor: number, ltr: string, name: string, amount: number, note: string) => {
    const ltrIdx = selectedBuilding.aptLetters.indexOf(ltr);
    const aptIdx = (floor - 1) * selectedBuilding.aptsPerFloor + (ltrIdx !== -1 ? ltrIdx : 0);
    const updatedDebts = debts.map((d) => {
      if (d.id === id) {
        return {
          ...d,
          floor,
          ltr,
          aptIdx,
          name,
          amount,
          note,
        };
      }
      return d;
    });

    setDebts(updatedDebts);
    localStorage.setItem(keys.debts, JSON.stringify(updatedDebts));

    // Sync old and new apartment indices notes
    const oldDebt = debts.find((d) => d.id === id);
    if (oldDebt) {
      syncDebtNoteToApt(oldDebt.aptIdx, residents, updatedDebts);
    }
    syncDebtNoteToApt(aptIdx, residents, updatedDebts);
  };

  const syncDebtNoteToApt = (aptIdx: number, masterResidentsList: Resident[], activeDebts: Debt[] = debts) => {
    const aptDebts = activeDebts.filter((d) => d.aptIdx === aptIdx && !d.paid);
    if (!monthlyData) return;

    const updatedApts = [...monthlyData.apts];
    if (aptDebts.length > 0) {
      const debtNote = aptDebts
        .map((d) => `مديونية: ${fn(d.amount)} ج.م${d.note ? ` (${d.note})` : ''}`)
        .join(' | ');
      updatedApts[aptIdx] = { ...updatedApts[aptIdx], note: debtNote };
    } else {
      // Clear notes starting with "مديونية:"
      if (updatedApts[aptIdx].note.startsWith('مديونية:')) {
        updatedApts[aptIdx] = { ...updatedApts[aptIdx], note: '' };
      }
    }

    const updatedMonth = { ...monthlyData, apts: updatedApts };
    setMonthlyData(updatedMonth);
    saveCurrentMonthData(updatedMonth);
  };

  // 6. BACKUP & RESTORE UTILITIES
  const handleBackup = () => {
    const backup: any = {
      version: 3,
      date: new Date().toISOString(),
      data: {},
    };
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('bq_')) {
        backup.data[k] = localStorage.getItem(k);
      }
    }
    const json = JSON.stringify(backup, null, 2);
    const d = new Date();
    const fname = `burj-alquds-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    dlBlob(blob, fname);
  };

  const handleRestore = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const backup = JSON.parse(text);
        const data = backup.data || backup;
        if (!data || typeof data !== 'object') {
          throw new Error('تنسيق ملف الاستعادة غير صحيح أو تالف!');
        }

        // Clear existing bq_ keys
        const oldKeys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('bq_')) oldKeys.push(k);
        }
        oldKeys.forEach((k) => localStorage.removeItem(k));

        // Restore keys
        let count = 0;
        Object.entries(data).forEach(([key, val]) => {
          if (key.startsWith('bq_') && val) {
            localStorage.setItem(key, val as string);
            count++;
          }
        });

        alert(`تمت استعادة عدد (${count}) سجل بنجاح! سيقوم التطبيق بإعادة تشغيل الصفحة لتحديث الواجهة.`);
        window.location.reload();
      } catch (err: any) {
        alert(`فشل استيراد النسخة الاحتياطية: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const handleClearAll = () => {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('bq_')) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    alert('تم حذف كافة سجلات البرنامج بالكامل!');
    window.location.reload();
  };

  // PDF Bulk list export HTML print window
  const exportPDFBulk = (skipClosedVal: boolean) => {
    if (!monthlyData) return;
    const today = new Date().toLocaleDateString('ar-EG');
    let rows = '';
    let num = 0;
    let total = 0;
    let totalOpen = 0;

    for (let i = 0; i < residents.length; i++) {
      const apt = monthlyData.apts[i];
      const res = residents[i];
      if (!apt || !res) continue;
      const isClosed = apt.skip === 1;
      if (skipClosedVal && isClosed) continue;

      const fl = Math.floor(i / selectedBuilding.aptsPerFloor) + 1;
      const ltr = selectedBuilding.aptLetters[i % selectedBuilding.aptsPerFloor];
      num++;

      const finalAmt = apt.amount > 0 ? apt.amount : res.defaultAmount;
      total += finalAmt;
      if (!isClosed) totalOpen += finalAmt;

      const paidClr = apt.paid === 1 ? '#1e6e3e' : '#8b1a1a';
      const paidTxt = apt.paid === 1 ? '✓ مسدد' : '✗ معلق';
      const rowStyle = isClosed ? 'background:#fff5f5;' : '';

      rows += `<tr style="${rowStyle}">
        <td style="text-align:center;color:#888;">${num}</td>
        <td style="font-weight:700;">${res.name || '—'}</td>
        <td style="text-align:center;">د${fl} / ش${fl}${ltr}</td>
        <td style="direction:ltr;font-size:.85em;color:#555;">${res.phone || '—'}</td>
        <td style="text-align:center;font-weight:700;color:#7d6608;">${finalAmt ? fn(finalAmt) + ' ج.م' : '—'}</td>
        <td style="text-align:center;font-weight:700;color:${paidClr};">${paidTxt}</td>
        <td style="font-size:.8em;text-align:center;color:${isClosed ? '#c0392b' : '#1e6e3e'};font-weight:700;">
          ${isClosed ? '✗ مغلقة' : '✓ مفتوحة'}
        </td>
        <td style="font-size:.78em;color:#555;">${apt.note || ''}</td>
      </tr>`;
    }

    let totHtml = `إجمالي المطالب به: ${fn(total)} ج.م`;
    if (!skipClosedVal && totalOpen !== total) {
      totHtml = `مفتوحة: <span style="color:#1e6e3e;font-weight:900;">${fn(totalOpen)}</span> ج.م &nbsp;|&nbsp; الإجمالي الكلي: ${fn(total)} ج.م`;
    }

    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
<meta name="color-scheme" content="light">
<title>كشف السكان — ${selectedMonth} ${selectedYear}</title>
<style>
@page{size:A4;margin:10mm;}
html,body{background:#fff !important;font-family:Arial,sans-serif;color:#1a1a1a;print-color-adjust:exact;-webkit-print-color-adjust:exact;}
.hd{background:#2c2c2c;color:#d4a843;padding:10px 16px;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;}
.ht{font-size:16pt;font-weight:900;}.hs{font-size:9pt;color:#aaa;}
.gb{height:3px;background:linear-gradient(90deg,#d4a843,#f0d080,#d4a843);margin-bottom:8px;}
table{width:100%;border-collapse:collapse;font-size:9pt;}
th{background:#1a52bc;color:#fff;padding:7px 8px;text-align:right;font-weight:700;}
td{padding:6px 8px;border-bottom:1px solid #e8ecf4;vertical-align:middle;}
tr:nth-child(even) td{background:#f5f8ff;}
.tot{background:#fef9e7;border:2px solid #d4a843;border-radius:6px;padding:8px 14px;text-align:center;font-size:12pt;font-weight:700;color:#7d6608;margin-top:10px;}
.ft{text-align:center;font-size:7.5pt;color:#aaa;margin-top:8px;border-top:1px solid #eee;padding-top:6px;}
</style></head><body>
<div class="hd"><div><div class="ht">🏢 ${selectedBuilding.name}</div><div class="hs">كشف السكان وإيرادات — ${selectedMonth} ${selectedYear}</div></div>
<div style="font-size:9pt;color:#aaa;">التاريخ: ${today}</div></div>
<div class="gb"></div>
<table>
  <thead>
    <tr>
      <th style="width:32px;">م</th><th>الاسم</th><th>الشقة</th>
      <th>الموبايل</th><th>المبلغ المطلوب</th><th>حالة السداد</th><th>الشقة</th><th>ملاحظات</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>
<div class="tot">${totHtml} &nbsp;&nbsp; | &nbsp;&nbsp; شقق مسجلة: ${num}</div>
<div class="ft">${selectedBuilding.name} — تطبيق إدارة الحسابات | إعداد م. هاني بيومي</div>
<script>window.onload=function(){setTimeout(function(){window.print();},500);};<\/script>
</body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    dlBlob(blob, `bulk-report-${selectedMonth}-${selectedYear}.html`);
  };

  // PDF accounts report HTML print window
  const exportPDFAccounts = () => {
    if (!monthlyData) return;
    const today = new Date().toLocaleDateString('ar-EG');
    const tot = monthlyData.exps.reduce((sum, e) => sum + e.amount, 0);
    const colNet = monthlyData.col;
    const colTot = colNet + monthlyData.debtPaid;
    const avail = colTot + monthlyData.prev;
    const rem = avail - tot;

    const expRows = monthlyData.exps.length
      ? monthlyData.exps
          .map(
            (e, i) => `<tr>
        <td style="text-align:center;color:#888;">${i + 1}</td>
        <td>${e.name}</td>
        <td style="text-align:left;font-weight:700;color:#922b21;direction:ltr;">${fn(e.amount)} ج.م</td>
      </tr>`
          )
          .join('')
      : '<tr><td colspan="3" style="text-align:center;color:#aaa;">لا توجد مصروفات مسجلة</td></tr>';

    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
<meta name="color-scheme" content="light">
<title>تقرير حسابات ${selectedBuilding.name} — ${selectedMonth} ${selectedYear}</title>
<style>
@page{size:A4;margin:10mm;}
html,body{background:#fff !important;font-family:Arial,sans-serif;color:#1a1a1a;print-color-adjust:exact;-webkit-print-color-adjust:exact;}
.hd{background:#2c2c2c;color:#d4a843;padding:12px 16px;border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;}
.ht{font-size:17pt;font-weight:900;}.hs{font-size:9pt;color:#aaa;}
.gb{height:3px;background:linear-gradient(90deg,#d4a843,#f0d080,#d4a843);margin-bottom:12px;}
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;}
.scard{border-radius:8px;padding:10px 12px;text-align:center;}
.scard .lbl{font-size:8pt;margin-bottom:4px;}
.scard .val{font-size:14pt;font-weight:900;}
h3{font-size:12pt;font-weight:700;color:#2c2c2c;border-right:4px solid #d4a843;padding-right:8px;margin:10px 0 6px;}
table{width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:12px;}
th{background:#2c2c2c;color:#d4a843;padding:7px 10px;text-align:right;font-weight:700;}
td{padding:6px 10px;border-bottom:1px solid #eee;vertical-align:middle;}
tr:nth-child(even) td{background:#fafafa;}
.rem-box{background:#2c2c2c;color:#d4a843;border-radius:8px;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;margin-top:8px;}
.rem-lbl{font-size:10pt;}.rem-val{font-size:18pt;font-weight:900;}
.ft{text-align:center;font-size:7.5pt;color:#aaa;margin-top:10px;border-top:1px solid #eee;padding-top:6px;}
</style></head><body>
<div class="hd"><div><div class="ht">🏢 ${selectedBuilding.name}</div><div class="hs">تقرير الحسابات المالي — ${selectedMonth} ${selectedYear}</div></div>
<div style="font-size:9pt;color:#aaa;">التاريخ: ${today}</div></div>
<div class="gb"></div>

<div class="summary">
  <div class="scard" style="background:#f0f0f0;"><div class="lbl" style="color:#555;">الرصيد السابق</div><div class="val" style="color:#2c2c2c;">${fn(monthlyData.prev)}</div></div>
  <div class="scard" style="background:#d5f5e3;"><div class="lbl" style="color:#1e6e3e;">المحصل المالي</div><div class="val" style="color:#1e6e3e;">${fn(colTot)}</div></div>
  <div class="scard" style="background:#fadbd8;"><div class="lbl" style="color:#922b21;">إجمالي الصرف</div><div class="val" style="color:#922b21;">${fn(tot)}</div></div>
  <div class="scard" style="background:#fef9e7;"><div class="lbl" style="color:#7d6608;">الإجمالي المتاح</div><div class="val" style="color:#7d6608;">${fn(avail)}</div></div>
</div>

${
  monthlyData.debtPaid > 0
    ? `<h3>تفاصيل المبالغ المحصلة</h3>
<table>
  <thead><tr><th>البيان والنوع</th><th>المبلغ المحصل</th></tr></thead>
  <tbody>
    <tr><td>الوارد المالي من تحصيل الإيجار الشهري للشقق</td><td style="font-weight:700;color:#1e6e3e;">${fn(colNet)} ج.م</td></tr>
    <tr><td>الديون والمديونيات المعلقة التي سددت</td><td style="font-weight:700;color:#1a52bc;">${fn(monthlyData.debtPaid)} ج.م</td></tr>
    <tr style="background:#d5f5e3;"><td style="font-weight:700;">إجمالي الوارد المحصل الفعلي</td><td style="font-weight:900;color:#1e6e3e;">${fn(colTot)} ج.م</td></tr>
  </tbody>
</table>`
    : ''
}

<h3>تفاصيل المصروفات المنصرفة</h3>
<table>
  <thead>
    <tr><th>م</th><th>البيان والمصرف</th><th>المبلغ المنصرف</th></tr>
  </thead>
  <tbody>${expRows}</tbody>
</table>

<div class="rem-box">
  <span class="rem-lbl">الرصيد الصافي المتبقي للشهر القادم</span>
  <span class="rem-val">${fn(rem)} ج.م</span>
</div>

<div class="ft">${selectedBuilding.name} — تطبيق إدارة الحسابات والواردات | إعداد م. هاني بيومي</div>
<script>window.onload=function(){setTimeout(function(){window.print();},500);};<\/script>
</body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    dlBlob(blob, `accounts-report-${selectedMonth}-${selectedYear}.html`);
  };

  // PDF receipts printing HTML print window
  const exportPDFReceipts = () => {
    if (!monthlyData) return;
    const today = new Date().toLocaleDateString('ar-EG');
    const printList = [];
    for (let i = 0; i < residents.length; i++) {
      if (monthlyData.apts[i] && monthlyData.apts[i].skip === 0) {
        printList.push(i);
      }
    }

    if (printList.length === 0) {
      alert('لا توجد إيصالات مفتوحة للطباعة حالياً!');
      return;
    }

    function makeReceiptHTML(aptIdx: number) {
      const fl = Math.floor(aptIdx / selectedBuilding.aptsPerFloor) + 1;
      const ltr = selectedBuilding.aptLetters[aptIdx % selectedBuilding.aptsPerFloor];
      const apt = monthlyData!.apts[aptIdx];
      const res = residents[aptIdx];

      const aptDebt = debts.find((d) => d.aptIdx === aptIdx && !d.paid);
      const debtNote = aptDebt ? `💳 مديونية: ${fn(aptDebt.amount)} ج.م${aptDebt.note ? ` (${aptDebt.note})` : ''}` : '';
      const finalNote = apt.note || debtNote || globalNote;
      const finalAmt = apt.amount > 0 ? apt.amount : res.defaultAmount;

      const paidTxt = apt.paid === 1 ? 'مسدد ✓' : 'لم يُسدد بعد ✗';
      const paidClr = apt.paid === 1 ? '#1e6e3e' : '#8b1a1a';
      const paidBg = apt.paid === 1 ? '#e9f7ef' : '#fdecea';
      const paidBorder = apt.paid === 1 ? '#a9dfbf' : '#f1948a';

      return `<div class="receipt">
        <div class="wm-stamp"><div class="wm-inner"><span class="wm-txt">${selectedBuilding.name}</span></div></div>
        <div class="rh">
          <div class="rh-right">
            <div class="rh-title">🏢 ${selectedBuilding.name}</div>
            <div class="rh-sub">إيصال تحصيل شهري — ${selectedMonth} ${selectedYear}</div>
          </div>
          <div class="rh-badge">${fl}${ltr}</div>
        </div>
        <div class="gold-bar"></div>
        <div class="rb">
          <div class="info-grid">
            <div class="ic odd"><div class="ic-lbl">الشقة</div><div class="ic-val">شقة ${fl}${ltr} — الدور ${fl}</div></div>
            <div class="ic even"><div class="ic-lbl">الساكن</div><div class="ic-val">${res.name || '—'}</div></div>
            <div class="ic odd"><div class="ic-lbl">الشهر</div><div class="ic-val">${selectedMonth} ${selectedYear}</div></div>
            <div class="ic even"><div class="ic-lbl">التاريخ</div><div class="ic-val">${today}</div></div>
          </div>
          <div class="bottom-row">
            <div class="amt-box"><div class="amt-lbl">المبلغ المطلوب</div><div class="amt-val">${fn(finalAmt)} ج.م</div></div>
            <div class="status-box" style="background:${paidBg} !important;border-color:${paidBorder};">
              <div class="status-txt" style="color:${paidClr} !important;">${paidTxt}</div>
            </div>
          </div>
          ${finalNote ? `<div class="note-box"><b>📝 ملاحظة:</b> ${finalNote}</div>` : ''}
        </div>
        <div class="rf">${selectedBuilding.name} — تطبيق إدارة الحسابات</div>
      </div>`;
    }

    // Group into pages of 5 receipts per A4 sheet
    const pages: number[][] = [];
    for (let p = 0; p < printList.length; p += 5) {
      pages.push(printList.slice(p, p + 5));
    }

    const pagesHTML = pages
      .map((pg) => {
        const inner = pg.map(makeReceiptHTML).join('<div class="spacer"></div>');
        return `<div class="page">${inner}</div>`;
      })
      .join('');

    const html = `<!DOCTYPE html><html lang="ar" dir="rtl" style="background:#fff;color-scheme:light;"><head><meta charset="UTF-8">
<meta name="color-scheme" content="light">
<title>إيصالات ${selectedMonth} ${selectedYear}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap');
@page{size:A4 portrait;margin:8mm;}
*{margin:0;padding:0;box-sizing:border-box;color-scheme:light;}
html,body{background:#ffffff !important;color:#1a1a1a !important;font-family:Cairo,Arial,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact;}
.page{width:100%;height:277mm;display:flex;flex-direction:column;page-break-after:always;page-break-inside:avoid;background:#ffffff !important;}
.page:last-child{page-break-after:avoid;}
.receipt{flex:0 0 53mm;border:1.5px solid #2c2c2c;border-radius:5px;overflow:hidden;width:100%;background:#ffffff !important;position:relative;page-break-inside:avoid;break-inside:avoid;}
.spacer{flex:1;}
.wm-stamp{position:absolute;left:8px;top:50%;transform:translateY(-50%) rotate(-25deg);z-index:2;pointer-events:none;}
.wm-inner{width:62px;height:38px;border-radius:50%;border:2.5px solid rgba(26,82,188,0.45);display:flex;align-items:center;justify-content:center;background:rgba(235,242,255,0.18);}
.wm-inner::before{content:"";position:absolute;inset:3px;border-radius:50%;border:1px solid rgba(26, 82, 188, 0.25);}
.wm-txt{font-size:6pt;font-weight:900;color:rgba(26,82,188,0.50);letter-spacing:.5px;text-align:center;line-height:1.2;position:relative;z-index:1;}
.rh{background:#2c2c2c !important;padding:4px 10px;display:flex;justify-content:space-between;align-items:center;}
.rh-right{display:flex;flex-direction:column;}
.rh-title{font-size:10pt;font-weight:900;color:#d4a843 !important;}
.rh-sub{font-size:6.5pt;color:#aaaaaa !important;}
.rh-badge{background:#d4a843 !important;color:#1a1a1a !important;font-size:10pt;font-weight:900;border-radius:4px;padding:1px 8px;min-width:28px;text-align:center;}
.gold-bar{height:2px;background:linear-gradient(90deg,#d4a843,#f0d080,#d4a843) !important;}
.rb{padding:3px 10px 3px;background:#ffffff !important;}
.info-grid{display:grid;grid-template-columns:1fr 1fr;border:1px solid #e0e0e0;border-radius:4px;overflow:hidden;margin-bottom:3px;}
.ic{padding:2px 8px;border-bottom:1px solid #eeeeee;background:#ffffff !important;}
.ic:nth-last-child(-n+2){border-bottom:none;}
.odd{background:#f9f9f9 !important;border-left:1px solid #eeeeee;}
.even{background:#ffffff !important;}
.ic-lbl{font-size:6pt;color:#999999 !important;}
.ic-val{font-size:8pt;font-weight:700;color:#1a1a1a !important;}
.bottom-row{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:3px;}
.amt-box{background:#fffbea !important;border:1px solid #d4a843;border-radius:4px;padding:3px 8px;text-align:center;}
.amt-lbl{font-size:6pt;color:#a08020 !important;}
.amt-val{font-size:11pt;font-weight:900;color:#7d6608 !important;}
.status-box{border-radius:4px;padding:3px 8px;text-align:center;display:flex;align-items:center;justify-content:center;border:1px solid #ccc;}
.status-txt{font-size:9.5pt;font-weight:900;}
.note-box{background:#fffdf0 !important;border:1px solid #e8d5a3;border-radius:3px;padding:2px 8px;margin-bottom:3px;font-size:6.5pt;color:#666666 !important;}
.note-box b{color:#8a6d10 !important;}
.rf{background:#f5f5f5 !important;border-top:1px solid #e0e0e0;text-align:center;padding:2px;font-size:6pt;color:#aaaaaa !important;}
</style></head>
<body style="background:#ffffff !important;">
${pagesHTML}
<script>window.onload=function(){setTimeout(function(){window.print();},900);};<\/script>
</body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    dlBlob(blob, `receipts-${selectedMonth}-${selectedYear}.html`);
  };

  // Fast single image generator helper passed to sub-components
  const generateReceiptCanvasFast = (idx: number, cb: (blob: Blob, msg: string, phone: string) => void) => {
    if (!monthlyData) return;
    const apt = monthlyData.apts[idx];
    const res = residents[idx];
    const aptDetails = getAptDetails(selectedBuilding, idx);
    const fl = aptDetails.floor;
    const ltr = aptDetails.ltr;

    const aptDebt = debts.find((d) => d.aptIdx === idx && !d.paid);
    const debtNote = aptDebt ? `💳 مديونية: ${fn(aptDebt.amount)} ج.م${aptDebt.note ? ` (${aptDebt.note})` : ''}` : '';
    const noteText = apt.note || debtNote || globalNote;
    const finalAmt = apt.amount > 0 ? apt.amount : res.defaultAmount;

    const paidTxt = apt.paid === 1 ? 'مسدد ✓' : 'لم يُسدد بعد ✗';
    const paidClr = apt.paid === 1 ? '#1e6e3e' : '#8b1a1a';
    const paidBg = apt.paid === 1 ? '#e9f7ef' : '#fdecea';
    const amtText = finalAmt ? `${fn(finalAmt)} ج.م` : '— ج.م';

    const today = new Date().toLocaleDateString('ar-EG');
    const W = 800;
    let baseH = 520;
    if (noteText) baseH += 60;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = baseH * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    const r = 16;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 0, 0, W, baseH, r, true, false);

    ctx.fillStyle = '#2c2c2c';
    roundRect(ctx, 0, 0, W, 72, { tl: r, tr: r, bl: 0, br: 0 }, true, false);

    ctx.fillStyle = '#d4a843';
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`${selectedBuilding.name} 🏢`, W - 22, 46);

    ctx.fillStyle = '#aaaaaa';
    ctx.font = '15px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('إيصال تحصيل شهري', 22, 46);

    ctx.fillStyle = '#d4a843';
    ctx.fillRect(0, 72, W, 2);

    const rows = [
      ['الشقة', `شقة ${fl}${ltr} — الدور ${fl}`],
      ['الساكن', res.name || '—'],
      ['الشهر', `${selectedMonth} ${selectedYear}`],
      ['التاريخ', today],
    ];

    let rowY = 90;
    rows.forEach((row, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#f9f9f9' : '#ffffff';
      ctx.fillRect(0, rowY, W, 42);

      ctx.fillStyle = '#888';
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

    if (noteText) {
      ctx.fillStyle = '#fffdf0';
      roundRect(ctx, 20, rowY, W - 40, 50, 8, true, false);
      ctx.strokeStyle = '#e8d5a3';
      ctx.lineWidth = 1;
      roundRect(ctx, 20, rowY, W - 40, 50, 8, false, true);

      ctx.fillStyle = '#666655';
      ctx.font = '15px Arial';
      ctx.textAlign = 'right';
      ctx.fillText(`📝  ${noteText}`, W - 30, rowY + 31);
      rowY += 64;
    }

    // stamp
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
    ctx.fillText(selectedBuilding.name, 0, 8);
    ctx.restore();

    ctx.fillStyle = '#f0f0f0';
    roundRect(ctx, 0, rowY, W, baseH - rowY, { tl: 0, tr: 0, bl: r, br: r }, true, false);

    ctx.fillStyle = '#bbbbbb';
    ctx.font = '11px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`${selectedBuilding.name} — تطبيق إدارة الحسابات`, W / 2, rowY + (baseH - rowY) / 2 + 4);

    ctx.strokeStyle = '#2c2c2c';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 1, 1, W - 2, baseH - 2, r, false, true);

    // Build WhatsApp Message Body
    const nl = '\n';
    let msg = `🏢 *${selectedBuilding.name}*${nl}`;
    msg += `إيصال تحصيل 📜 — ${selectedMonth} ${selectedYear}${nl}${nl}`;
    msg += `🏠 الشقة: شقة ${fl}${ltr} (الدور ${fl})${nl}`;
    msg += `👤 الساكن: ${res.name || '—'}${nl}`;
    msg += `💰 المبلغ المطلوب: ${finalAmt ? fn(finalAmt) + ' ج.م' : '—'}${nl}`;
    msg += `📝 الحالة: ${apt.paid === 1 ? '✅ تم السداد، شكراً لكم' : '❌ لم يتم السداد بعد'}${nl}`;
    if (noteText) msg += `📋 ملاحظات: ${noteText}${nl}`;
    msg += `${nl}شكراً لتعاونكم المثمر 🌸`;

    let phoneNo = res.phone.replace(/[^0-9]/g, '');
    if (phoneNo.startsWith('0')) phoneNo = '2' + phoneNo;

    canvas.toBlob((blob) => {
      if (blob) {
        cb(blob, msg, phoneNo);
      }
    }, 'image/png');
  };

  if (residents.length === 0 || !monthlyData) {
    return (
      <div className="min-h-screen flex items-center justify-center theme-bg theme-text py-12 px-4 font-sans">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mx-auto" />
          <p className="font-bold text-sm">جاري تهيئة وتحميل بيانات {selectedBuilding.name}...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen theme-bg theme-text pb-24 font-sans">
      {/* Dynamic Header */}
      <header className="theme-panel border-b theme-border px-2.5 md:px-8 py-3 sticky top-0 z-40 shadow-lg shadow-black/10 flex justify-between items-center h-16">
        <div className="flex items-center gap-1.5 md:gap-3">
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-600 items-center justify-center text-lg font-black text-black">
            🏢
          </div>
          <div className="flex flex-col">
            <span className="text-[9px] md:text-[10px] theme-muted font-black">المبنى النشط</span>
            <select
              value={selectedBuildingId}
              onChange={(e) => {
                const bldId = e.target.value;
                setSelectedBuildingId(bldId);
                localStorage.setItem('bq_selected_bld', bldId);
              }}
              className="bg-transparent text-amber-400 font-black text-xs md:text-base border-none outline-none focus:ring-0 cursor-pointer p-0 select-none"
            >
              {buildings.filter((b) => !b.closed).map((b) => (
                <option key={b.id} value={b.id} className="bg-neutral-900 text-white font-bold text-xs md:text-sm">
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Global Selectors */}
        <div className="flex items-center gap-1.5 md:gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="theme-input border theme-border rounded-lg py-1 px-1.5 md:py-1.5 md:px-3 text-[11px] md:text-sm theme-text font-bold outline-none focus:border-amber-500"
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="theme-input border theme-border rounded-lg py-1 px-1.5 md:py-1.5 md:px-3 text-[11px] md:text-sm theme-text font-bold outline-none focus:border-amber-500 w-14 md:w-20"
            min="2020"
            max="2099"
          />
          <button
            onClick={() => setActiveTab('settings')}
            className={`p-1.5 md:p-2 rounded-lg border transition-all hidden md:block ${
              activeTab === 'settings'
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/50'
                : 'theme-border theme-text hover:border-amber-500/50 hover:text-white'
            }`}
            title="الإعدادات والأرشفة"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Months Archive Quick Navigation */}
      {monthKeysList.length > 0 && (
        <div className="theme-panel px-4 md:px-8 py-2.5 border-b theme-border flex items-center gap-2 overflow-x-auto whitespace-nowrap scrollbar-thin">
          <span className="text-[10px] theme-muted font-extrabold flex items-center gap-1 flex-shrink-0">
            <Calendar className="w-3.5 h-3.5" />
            الأرشيف المتاح:
          </span>
          {monthKeysList
            .slice()
            .reverse()
            .slice(0, 8)
            .map((k) => {
              const [y, mStr] = k.split('-');
              const mName = MONTHS[parseInt(mStr) - 1];
              const isActive = k === currentKey;
              return (
                <button
                  key={k}
                  onClick={() => {
                    setSelectedMonth(mName);
                    setSelectedYear(parseInt(y));
                  }}
                  className={`text-[10px] font-bold px-3 py-1 rounded-full border transition-all ${
                    isActive
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/40 font-black'
                      : 'border-transparent theme-text hover:bg-white/5'
                  }`}
                >
                  {mName} {y}
                </button>
              );
            })}
        </div>
      )}

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 mt-6">
        {/* Navigation Tabs bar */}
        <div className="hidden md:flex border-b theme-border overflow-x-auto whitespace-nowrap scrollbar-thin mb-6 gap-1 md:gap-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'dashboard'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4" />
            اللوحة الديناميكية 📊
          </button>
          <button
            onClick={() => setActiveTab('accounts')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'accounts'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            الحسابات والوارد
          </button>
          <button
            onClick={() => setActiveTab('data')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'data'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            بيانات السكان الرئيسي 🔑
          </button>
          <button
            onClick={() => setActiveTab('receipts')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'receipts'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            إصدار الإيصالات
          </button>
          <button
            onClick={() => setActiveTab('debts')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'debts'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            المديونيات المعلقة
          </button>
          <button
            onClick={() => setActiveTab('bulk')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'bulk'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            الارسال المتعدد والواتساب
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-1.5 py-3 px-4 font-bold text-xs transition-all border-b-2 ${
              activeTab === 'settings'
                ? 'border-amber-500 text-amber-400 font-black'
                : 'border-transparent theme-text hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
            الإعدادات والأرشفة
          </button>
        </div>

        {/* Render active content tab */}
        {isBuildingLocked(selectedBuildingId) && activeTab !== 'settings' ? (
          <LockScreen
            buildingName={selectedBuilding.name}
            onUnlock={handleUnlockBuilding}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardTab
                buildings={buildings}
                onSelectBuilding={(id) => {
                  setSelectedBuildingId(id);
                  localStorage.setItem('bq_selected_bld', id);
                }}
                activeBuildingId={selectedBuildingId}
                selectedMonth={selectedMonth}
                selectedYear={selectedYear}
                onSwitchTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'accounts' && (
              <AccountsTab
                prevBalance={monthlyData.prev}
                colAmount={monthlyData.col}
                debtPaidAmount={monthlyData.debtPaid}
                expenses={monthlyData.exps}
                onAddExpense={handleAddExpense}
                onDeleteExpense={handleDeleteExpense}
                onUpdatePrevBalance={handleUpdatePrevBalance}
                onUpdateColAmount={handleUpdateColAmount}
                onAddColAmount={handleAddColAmount}
                onUpdateDebtPaid={handleUpdateDebtPaid}
                prevMonthSourceLabel={prevMonthSourceLabel}
              />
            )}

            {activeTab === 'data' && (
              <DataTab
                building={selectedBuilding}
                residents={residents}
                updateResident={handleUpdateResident}
                resetResidents={handleResetResidents}
                monthlyApts={monthlyData.apts}
                updateMonthlyApt={handleUpdateMonthlyApt}
                applyDefaultAmountToAll={handleApplyDefaultAmountToAll}
                defaultReceiptAmount={defaultReceiptAmount}
                setDefaultReceiptAmount={(amt) => {
                  setDefaultReceiptAmount(amt);
                  localStorage.setItem(keys.recDef, amt.toString());
                }}
              />
            )}

            {activeTab === 'receipts' && (
              <ReceiptsTab
                building={selectedBuilding}
                residents={residents}
                monthlyApts={monthlyData.apts}
                updateMonthlyApt={handleUpdateMonthlyApt}
                globalNote={globalNote}
                setGlobalNote={(note) => {
                  setGlobalNote(note);
                  localStorage.setItem(keys.recNote, note);
                }}
                debts={debts}
                currentMonthName={selectedMonth}
                currentYear={selectedYear}
                onExportWordReceipts={() =>
                  exportWordReceipts(selectedBuilding, selectedMonth, selectedYear, monthlyData, residents, globalNote)
                }
                onExportPDFReceipts={exportPDFReceipts}
              />
            )}

            {activeTab === 'debts' && (
              <DebtsTab
                building={selectedBuilding}
                residents={residents}
                debts={debts}
                onAddDebt={handleAddDebt}
                onPayDebt={handlePayDebt}
                onDeleteDebt={handleDeleteDebt}
                onAddExtraDebt={handleAddExtraDebt}
                onEditDebt={handleEditDebt}
              />
            )}

            {activeTab === 'bulk' && (
              <BulkSendTab
                building={selectedBuilding}
                residents={residents}
                monthlyApts={monthlyData.apts}
                debts={debts}
                currentMonthName={selectedMonth}
                currentYear={selectedYear}
                globalNote={globalNote}
                onEditApt={(idx) => {
                  setActiveTab('receipts');
                }}
                onExportPDFBulk={exportPDFBulk}
                onExportWordBulk={(skipClosedVal) =>
                  exportWordBulkList(selectedBuilding, selectedMonth, selectedYear, monthlyData, residents, skipClosedVal)
                }
                generateReceiptCanvas={generateReceiptCanvasFast}
              />
            )}
          </>
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            building={selectedBuilding}
            darkMode={darkMode}
            onToggleDarkMode={handleToggleDarkMode}
            onBackup={handleBackup}
            onRestore={handleRestore}
            onClearAll={handleClearAll}
            onExportWord={(lang) =>
              exportWordAccounts(selectedBuilding, lang, selectedMonth, selectedYear, monthlyData, monthlyData ? monthlyData.debtPaid : 0)
            }
            onExportAccountsPDF={exportPDFAccounts}
            onExportReceipts={() =>
              exportWordReceipts(selectedBuilding, selectedMonth, selectedYear, monthlyData, residents, globalNote)
            }
            onExportReceiptsPDF={exportPDFReceipts}
            buildings={buildings}
            onToggleBuildingStatus={handleToggleBuildingStatus}
            onAddBuilding={handleCreateBuilding}
            onDeleteBuilding={handleDeleteBuilding}
            onUpdateBuildingPassword={handleUpdateBuildingPassword}
          />
        )}
      </main>

      {/* Sticky Bottom Quick Tab bar for Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 h-16 theme-panel border-t theme-border flex items-stretch md:hidden z-50 shadow-2xl overflow-x-auto whitespace-nowrap scrollbar-none px-2">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'dashboard' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">📊</span>
          <span>الرئيسية</span>
        </button>
        <button
          onClick={() => setActiveTab('accounts')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'accounts' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">💰</span>
          <span>الحسابات</span>
        </button>
        <button
          onClick={() => setActiveTab('data')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'data' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">🔑</span>
          <span>بيانات السكان</span>
        </button>
        <button
          onClick={() => setActiveTab('receipts')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'receipts' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">🧾</span>
          <span>الإيصالات</span>
        </button>
        <button
          onClick={() => setActiveTab('debts')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'debts' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">📋</span>
          <span>المديونيات</span>
        </button>
        <button
          onClick={() => setActiveTab('bulk')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'bulk' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">📲</span>
          <span>الإرسال</span>
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex-1 shrink-0 min-w-[58px] flex flex-col items-center justify-center gap-1 text-[9px] font-bold ${
            activeTab === 'settings' ? 'text-amber-400 font-extrabold' : 'theme-text'
          }`}
        >
          <span className="text-lg">⚙️</span>
          <span>الإعدادات</span>
        </button>
      </nav>
    </div>
  );
}
