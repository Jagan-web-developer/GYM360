export function esc(val) {
  return String(val ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function toPaise(amount) { const n = Number(amount || 0); return Number.isFinite(n) ? Math.round(n * 100) : 0; }
export function fromPaise(paise) { return Number((Math.round(Number(paise || 0)) / 100).toFixed(2)); }
export function addMoney(a, b) { return fromPaise(toPaise(a) + toPaise(b)); }
export function calcGstBreakdown(taxableAmount, gstPct = 18) {
  const taxablePaise = toPaise(taxableAmount);
  const gstPaise = Math.round(taxablePaise * (Number(gstPct || 0) / 100));
  return { taxable: fromPaise(taxablePaise), gst: fromPaise(gstPaise), cgst: fromPaise(Math.round(gstPaise / 2)), sgst: fromPaise(gstPaise - Math.round(gstPaise / 2)), total: fromPaise(taxablePaise + gstPaise) };
}
export function money(n) { return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
export function todayISO() { return new Date().toISOString().slice(0, 10); }
export function showToast(message, type = 'info') {
  let stack = document.getElementById('toastStack');
  if (!stack) { stack = document.createElement('div'); stack.id = 'toastStack'; stack.className = 'toast-stack'; stack.setAttribute('aria-live', 'polite'); document.body.appendChild(stack); }
  const t = document.createElement('div'); t.className = `toast ${type}`; t.textContent = message; stack.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(20px)'; t.style.transition = '0.25s'; setTimeout(() => t.remove(), 260); }, 3400);
}
function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCSV(filename, headers, rows) {
  const safeCell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [headers.map(safeCell).join(','), ...rows.map((r) => r.map(safeCell).join(','))];
  triggerDownload(filename.endsWith('.csv') ? filename : `${filename}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
}
export function exportExcel(filename, sheetName, headers, rows) {
  const cellXml = (val, isNum = false) => `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${esc(val)}</Data></Cell>`;
  const headerRow = `<Row>${headers.map((h) => cellXml(h)).join('')}</Row>`;
  const dataRows = rows.map((r) => `<Row>${r.map((v) => cellXml(v, typeof v === 'number' && Number.isFinite(v))).join('')}</Row>`).join('');
  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${esc(sheetName.slice(0, 30))}"><Table>${headerRow}${dataRows}</Table></Worksheet></Workbook>`;
  triggerDownload(filename.endsWith('.xls') ? filename : `${filename}.xls`, xml, 'application/vnd.ms-excel');
}
export function printDocument(title, htmlBody) {
  const win = window.open('', '_blank');
  if (!win) { showToast('Allow popups to print or save PDF.', 'warning'); return; }
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Inter,Arial,sans-serif;padding:28px;color:#111;line-height:1.5}h1,h2{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #d4d4d8;padding:8px 10px;text-align:left;font-size:13px}th{background:#f4f4f5}.meta{color:#52525b;font-size:13px;margin-bottom:16px}@media print{button{display:none}}</style></head><body><button onclick="window.print()" style="float:right;padding:8px 14px;background:#101411;color:#b5f65b;border:0;border-radius:6px;font-weight:700;cursor:pointer">Print / Save PDF</button>${htmlBody}</body></html>`);
  win.document.close();
}
export function generateQRSvg(payload, size = 128) {
  const str = String(payload || 'GYM360'), n = 21;
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) { hash ^= str.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  const cells = [], isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const finderVal = (r, c) => { const lr = r < 7 ? r : r - (n - 7), lc = c < 7 ? c : c - (n - 7); return lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4); };
  let seed = hash >>> 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    let on = isFinder(r, c) ? finderVal(r, c) : (((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) & 1) === 1);
    if (on) cells.push(`<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#101411"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2} ${n + 2}" width="${size}" height="${size}" style="background:#fff;border-radius:10px;padding:4px" role="img" aria-label="QR Code for ${esc(str)}">${cells.join('')}</svg>`;
}
export function generateBarcodeSvg(code, width = 180, height = 44) {
  const str = String(code || 'SKU000');
  let x = 4; const bars = [];
  for (let i = 0; i < str.length; i++) {
    const v = str.charCodeAt(i), widths = [(v % 3) + 1, ((v >> 2) % 2) + 1, ((v >> 4) % 3) + 1, 1];
    widths.forEach((w, idx) => { if (idx % 2 === 0 && x + w < width - 4) bars.push(`<rect x="${x}" y="4" width="${w}" height="${height - 16}" fill="#101411"/>`); x += w + 1; });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="background:#fff;border-radius:6px">${bars.join('')}<text x="${width / 2}" y="${height - 2}" text-anchor="middle" font-size="9" font-family="monospace" fill="#101411">${esc(str)}</text></svg>`;
}
