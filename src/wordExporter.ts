import { MonthlyData, Resident, Expense, Building } from './types';
import { fn, buildZip, dlBlob, getAptDetails } from './utils';

// Helper to escape HTML/XML characters
function x(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Helper to generate a cell in Word XML table
function tc(txt: string, opts: any = {}): string {
  const fill = opts.fill || 'FFFFFF';
  const clr = opts.clr || '222222';
  const w = opts.w || 2160;
  const sz = opts.sz || 20;
  const b = opts.b ? '<w:b/>' : '';
  const align = opts.align || 'center';
  
  return `<w:tc>
    <w:tcPr>
      <w:tcW w:w="${w}" w:type="dxa"/>
      <w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>
      <w:tcMar>
        <w:top w:w="60" w:type="dxa"/>
        <w:bottom w:w="60" w:type="dxa"/>
        <w:left w:w="100" w:type="dxa"/>
        <w:right w:w="100" w:type="dxa"/>
      </w:tcMar>
    </w:tcPr>
    <w:p>
      <w:pPr>
        <w:jc w:val="${align}"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          ${b}
          <w:sz w:val="${sz}"/>
          <w:szCs w:val="${sz}"/>
          <w:color w:val="${clr}"/>
          <w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>
        </w:rPr>
        <w:t xml:space="preserve">${x(txt)}</w:t>
      </w:r>
    </w:p>
  </w:tc>`;
}

function tr(cells: string[]): string {
  return `<w:tr>${cells.join('')}</w:tr>`;
}

function tblW(TW: number, cw: number[], rows: string, borders?: string): string {
  const bdr =
    borders ||
    `<w:top w:val="single" w:sz="6" w:color="555555"/>
     <w:left w:val="single" w:sz="6" w:color="555555"/>
     <w:bottom w:val="single" w:sz="6" w:color="555555"/>
     <w:right w:val="single" w:sz="6" w:color="555555"/>
     <w:insideH w:val="single" w:sz="2" w:color="AAAAAA"/>
     <w:insideV w:val="single" w:sz="2" w:color="AAAAAA"/>`;
     
  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${TW}" w:type="dxa"/>
      <w:tblBorders>${bdr}</w:tblBorders>
      <w:tblLook w:val="0000"/>
      <w:tblCellMar>
        <w:top w:w="0" w:type="dxa"/>
        <w:bottom w:w="0" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>
    <w:tblGrid>
      ${cw.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}
    </w:tblGrid>
    ${rows}
  </w:tbl>`;
}

function para(txt: string, opts: any = {}): string {
  const sz = opts.sz || 20;
  const b = opts.b ? '<w:b/>' : '';
  const clr = opts.clr || '222222';
  const align = opts.align || 'right';
  const sa = opts.sa || 80;
  
  return `<w:p>
    <w:pPr>
      <w:jc w:val="${align}"/>
      <w:spacing w:after="${sa}"/>
    </w:pPr>
    <w:r>
      <w:rPr>
        ${b}
        <w:sz w:val="${sz}"/>
        <w:szCs w:val="${sz}"/>
        <w:color w:val="${clr}"/>
        <w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>
      </w:rPr>
      <w:t xml:space="preserve">${x(txt)}</w:t>
    </w:r>
  </w:p>`;
}

function mkParts(docXml: string): Record<string, string> {
  return {
    '[Content_Types].xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>',
    '_rels/.rels':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': docXml,
    'word/_rels/document.xml.rels':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>',
    'word/settings.xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/></w:settings>',
  };
}

// 1. Export Monthly Receipts (5 per page in Word)
export function exportWordReceipts(
  building: Building,
  monthName: string,
  year: number,
  mData: MonthlyData,
  residents: Resident[],
  globalNote: string
) {
  const today = new Date().toLocaleDateString('ar-EG');
  let receiptsXml = '';

  for (let i = 0; i < residents.length; i++) {
    const apt = mData.apts[i];
    if (!apt || apt.skip === 1) continue;

    const res = residents[i];
    const aptDetails = getAptDetails(building, i);
    const fl = aptDetails.floor;
    const ltr = aptDetails.ltr;
    const longLabel = aptDetails.longLabel;

    const finalNote = apt.note || globalNote;
    const finalAmount = apt.amount > 0 ? apt.amount : res.defaultAmount;

    const paidClr = apt.paid === 1 ? '1e6e3e' : '8b1a1a';
    const paidBg = apt.paid === 1 ? 'e9f7ef' : 'fdecea';
    const paidTxt = apt.paid === 1 ? 'مسدد ✓' : 'لم يُسدد بعد ✗';

    const TW = 9800; // full page width receipt table
    const hw = Math.floor(TW / 2);

    const allRows = [
      tr([
        tc(`${building.name} 🏢`, { fill: '2c2c2c', clr: 'd4a843', w: hw, b: true, sz: 26, align: 'right' }),
        tc('إيصال تحصيل شهري', { fill: '2c2c2c', clr: 'dddddd', w: hw, b: true, sz: 20, align: 'left' }),
      ]),
      tr([
        tc(longLabel, { fill: 'f5f5f5', clr: '1a1a1a', w: hw, b: true, sz: 19, align: 'right' }),
        tc(`الساكن: ${res.name || '—'}`, { fill: 'f5f5f5', clr: '1a1a1a', w: hw, sz: 19, align: 'right' }),
      ]),
      tr([
        tc(`الشهر: ${monthName} ${year}`, { fill: 'FFFFFF', clr: '333333', w: hw, sz: 18, align: 'right' }),
        tc(`التاريخ: ${today}`, { fill: 'FFFFFF', clr: '888888', w: hw, sz: 17, align: 'right' }),
      ]),
      tr([
        tc(`المبلغ: ${finalAmount ? fn(finalAmount) + ' ج.م' : '—'}`, { fill: 'fefefe', clr: '1a1a1a', w: hw, b: true, sz: 22, align: 'right' }),
        tc(paidTxt, { fill: paidBg, clr: paidClr, w: hw, b: true, sz: 20, align: 'center' }),
      ]),
    ];

    if (finalNote) {
      allRows.push(tr([tc(`📝 ملاحظة: ${finalNote}`, { fill: 'fffdf0', clr: '555555', w: TW, sz: 16, align: 'right' })]));
    }

    // Oval stamp row
    const stampRow = `<w:tr>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${Math.round(TW * 0.35)}" w:type="dxa"/>
          <w:shd w:val="clear" w:color="auto" w:fill="EEF3FF"/>
          <w:tcBorders>
            <w:top w:val="single" w:sz="12" w:space="0" w:color="1a52bc"/>
            <w:left w:val="single" w:sz="12" w:space="0" w:color="1a52bc"/>
            <w:bottom w:val="single" w:sz="12" w:space="0" w:color="1a52bc"/>
            <w:right w:val="single" w:sz="6" w:space="0" w:color="1a52bc"/>
          </w:tcBorders>
        </w:tcPr>
        <w:p>
          <w:pPr><w:jc w:val="center"/></w:pPr>
          <w:r>
            <w:rPr>
              <w:sz w:val="14"/>
              <w:color w:val="1a52bc"/>
              <w:b/>
              <w:i/>
            </w:rPr>
            <w:t>⚪ ${x(building.name)} 🏢</w:t>
          </w:r>
        </w:p>
      </w:tc>
      <w:tc>
        <w:tcPr>
          <w:tcW w:w="${Math.round(TW * 0.65)}" w:type="dxa"/>
          <w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/>
        </w:tcPr>
        <w:p>
          <w:pPr><w:jc w:val="right"/></w:pPr>
          <w:r>
            <w:rPr>
              <w:sz w:val="14"/>
              <w:color w:val="aaaaaa"/>
            </w:rPr>
            <w:t>${x(building.name)} — تطبيق إدارة حسابات العمارة</w:t>
          </w:r>
        </w:p>
      </w:tc>
    </w:tr>`;

    allRows.push(stampRow);

    receiptsXml += tblW(TW, [Math.round(TW * 0.35), Math.round(TW * 0.65)], allRows.join('')) + para('', { sz: 4, sa: 40 });

    // Page break logic after every 5 receipts
    if ((i + 1) % 5 === 0 && i < 35) {
      receiptsXml += '<w:p><w:pPr><w:pageBreakBefore/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>';
    }
  }

  const sectPr = `<w:sectPr>
    <w:pgSz w:w="12240" w:h="15840"/>
    <w:pgMar w:top="400" w:right="180" w:bottom="400" w:left="180" w:header="200" w:footer="200" w:gutter="0"/>
  </w:sectPr>`;

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        ${receiptsXml}
        ${sectPr}
      </w:body>
    </w:document>`;

  const zip = buildZip(mkParts(docXml));
  dlBlob(new Blob([zip], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), `receipts-${monthName}-${year}.docx`);
}

// 2. Export Financial Accounts Summary (Word)
export function exportWordAccounts(
  building: Building,
  lang: 'en' | 'ar',
  monthName: string,
  year: number,
  mData: MonthlyData,
  debtPaidAmount: number
) {
  const tot = mData.exps.reduce((sum, e) => sum + e.amount, 0);
  const colNet = mData.col;
  const colTot = colNet + debtPaidAmount;
  const avail = colTot + mData.prev;
  const rem = avail - tot;
  const today = new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB');

  const L =
    lang === 'ar'
      ? {
          title: `تقرير حسابات ${building.name}`,
          sub: 'ملخص المصروفات والرصيد والوارد',
          dt: 'التاريخ: ',
          period: 'الفترة: ',
          p1: 'الرصيد السابق',
          p2: 'المبلغ المحصل المباشر',
          p3: 'إجمالي المصروفات',
          p4: 'الرصيد المتبقي المعلق',
          dTitle: 'تفاصيل المصروفات المنصرفة',
          n: 'م',
          nm: 'اسم البند والبيان للمصروف',
          da: 'التاريخ',
          am: 'المبلغ (ج.م)',
          tot: 'إجمالي المصروفات المنصرفة',
          sTitle: 'الملخص المالي النهائي لشهر',
          s1: 'الرصيد السابق المتراكم',
          s2: '+ المبلغ المحصل المباشر من السكان',
          s2b: '+ مديونيات سابقة سددت هذا الشهر',
          s2c: '= إجمالي الوارد المحصل',
          s3: '= إجمالي المتاح المالي للصرف',
          s4: '- إجمالي المصروفات المنصرفة',
          s5: '= الرصيد الصافي المتبقي للشهر القادم',
          foot: `${building.name} — نظام إدارة الحسابات المعتمد`,
          cur: ' ج.م',
        }
      : {
          title: `${building.name} — Financial Report`,
          sub: 'Expenses & Income Accounts Summary',
          dt: 'Date: ',
          period: 'Period: ',
          p1: 'Previous Balance',
          p2: 'Collected Income',
          p3: 'Total Expenses',
          p4: 'Remaining Balance',
          dTitle: 'Detailed Spent Expenses',
          n: '#',
          nm: 'Expense spent detail / description',
          da: 'Date',
          am: 'Amount (EGP)',
          tot: 'TOTAL SPENT EXPENSES',
          sTitle: 'Final Month Balance Reconciliation',
          s1: 'Brought Forward (B/F) Balance',
          s2: '+ Monthly Rent collected directly',
          s2b: '+ Arrears/Debts paid this month',
          s2c: '= Total Income Revenue',
          s3: '= Gross Total Cash Available',
          s4: '- Spent Expenses Total Outflow',
          s5: '= NET CASH BALANCE (Carried Forward)',
          foot: `${building.name} — Building Accounts Ledger`,
          cur: ' EGP',
        };

  const periodLabel = `${monthName} ${year}`;
  const cv = (val: number) => `${fn(val)}${L.cur}`;

  const TW = 9072;
  const c4 = Math.floor(TW / 4);

  // Table 1: Cards Balance Summary
  const table1Xml = tblW(
    TW,
    [c4, c4, c4, c4],
    tr([
      tc(L.p1, { fill: '2c2c2c', clr: 'FFFFFF', w: c4, b: true, sz: 19 }),
      tc(L.p2, { fill: '1e8449', clr: 'FFFFFF', w: c4, b: true, sz: 19 }),
      tc(L.p3, { fill: '922b21', clr: 'FFFFFF', w: c4, b: true, sz: 19 }),
      tc(L.p4, { fill: '7d6608', clr: 'FFFFFF', w: c4, b: true, sz: 19 }),
    ]) +
      tr([
        tc(cv(mData.prev), { fill: 'f0f0f0', clr: '2c2c2c', w: c4, b: true, sz: 22 }),
        tc(cv(colTot), { fill: 'd5f5e3', clr: '145a32', w: c4, b: true, sz: 22 }),
        tc(cv(tot), { fill: 'fadbd8', clr: '78281f', w: c4, b: true, sz: 22 }),
        tc(cv(rem), { fill: 'fef9e7', clr: '7d6608', w: c4, b: true, sz: 22 }),
      ])
  );

  // Table 2: Detailed Spent Expenses
  const cw2 = [520, 5312, 1440, 1800];
  const expenseRows = mData.exps.length
    ? mData.exps
        .map((e, i) => {
          const bg = i % 2 === 0 ? 'FAFAFA' : 'F0F4F8';
          return tr([
            tc(String(i + 1), { fill: bg, clr: '888899', w: cw2[0], sz: 17 }),
            tc(e.name, { fill: bg, clr: '1a1a2e', w: cw2[1], sz: 19, align: 'right' }),
            tc(e.date, { fill: bg, clr: '888899', w: cw2[2], sz: 17 }),
            tc(cv(e.amount), { fill: bg, clr: '7d6608', w: cw2[3], b: true, sz: 19, align: 'left' }),
          ]);
        })
        .join('')
    : tr([tc('— لا توجد مصروفات مسجلة بعد —', { fill: 'FAFAFA', clr: '888899', w: TW, sz: 18 })]);

  const table2Xml = tblW(
    TW,
    cw2,
    row([
      tc(L.n, { fill: '2c2c2c', clr: 'e8c97a', w: cw2[0], b: true, sz: 18 }),
      tc(L.nm, { fill: '2c2c2c', clr: 'e8c97a', w: cw2[1], b: true, sz: 18 }),
      tc(L.da, { fill: '2c2c2c', clr: 'e8c97a', w: cw2[2], b: true, sz: 18 }),
      tc(L.am, { fill: '2c2c2c', clr: 'e8c97a', w: cw2[3], b: true, sz: 18 }),
    ]) +
      expenseRows +
      tr([
        tc('', { fill: '2c2c2c', clr: 'FFFFFF', w: cw2[0] }),
        tc(L.tot, { fill: '2c2c2c', clr: 'FFFFFF', w: cw2[1], b: true, sz: 19 }),
        tc('', { fill: '2c2c2c', clr: 'FFFFFF', w: cw2[2] }),
        tc(cv(tot), { fill: '2c2c2c', clr: 'f1c40f', w: cw2[3], b: true, sz: 19, align: 'left' }),
      ])
  );

  // Table 3: Reconciliation Summary list
  const sw1 = 6672;
  const sw2 = 2400;
  const sr = (lbl: string, val: string, lc: string, vc: string, bg: string) => {
    return tr([
      tc(lbl, { fill: bg, clr: lc, w: sw1, b: true, sz: 20, align: lang === 'ar' ? 'right' : 'left' }),
      tc(val, { fill: bg, clr: vc, w: sw2, b: true, sz: 20, align: 'left' }),
    ]);
  };

  const reconRows = [
    sr(L.s1, cv(mData.prev), '2c2c2c', '2c2c2c', 'f0f0f0'),
    sr(L.s2, cv(colNet), '1e8449', '1e8449', 'd5f5e3'),
  ];

  if (debtPaidAmount > 0) {
    reconRows.push(sr(L.s2b, cv(debtPaidAmount), '1a52bc', '1a52bc', 'e8f0ff'));
    reconRows.push(sr(L.s2c, cv(colTot), '145a32', '145a32', 'c8f0d8'));
  }

  reconRows.push(sr(L.s3, cv(avail), '2c3e50', '2c3e50', 'f0f3f4'));
  reconRows.push(sr(L.s4, cv(tot), '922b21', '922b21', 'fadbd8'));
  reconRows.push(sr(L.s5, cv(rem), 'FFFFFF', 'c9a84c', '2c2c2c'));

  const table3Xml = tblW(TW, [sw1, sw2], reconRows.join(''));

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:sectPr>
          <w:pgSz w:w="12240" w:h="15840"/>
          <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>
        </w:sectPr>
        ${para(L.title, { sz: 42, b: true, clr: '1a1a2e', align: 'center', sa: 60 })}
        ${para(L.sub, { sz: 22, clr: '555577', align: 'center', sa: 40 })}
        ${para(L.period + periodLabel, { sz: 19, clr: '555555', align: 'center', sa: 40 })}
        ${para(L.dt + today, { sz: 17, clr: '888899', align: 'center', sa: 260 })}
        ${table1Xml}
        ${para('', { sz: 16, sa: 200 })}
        ${para(L.dTitle, { sz: 26, b: true, clr: '1a1a2e', sa: 120 })}
        ${table2Xml}
        ${para('', { sz: 16, sa: 120 })}
        ${para(L.sTitle, { sz: 26, b: true, clr: '1a1a2e', sa: 120 })}
        ${table3Xml}
        ${para('', { sz: 14, sa: 120 })}
        ${para(L.foot, { sz: 15, clr: 'AAAAAA', align: 'center', sa: 0 })}
      </w:body>
    </w:document>`;

  const zip = buildZip(mkParts(docXml));
  dlBlob(
    new Blob([zip], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
    `accounts-${lang === 'ar' ? 'arabic' : 'english'}-${monthName}-${year}.docx`
  );
}

// 3. Export Bulk Occupants List (Word)
export function exportWordBulkList(
  building: Building,
  monthName: string,
  year: number,
  mData: MonthlyData,
  residents: Resident[],
  skipClosed: boolean
) {
  const today = new Date().toLocaleDateString('ar-EG');
  const TW = 9072;
  const cols = [600, 2000, 1200, 1600, 1200, 1000, 900, 1572];

  const hdFill = '2c2c2c';
  const hdClr = 'd4a843';

  const hdr = tr([
    tc('م', { fill: hdFill, clr: hdClr, w: cols[0], b: true, sz: 17, align: 'center' }),
    tc('الاسم', { fill: hdFill, clr: hdClr, w: cols[1], b: true, sz: 17, align: 'right' }),
    tc('الشقة', { fill: hdFill, clr: hdClr, w: cols[2], b: true, sz: 17, align: 'center' }),
    tc('الموبايل', { fill: hdFill, clr: hdClr, w: cols[3], b: true, sz: 17, align: 'right' }),
    tc('المبلغ', { fill: hdFill, clr: hdClr, w: cols[4], b: true, sz: 17, align: 'center' }),
    tc('الحالة', { fill: hdFill, clr: hdClr, w: cols[5], b: true, sz: 17, align: 'center' }),
    tc('الشقة', { fill: hdFill, clr: hdClr, w: cols[6], b: true, sz: 17, align: 'center' }),
    tc('ملاحظات', { fill: hdFill, clr: hdClr, w: cols[7], b: true, sz: 17, align: 'right' }),
  ]);

  let dataRows = '';
  let num = 0;
  let total = 0;
  let totalOpen = 0;

  for (let i = 0; i < residents.length; i++) {
    const apt = mData.apts[i];
    const res = residents[i];
    if (!apt || !res) continue;
    if (skipClosed && apt.skip === 1) continue;

    const aptDetails = getAptDetails(building, i);
    const fl = aptDetails.floor;
    const ltr = aptDetails.ltr;
    const aptLabel = aptDetails.label;
    num++;

    const finalAmt = apt.amount > 0 ? apt.amount : res.defaultAmount;
    total += finalAmt;
    if (apt.skip === 0) totalOpen += finalAmt;

    const bg = num % 2 === 0 ? 'EEF2FF' : 'FFFFFF';
    const pClr = apt.paid === 1 ? '1e6e3e' : '8b1a1a';
    const pTxt = apt.paid === 1 ? '✓ مسدد' : '✗ معلق';

    dataRows += tr([
      tc(String(num), { fill: bg, clr: '888888', w: cols[0], sz: 16, align: 'center' }),
      tc(res.name || '—', { fill: bg, clr: '1a1a1a', w: cols[1], b: true, sz: 18, align: 'right' }),
      tc(`شقة ${aptLabel}`, { fill: bg, clr: '1a52bc', w: cols[2], sz: 16, align: 'center' }),
      tc(res.phone || '—', { fill: bg, clr: '555555', w: cols[3], sz: 15, align: 'right' }),
      tc(finalAmt ? fn(finalAmt) + ' ج.م' : '—', { fill: bg, clr: '7d6608', w: cols[4], b: true, sz: 17, align: 'center' }),
      tc(pTxt, { fill: bg, clr: pClr, w: cols[5], b: true, sz: 16, align: 'center' }),
      tc(apt.skip === 1 ? 'مغلقة' : 'مفتوحة', { fill: bg, clr: apt.skip === 1 ? '8b1a1a' : '1e6e3e', w: cols[6], sz: 15, align: 'center' }),
      tc(apt.note || '', { fill: bg, clr: '555555', w: cols[7], sz: 14, align: 'right' }),
    ]);
  }

  // Add Totals row
  dataRows += tr([
    tc('', { fill: 'fffbea', w: cols[0] }),
    tc(`إجمالي السكان: ${num}`, { fill: 'fffbea', clr: '7d6608', w: cols[1], b: true, sz: 18, align: 'right' }),
    tc('', { fill: 'fffbea', w: cols[2] }),
    tc('مجموع المفتوحة:', { fill: 'fffbea', clr: '1e6e3e', w: cols[3], b: true, sz: 16, align: 'right' }),
    tc(fn(totalOpen) + ' ج.م', { fill: 'fffbea', clr: '1e6e3e', w: cols[4], b: true, sz: 18, align: 'center' }),
    tc('الجمالي الكلي:', { fill: 'fffbea', clr: '7d6608', w: cols[5], b: true, sz: 16, align: 'center' }),
    tc(fn(total) + ' ج.م', { fill: 'fffbea', clr: '7d6608', w: cols[6] + cols[7], b: true, sz: 18, align: 'center' }),
    tc('', { fill: 'fffbea', w: cols[7] }),
  ]);

  const gridCols = cols.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
  const bdr = `<w:top w:val="single" w:sz="4" w:color="cccccc"/><w:left w:val="single" w:sz="4" w:color="cccccc"/><w:bottom w:val="single" w:sz="4" w:color="cccccc"/><w:right w:val="single" w:sz="4" w:color="cccccc"/><w:insideH w:val="single" w:sz="2" w:color="e8ecf4"/><w:insideV w:val="single" w:sz="2" w:color="e8ecf4"/>`;

  const tableXml = `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${TW}" w:type="dxa"/>
      <w:tblBorders>${bdr}</w:tblBorders>
    </w:tblPr>
    <w:tblGrid>${gridCols}</w:tblGrid>
    ${hdr}
    ${dataRows}
  </w:tbl>`;

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:sectPr>
          <w:pgSz w:w="12240" w:h="15840"/>
          <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>
        </w:sectPr>
        ${para(`${building.name} — كشف الحسابات الإجمالي للسكان`, { sz: 28, clr: '2c2c2c', b: true, sa: 40 })}
        ${para(`الفترة: ${monthName} ${year} | تاريخ التصدير: ${today}`, { sz: 18, clr: '888888', sa: 100 })}
        ${tableXml}
        ${para(`${building.name} — تطبيق إدارة الحسابات | إعداد م. هاني بيومي`, { sz: 14, clr: 'aaaaaa', sa: 0, align: 'center' })}
      </w:body>
    </w:document>`;

  const zip = buildZip(mkParts(docXml));
  dlBlob(
    new Blob([zip], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
    `bulk-occupants-${monthName}-${year}.docx`
  );
}

// Wrapper to help clean code in App.tsx
function row(cells: string[]): string {
  return `<w:tr>${cells.join('')}</w:tr>`;
}
