export interface Resident {
  floor: number;
  ltr: string;
  name: string;
  phone: string;
  defaultAmount: number;
}

export interface Expense {
  id: number;
  name: string;
  amount: number;
  date: string;
}

export interface MonthlyAptData {
  paid: number; // 0 or 1
  amount: number; // Monthly Override Amount
  note: string; // Specific Monthly Note
  skip: number; // 0 or 1 (1 to skip printing/sending)
}

export interface MonthlyData {
  col: number;
  prev: number;
  exps: Expense[];
  apts: MonthlyAptData[];
  debtPaid: number;
}

export interface DebtExtra {
  amt: number;
  note: string;
  date: string;
}

export interface Debt {
  id: number;
  aptIdx: number;
  floor: number;
  ltr: string;
  name: string;
  amount: number;
  note: string;
  paid: boolean;
  date: string;
  extras?: DebtExtra[];
}

export interface Building {
  id: string;
  name: string;
  floors: number;
  aptsPerFloor: number;
  aptLetters: string[];
  closed?: boolean;
  password?: string;
}

