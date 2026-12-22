export const money = value =>
  `${Number(value || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج.م`;

export const safeText = value => String(value ?? '').replace(/[<>&"]/g, ch => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;'
}[ch]));
