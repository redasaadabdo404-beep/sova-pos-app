import { Platform } from 'react-native';
import { money, safeText } from './format';

export function receiptHtml(order) {
  const rows = (order.items || []).map(item =>
    `<tr><td>${safeText(item.name)}</td><td>${Number(item.quantity || item.qty || 1)}</td><td>${money(Number(item.price || 0) * Number(item.quantity || item.qty || 1))}</td></tr>`
  ).join('');
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>
  body{font-family:Tahoma,Arial;padding:16px;color:#211c17}h2{text-align:center;color:#68704c}
  .sub{text-align:center;font-size:11px;color:#777}table{width:100%;border-collapse:collapse;margin-top:18px}
  td,th{padding:8px 3px;border-bottom:1px solid #ddd;text-align:right;font-size:12px}
  .total{font-size:18px;font-weight:bold;color:#68704c}.foot{text-align:center;margin-top:25px;font-size:11px}
  </style><h2>SOVA CAFE</h2><div class="sub">POINT OF SALE · YOUR MOMENT. YOUR TASTE.</div>
  <hr><p>رقم الفاتورة: ${safeText(order.order_number || '')}</p>
  <p>العميل: ${safeText(order.customer || 'عميل نقدي')}</p>
  <p>نوع الطلب: ${safeText(order.order_type || '')}</p>
  <table><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th></tr></thead><tbody>${rows}</tbody></table>
  <p>قبل الخصم: ${money(order.subtotal)}</p><p>الخصم: ${money(order.discount)}</p>
  <p class="total">الإجمالي: ${money(order.total)}</p><p>الدفع: ${safeText(order.method || 'نقدي')}</p>
  <div class="foot">شكراً لزيارتكم SOVA CAFE</div></html>`;
}

export async function printReceipt(order) {
  const html = receiptHtml(order);
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank', 'width=420,height=700');
    if (!w) throw new Error('اسمح بفتح النوافذ المنبثقة للطباعة');
    w.document.write(html); w.document.close(); w.focus(); w.print();
    return;
  }
  const Print = await import('expo-print');
  await Print.printAsync({ html });
}
