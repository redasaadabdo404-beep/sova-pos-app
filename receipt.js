
import { Platform } from 'react-native';
import { money, safeText } from './format';

export function receiptHtml(order = {}) {
  const items = Array.isArray(order.items) ? order.items : [];

  const rows = items.map(item => {
    const qty = Number(item.quantity || item.qty || 1);
    const price = Number(item.price || 0);

    return `
      <tr>
        <td class="item-name">${safeText(item.name || '')}</td>
        <td>${qty}</td>
        <td>${money(price * qty)}</td>
      </tr>
    `;
  }).join('');

  const date = order.created_at
    ? new Date(order.created_at).toLocaleString('ar-EG')
    : new Date().toLocaleString('ar-EG');

  const orderLocation =
    order.order_type === 'داخل الكافيه'
      ? `رقم الترابيزة: ${safeText(order.table_number || '-')}`
      : order.order_type === 'دليفري'
        ? `العنوان: ${safeText(order.address || '-')}`
        : 'تيك أواي';

  const subtotal = Number(
    order.subtotal ??
    items.reduce(
      (sum, item) =>
        sum + Number(item.price || 0) *
        Number(item.quantity || item.qty || 1),
      0
    )
  );

  const discount = Number(order.discount || 0);
  const total = Number(order.total ?? subtotal - discount);

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SOVA CAFE Receipt</title>
<style>
*{box-sizing:border-box}
@page{size:80mm auto;margin:3mm}
body{
  width:74mm;
  margin:0 auto;
  padding:8px;
  font-family:Tahoma,Arial,sans-serif;
  color:#211c17;
  font-size:12px;
}
.header{text-align:center;padding-bottom:10px}
.logo{
  width:48px;height:48px;
  margin:0 auto 8px;
  border:2px solid #b7955d;
  border-radius:12px;
  display:flex;align-items:center;
  justify-content:center;
  font-size:30px;font-weight:bold;
  color:#b7955d;
}
h2{margin:4px 0;font-size:22px;letter-spacing:2px}
.sub{font-size:10px;color:#777}
hr{border:0;border-top:1px dashed #aaa;margin:10px 0}
.info p{margin:5px 0;line-height:1.5}
table{width:100%;border-collapse:collapse;margin:12px 0}
th,td{
  padding:7px 3px;
  border-bottom:1px solid #ddd;
  text-align:right;
  font-size:11px;
}
th{background:#f4f0e8}
.item-name{max-width:32mm;overflow-wrap:anywhere}
.sum{
  display:flex;
  justify-content:space-between;
  margin:7px 0;
}
.total{
  border-top:1px solid #777;
  padding-top:10px;
  font-size:17px;
  font-weight:bold;
  color:#68704c;
}
.foot{text-align:center;margin-top:20px;line-height:1.8}
.thanks{font-weight:bold;color:#68704c;font-size:14px}
@media print{
  body{width:74mm}
  button{display:none}
}
</style>
</head>
<body>

<div class="header">
  <div class="logo">S</div>
  <h2>SOVA CAFE</h2>
  <div class="sub">CAFE & LOUNGE</div>
  <div class="sub">YOUR MOMENT. YOUR TASTE.</div>
</div>

<hr>

<div class="info">
  <p>رقم الفاتورة: ${safeText(order.order_number || order.id || '-')}</p>
  <p>التاريخ: ${safeText(date)}</p>
  <p>العميل: ${safeText(order.customer || 'عميل نقدي')}</p>
  <p>الهاتف: ${safeText(order.phone || '-')}</p>
  <p>نوع الطلب: ${safeText(order.order_type || '-')}</p>
  <p>${orderLocation}</p>
</div>

<hr>

<table>
<thead>
<tr>
<th>الصنف</th>
<th>الكمية</th>
<th>الإجمالي</th>
</tr>
</thead>
<tbody>
${rows}
</tbody>
</table>

<hr>

<div class="sum">
<span>قبل الخصم</span>
<strong>${money(subtotal)}</strong>
</div>

<div class="sum">
<span>الخصم</span>
<strong>${money(discount)}</strong>
</div>

<div class="sum total">
<span>الصافي</span>
<strong>${money(total)}</strong>
</div>

<div class="sum">
<span>طريقة الدفع</span>
<strong>${safeText(order.method || 'نقدي')}</strong>
</div>

<hr>

<div class="foot">
  <div class="thanks">شكراً لزيارتكم SOVA CAFE</div>
  <div>نتمنى لكم يوماً سعيداً</div>
  <div class="sub">YOUR MOMENT. YOUR TASTE.</div>
</div>

</body>
</html>`;
}

export async function printReceipt(order) {
  const html = receiptHtml(order);

  if (Platform.OS === 'web') {
    const w = window.open(
      '',
      '_blank',
      'width=420,height=700'
    );

    if (!w) {
      throw new Error('اسمح بفتح النوافذ المنبثقة للطباعة');
    }

    w.document.open();
    w.document.write(html);
    w.document.close();

    await new Promise(resolve => {
      w.onload = resolve;
      setTimeout(resolve, 500);
    });

    w.focus();
    w.print();
    return;
  }

  const Print = await import('expo-print');
  await Print.printAsync({ html });
}
