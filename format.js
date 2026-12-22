
export const money = value => {
  const number = Number(value);

  return `${(Number.isFinite(number) ? number : 0).toLocaleString(
    'ar-EG',
    {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }
  )} ج.م`;
};

export const safeText = value =>
  String(value ?? '').replace(/[<>&"']/g, ch => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
