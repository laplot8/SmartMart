export interface PrintReceiptItem {
  name: string;
  quantity: number;
  price: number;
  lineTotal: number;
  color?: string;
}

export interface PrintReceiptDiscount {
  label: string;
  amount: number;
}

export interface PrintReceiptData {
  storeName?: string;
  orderId: string;
  date: string;
  time: string;
  customerName?: string;
  paymentMethod?: string;
  orderType?: string;
  items: PrintReceiptItem[];
  subtotal: number;
  discounts?: PrintReceiptDiscount[];
  grandTotal: number;

  cancelled?: boolean;

  cancelledDate?: string;
  cancelledTime?: string;
}

import { formatPrice } from './format';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: 'Cash on Delivery',
  card: 'Card Payment',
};

export const getPaymentMethodLabel = (method?: string): string =>
  method ? PAYMENT_METHOD_LABELS[method] || method : '—';

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];


const formatGeneratedOn = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  let hours = date.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${pad(
    hours,
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${ampm}`;
};


export const buildReceiptHtml = (data: PrintReceiptData): string => {
  const storeName = data.storeName ?? 'SmartMart';
  const discounts = data.discounts ?? [];

  const itemsHtml = data.items
    .map(item => {
      const qtyPrice = `${item.quantity} x ${formatPrice(item.price)}`;
      return `
        <div class="row">
          <div class="item">
            <div class="name">${escapeHtml(item.color ? `${item.name} (${item.color})` : item.name)}</div>
            <div class="sub">${qtyPrice}</div>
          </div>
          <div class="amount">${formatPrice(item.lineTotal)}</div>
        </div>`;
    })
    .join('');

  const discountsHtml = discounts
    .map(
      d => `
        <div class="row total">
          <div class="label">${escapeHtml(d.label)}</div>
          <div class="value">- ${formatPrice(d.amount)}</div>
        </div>`,
    )
    .join('');

  const watermarkHtml = data.cancelled
    ? `
      <div class="watermark">
        <div class="watermarkStamp">
          <div class="watermarkText">CANCELLED</div>
        </div>
      </div>`
    : '';

  const cancelledNoticeHtml =
    data.cancelled && (data.cancelledDate || data.cancelledTime)
      ? `
        <div class="cancelledNotice">Cancelled on: ${escapeHtml(
          data.cancelledDate || '',
        )}${
          data.cancelledTime ? ` at ${escapeHtml(data.cancelledTime)}` : ''
        }</div>`
      : '';

  
  
  
  
  const generatedOn = formatGeneratedOn(new Date());

  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(storeName)} Receipt</title>
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: 'Courier New', Courier, monospace;
        background: #fff;
        color: #111;
        margin: 0;
        padding: 24px 12px;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .receipt {
        position: relative;
        overflow: hidden;
        max-width: 360px;
        margin: 0 auto;
        background: #fff;
        padding: 24px 20px;
      }
      .center { text-align: center; }
      .store { font-size: 20px; font-weight: 700; letter-spacing: 1px; }
      .tagline { font-size: 11px; color: #666; margin-top: 2px; }
      .cancelledNotice {
        text-align: center;
        color: #E74C3C;
        font-weight: 700;
        font-size: 13px;
        margin-top: 6px;
      }
      .watermark {
        position: absolute;
        top: 0; left: 0; right: 0; bottom: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      }
      .watermarkStamp {
        transform: rotate(-28deg);
        border: 4px solid rgba(231,76,60,0.55);
        border-radius: 12px;
        padding: 8px 24px;
      }
      .watermarkText {
        font-size: 46px;
        font-weight: 800;
        letter-spacing: 4px;
        color: rgba(231,76,60,0.65);
        white-space: nowrap;
      }
      .meta { font-size: 12px; margin-top: 10px; line-height: 1.5; }
      .rule {
        border: none;
        border-top: 1px dashed #bbb;
        margin: 14px 0;
      }
      .row { display: flex; justify-content: space-between; gap: 10px; margin: 8px 0; }
      .item { flex: 1; min-width: 0; }
      .name { font-size: 13px; font-weight: 700; word-break: break-word; }
      .sub { font-size: 11px; color: #555; margin-top: 2px; }
      .amount { font-size: 13px; font-weight: 700; white-space: nowrap; }
      .total { font-size: 13px; margin: 6px 0; }
      .label { color: #444; }
      .value { font-weight: 700; }
      .grand { font-size: 15px; font-weight: 700; margin-top: 4px; }
      .footer { margin-top: 18px; font-size: 11px; color: #777; }
      .generatedOn { text-align: center; font-size: 10px; color: #999; margin-top: 8px; }
      @page { margin: 0; }
    </style>
  </head>
  <body>
    <div class="receipt">
      <div class="center">
        <div class="store">${escapeHtml(storeName)}</div>
        <div class="tagline">Your Smart Shopping Destination</div>
        ${cancelledNoticeHtml}
      </div>
      <hr class="rule" />
      <div class="meta center">
        <div><strong>Order ID:</strong> ${escapeHtml(data.orderId)}</div>
        <div><strong>Date:</strong> ${escapeHtml(data.date)}</div>
        <div><strong>Time:</strong> ${escapeHtml(data.time)}</div>
        ${
          data.customerName
            ? `<div><strong>Customer:</strong> ${escapeHtml(data.customerName)}</div>`
            : ''
        }
        <div><strong>Payment Method:</strong> ${escapeHtml(getPaymentMethodLabel(data.paymentMethod))}</div>
        ${
          data.orderType
            ? `<div><strong>Order Type:</strong> ${escapeHtml(data.orderType)}</div>`
            : ''
        }
      </div>
      <hr class="rule" />
      ${itemsHtml}
      <hr class="rule" />
      <div class="row total">
        <div class="label">Subtotal</div>
        <div class="value">${formatPrice(data.subtotal)}</div>
      </div>
      ${discountsHtml}
      <div class="row grand">
        <div class="label">GRAND TOTAL</div>
        <div class="value">${formatPrice(data.grandTotal)}</div>
      </div>
      <hr class="rule" />
      <div class="generatedOn center">Generated on: ${generatedOn}</div>
      <div class="footer center">
        Thank you for shopping with us!<br />
        Powered by Technic Mentors
      </div>
      ${watermarkHtml}
    </div>
  </body>
</html>`;
};


export const buildReceiptData = (input: {
  orderId: string;
  date: string;
  time: string;
  customerName?: string;
  paymentMethod?: string;
  orderType?: string;
  products: Array<{ name: string; quantity: number; subtotal: number; color?: string }>;
  totalBill: number;
  // Pre-discount subtotal + the discount line(s) that got it down to
  // totalBill (grand total) — both optional so every existing caller that
  // only ever dealt with undiscounted orders keeps working unchanged.
  subtotal?: number;
  discounts?: PrintReceiptDiscount[];
  storeName?: string;
  cancelled?: boolean;
  cancelledDate?: string;
  cancelledTime?: string;
}): PrintReceiptData => {
  const items: PrintReceiptItem[] = input.products.map(p => ({
    name: p.name,
    quantity: p.quantity,
    price:
      p.quantity > 0
        ? Number((p.subtotal / p.quantity).toFixed(2))
        : p.subtotal,
    lineTotal: p.subtotal,
    color: p.color,
  }));
  return {
    storeName: input.storeName ?? 'SmartMart',
    orderId: input.orderId,
    date: input.date || '—',
    time: input.time || '—',
    customerName: input.customerName,
    paymentMethod: input.paymentMethod,
    orderType: input.orderType,
    items,
    subtotal: input.subtotal ?? input.totalBill,
    discounts: input.discounts ?? [],
    grandTotal: input.totalBill,
    cancelled: input.cancelled,
    cancelledDate: input.cancelledDate,
    cancelledTime: input.cancelledTime,
  };
};
