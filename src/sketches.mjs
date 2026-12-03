// Drafting-style concept sketches for products that have no working
// interface yet. They illustrate a planned or researched workflow and are
// always rendered with a visible "concept sketch" label.

const W = 800;
const H = 500;

const grid = (id) => `
  <defs>
    <pattern id="g-${id}" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M20 0H0V20" fill="none" stroke="currentColor" stroke-opacity=".07" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g-${id})"/>`;

const t = (x, y, s, { size = 15, weight = 500, op = 1, anchor = 'end', color = 'currentColor', mono = false } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" fill-opacity="${op}" text-anchor="${anchor}"${mono ? ' class="sk-mono" direction="ltr"' : ' direction="rtl"'}>${s}</text>`;

const line = (x1, y1, x2, y2, op = 0.18, w = 1, extra = '') => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="currentColor" stroke-opacity="${op}" stroke-width="${w}" ${extra}/>`;

const bars = (x, y, widths, gap = 14, op = 0.16, h = 5) =>
  widths.map((w, i) => `<rect x="${x - w}" y="${y + i * gap}" width="${w}" height="${h}" rx="2.5" fill="currentColor" fill-opacity="${op}"/>`).join('');

const paper = (x, y, w, h, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--sk-paper)" stroke="currentColor" stroke-opacity=".28" ${extra}/>`;

const callout = (x1, y1, x2, y2, label, c) => `
  <circle cx="${x1}" cy="${y1}" r="3.5" fill="${c}"/>
  ${line(x1, y1, x2, y2, 0.45, 1, 'stroke-dasharray="3 3"')}
  ${t(x2 + (x2 < x1 ? -6 : 6), y2 + 4, label, { size: 12, anchor: x2 < x1 ? 'end' : 'start', op: 0.75 })}`;

const sketches = {
  'tevuna-bank': (c) => `
    ${grid('tb')}
    ${paper(250, 60, 470, 380)}
    <rect x="270" y="80" width="430" height="38" fill="none" stroke="currentColor" stroke-opacity=".35"/>
    <circle cx="679" cy="99" r="7" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5"/>
    ${line(684, 104, 690, 110, 0.5, 1.5)}
    ${t(660, 104, 'משוואה ריבועית', { size: 15, op: 0.85 })}
    ${[0, 1, 2, 3].map((i) => `
      <rect x="270" y="${136 + i * 74}" width="430" height="62" fill="${i === 1 ? c : 'none'}" fill-opacity="${i === 1 ? '.09' : '0'}" stroke="${i === 1 ? c : 'currentColor'}" stroke-opacity="${i === 1 ? '.9' : '.18'}"/>
      ${t(688, 160 + i * 74, ['שאלה 4 · מבחן מחצית א׳', 'שאלה 2 · בוחן אלגברה', 'שאלה 7 · דף חזרה', 'שאלה 1 · מבחן מתכונת'][i], { size: 13, weight: 600, op: 0.8 })}
      ${bars(688, 172 + i * 74, [300 - i * 40], 10, 0.14)}
      <rect x="282" y="${150 + i * 74}" width="56" height="20" fill="none" stroke="currentColor" stroke-opacity=".25"/>
      ${t(310, 164 + i * 74, ['ט׳', 'ח׳', 'ט׳', 'י׳'][i], { size: 11, anchor: 'middle', op: 0.6 })}`).join('')}
    ${callout(270, 99, 120, 70, 'חיפוש לפי מילה מהשאלה', c)}
    ${callout(270, 240, 120, 250, 'שאלה ממבחן קודם', c)}
    ${callout(270, 400, 120, 420, 'מאגר במחשב', c)}`,

  'tevuna-edit': (c) => `
    ${grid('te')}
    ${paper(270, 40, 300, 420)}
    ${t(545, 82, 'מבחן במתמטיקה · כיתה ט׳', { size: 14, weight: 700, op: 0.85 })}
    ${line(295, 96, 545, 96, 0.3)}
    <rect x="288" y="114" width="264" height="150" fill="${c}" fill-opacity=".07" stroke="${c}" stroke-width="1.5"/>
    ${t(540, 140, 'שאלה 1', { size: 13, weight: 700 })}
    ${bars(540, 154, [236, 210, 120], 13, 0.22)}
    <text x="420" y="225" font-size="20" fill="currentColor" fill-opacity=".8" text-anchor="middle" direction="ltr" class="sk-serif">x² − 5x + 6 = 0</text>
    ${bars(540, 244, [90], 13, 0.16)}
    ${t(540, 300, 'שאלה 2', { size: 13, weight: 700, op: 0.6 })}
    ${bars(540, 314, [236, 190, 220, 140], 13, 0.13)}
    ${t(540, 392, 'שאלה 3', { size: 13, weight: 700, op: 0.6 })}
    ${bars(540, 406, [236, 170], 13, 0.13)}
    <g transform="translate(600 120)">
      <rect width="150" height="132" fill="var(--sk-paper)" stroke="currentColor" stroke-opacity=".3"/>
      ${t(136, 24, 'מאפייני השאלה', { size: 12, weight: 700, op: 0.8 })}
      ${['ניקוד', 'רמת קושי', 'מקום לתשובה'].map((s, i) => `${t(136, 52 + i * 28, s, { size: 12, op: 0.65 })}<rect x="14" y="${41 + i * 28}" width="52" height="16" fill="none" stroke="currentColor" stroke-opacity=".3"/>`).join('')}
      ${t(40, 53, '10', { size: 11, anchor: 'middle', mono: true, op: 0.8 })}
    </g>
    ${callout(288, 190, 150, 170, 'עריכה ישירות על הדף', c)}
    ${callout(600, 186, 600, 300, '', c)}
    ${t(660, 318, 'תצוגה לפני ההדפסה', { size: 12, op: 0.75 })}`,

  'tevuna-impact': (c) => `
    ${grid('ti')}
    <rect x="320" y="200" width="160" height="96" fill="var(--sk-paper)" stroke="${c}" stroke-width="2"/>
    ${t(466, 226, 'שאלה 4', { size: 14, weight: 700 })}
    ${bars(466, 240, [130, 110, 70], 12, 0.2)}
    <rect x="336" y="272" width="62" height="16" fill="${c}"/>
    ${t(367, 284, 'תוקן', { size: 11, anchor: 'middle', color: 'var(--sk-paper)', weight: 600 })}
    ${[
      [90, 70, 'מבחן · נוסח א׳'],
      [90, 330, 'מבחן · נוסח ב׳'],
      [560, 70, 'מפתח · נוסח א׳'],
      [560, 330, 'מפתח · נוסח ב׳'],
    ].map(([x, y, s]) => `
      <rect x="${x}" y="${y}" width="150" height="100" fill="var(--sk-paper)" stroke="currentColor" stroke-opacity=".3"/>
      ${t(x + 136, y + 24, s, { size: 12, weight: 700, op: 0.8 })}
      ${bars(x + 136, y + 38, [120, 96, 110], 11, 0.13)}
      <rect x="${x + 14}" y="${y + 74}" width="122" height="12" fill="${c}" fill-opacity=".18"/>
      ${line(x < 400 ? x + 150 : x, y + 50, x < 400 ? 320 : 480, 248, 0.5, 1.2, `stroke="${c}" stroke-dasharray="4 4"`)}`).join('')}
    ${t(400, 470, 'המבחנים והמפתחות שמושפעים מהתיקון', { size: 13, anchor: 'middle', op: 0.75 })}`,

  'tevuna-print': (c) => `
    ${grid('tp')}
    <g transform="translate(410 40) rotate(-3)">
      ${paper(0, 0, 250, 354)}
      ${t(230, 34, 'נוסח א׳', { size: 13, weight: 700 })}
      ${line(20, 46, 230, 46, 0.3)}
      ${bars(230, 64, [210, 180, 200, 120], 12, 0.15)}
      ${bars(230, 130, [210, 160, 190, 90], 12, 0.15)}
      ${bars(230, 196, [210, 200, 140], 12, 0.15)}
      ${bars(230, 250, [210, 120], 12, 0.15)}
      ${t(20, 336, 'A4', { size: 11, anchor: 'start', mono: true, op: 0.55 })}
    </g>
    <g transform="translate(140 96) rotate(2)">
      ${paper(0, 0, 230, 326)}
      <rect x="0" y="0" width="230" height="6" fill="${c}"/>
      ${t(212, 36, 'מפתח למורה · נוסח א׳', { size: 12, weight: 700 })}
      ${line(18, 48, 212, 48, 0.3)}
      ${[0, 1, 2, 3, 4].map((i) => `${t(212, 76 + i * 40, `${i + 1}.`, { size: 12, op: 0.6 })}${bars(196, 68 + i * 40, [120 - i * 8], 10, 0.15)}<circle cx="44" cy="${72 + i * 40}" r="9" fill="${c}" fill-opacity=".15" stroke="${c}"/>${t(44, 76 + i * 40, String.fromCharCode(0x05d0 + (i % 4)), { size: 11, anchor: 'middle', weight: 700, color: c })}`).join('')}
    </g>
    ${t(535, 440, 'דף לתלמידים', { size: 13, anchor: 'middle', op: 0.75 })}
    ${t(255, 458, 'מפתח נפרד לכל נוסח', { size: 13, anchor: 'middle', op: 0.75 })}`,

  'asufa-files': (c) => `
    ${grid('af')}
    ${[
      [90, 70, -6, 'עו״ש · בנק', 'CSV'],
      [170, 210, 4, 'כרטיס אשראי', 'XLSX'],
      [80, 330, -2, 'כרטיס נוסף', 'PDF'],
    ].map(([x, y, r, s, ext]) => `
      <g transform="translate(${x} ${y}) rotate(${r})">
        <path d="M0 0H130L160 30V120H0Z" fill="var(--sk-paper)" stroke="currentColor" stroke-opacity=".32"/>
        <path d="M130 0V30H160" fill="none" stroke="currentColor" stroke-opacity=".32"/>
        ${t(146, 52, s, { size: 12, weight: 700, op: 0.8 })}
        ${bars(146, 64, [120, 100, 116, 80], 10, 0.13, 4)}
        <rect x="12" y="10" width="44" height="18" fill="${c}" fill-opacity=".14"/>
        ${t(34, 23, ext, { size: 10, anchor: 'middle', mono: true, weight: 600, color: c })}
      </g>`).join('')}
    ${[[250, 130], [330, 270], [240, 390]].map(([x, y]) => line(x, y, 470, 250, 0.4, 1.2, `stroke="${c}" stroke-dasharray="4 4"`)).join('')}
    <rect x="470" y="150" width="250" height="200" fill="var(--sk-paper)" stroke="${c}" stroke-width="1.6"/>
    ${t(704, 180, 'כל ההוצאות במקום אחד', { size: 13, weight: 700 })}
    ${line(486, 192, 704, 192, 0.25)}
    ${[0, 1, 2, 3, 4].map((i) => `${bars(704, 210 + i * 26, [110], 10, 0.16)}${t(500, 218 + i * 26, ['412.90', '89.00', '1,250.00', '64.30', '230.00'][i], { size: 11, anchor: 'start', mono: true, op: 0.7 })}`).join('')}
    <g transform="translate(595 380)">
      <rect x="-70" y="0" width="140" height="34" fill="none" stroke="currentColor" stroke-opacity=".3"/>
      ${t(0, 22, 'נשאר במחשב', { size: 12, anchor: 'middle', op: 0.75 })}
    </g>`,

  'asufa-installments': (c) => {
    const months = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני'];
    const x0 = 680;
    const step = 100;
    return `
    ${grid('ai')}
    ${t(720, 70, 'מכונת כביסה · 6 תשלומים', { size: 15, weight: 700 })}
    ${t(720, 94, 'קנייה בינואר, תשלומים עד יוני', { size: 13, op: 0.6 })}
    ${line(120, 300, 720, 300, 0.35)}
    ${months.map((m, i) => {
      const x = x0 - i * step;
      const paid = i < 2;
      return `
      ${line(x, 292, x, 308, 0.4)}
      ${t(x, 334, m, { size: 12, anchor: 'middle', op: 0.65 })}
      <rect x="${x - 34}" y="${paid ? 220 : 220}" width="68" height="60" fill="${paid ? c : 'none'}" fill-opacity="${paid ? '.85' : '0'}" stroke="${c}" stroke-width="1.4" ${paid ? '' : 'stroke-dasharray="4 3"'}/>
      ${t(x, 256, '415', { size: 12, anchor: 'middle', mono: true, weight: 600, color: paid ? 'var(--sk-paper)' : c })}`;
    }).join('')}
    <path d="M${x0 - step * 1.5} 180V380" stroke="currentColor" stroke-opacity=".55" stroke-width="1.4"/>
    ${t(x0 - step * 1.5 - 8, 196, 'היום', { size: 12, anchor: 'start', weight: 700, op: 0.85 })}
    ${t(x0 - step * 0.5, 410, 'כבר שולם', { size: 13, anchor: 'middle', op: 0.75 })}
    ${t(x0 - step * 3.5, 410, 'עדיין צפוי לרדת', { size: 13, anchor: 'middle', op: 0.75 })}
    ${line(x0 + 34, 392, x0 - step - 34, 392, 0.4)}
    ${line(x0 - step * 2 + 34, 392, x0 - step * 5 - 34, 392, 0.4, 1, 'stroke-dasharray="4 3"')}`;
  },

  'asufa-summary': (c) => `
    ${grid('as')}
    ${paper(130, 50, 540, 400)}
    ${t(646, 90, 'סיכום החודש', { size: 16, weight: 700 })}
    ${t(646, 112, 'מבוסס על שלושה קבצים', { size: 12, op: 0.55 })}
    ${line(154, 126, 646, 126, 0.25)}
    ${[['יצא החודש', '7,840', 1], ['צפוי לרדת עד סוף החודש', '1,215', 0.6], ['תשלומים פתוחים', '4 עסקאות', 0.6]].map(([k, v, op], i) => `
      ${t(646, 166 + i * 50, k, { size: 14, op: 0.75 })}
      ${t(160, 166 + i * 50, v, { size: 15, anchor: 'start', mono: true, weight: 600, op })}
      ${line(154, 182 + i * 50, 646, 182 + i * 50, 0.1)}`).join('')}
    <rect x="154" y="320" width="492" height="96" fill="${c}" fill-opacity=".08" stroke="${c}" stroke-dasharray="5 4"/>
    <circle cx="624" cy="350" r="10" fill="none" stroke="${c}" stroke-width="1.6"/>
    ${t(624, 355, '!', { size: 13, anchor: 'middle', weight: 700, color: c })}
    ${t(602, 355, 'חסר מידע: כרטיס אחד לא עודכן מאז אוקטובר', { size: 13, weight: 600 })}
    ${t(602, 380, 'נתונים חסרים מסומנים בסיכום.', { size: 12, op: 0.65 })}`,
};

export function sketch(name, color, label = 'סקיצה רעיונית') {
  const draw = sketches[name];
  if (!draw) throw new Error(`Unknown sketch ${name}`);
  return `<svg class="sketch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet">${draw(color)}</svg>`;
}
