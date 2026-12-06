/* વેપાર હિસાબ – frontend (connects to the Apps Script API) */
'use strict';
{
/* ================= CONFIG & STATE ================= */
const CFG = window.APP_CONFIG || {};
const qs = new URLSearchParams(location.search);
const LSget = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const LSset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
if (qs.get('api')) LSset('vh_api', qs.get('api'));
const API = CFG.API_URL || LSget('vh_api', '');
let SESSION = LSget('vh_session', null);
let STATUS = null, BOOT = null, STALE = false, BUSY = 0;
let PR = [], PRALL = [], CU = [], CUALL = [], SU = [], SUALL = [], ACCT = {}, EXC = [], CB = [], CO = {}, USERS = {}, SET = {};
let D = null, TODAY = '', FY0 = '', FYL = '';
const MODES = ['રોકડ', 'UPI', 'બેંક ટ્રાન્સફર', 'ચેક', 'અન્ય'];
const MON = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઑગસ્ટ', 'સપ્ટેમ્બર', 'ઑક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'];
const UNITS = ['ડબ્બો', 'બોરી', 'બેગ', 'પેકેટ', 'બોક્સ', 'કાર્ટન', 'કિ.ગ્રા.', 'લિટર', 'નંગ', 'ડઝન'];

/* ================= HELPERS ================= */
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
const fm = (n, d = 2) => '₹' + (+n || 0).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
const f0 = n => fm(n, 0);
const nq = n => (+n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dd = s => s ? s.slice(8, 10) + '-' + s.slice(5, 7) + '-' + s.slice(0, 4) : '';
const addD = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const localToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'k' + Date.now() + Math.random().toString(16).slice(2));
const P = id => PRALL.find(p => p.id === id) || { id, name: '(કાઢેલ માલ)', unit: '', gst: 0, sell: 0, buy: 0, min: 0 };
const C = id => CUALL.find(c => c.id === id) || { id, name: '(ગ્રાહક)', city: '', mob: '', addr: '', lim: 0, ob: 0 };
const S = id => SUALL.find(s => s.id === id) || { id, name: '(સપ્લાયર)', city: '', mob: '', addr: '', person: '', gstin: '', terms: 0, ob: 0 };
const accName = c => ACCT[c] ? ACCT[c].n : c;
const ic = n => `<i data-lucide="${n}"></i>`;
const W = ('|એક|બે|ત્રણ|ચાર|પાંચ|છ|સાત|આઠ|નવ|દસ|અગિયાર|બાર|તેર|ચૌદ|પંદર|સોળ|સત્તર|અઢાર|ઓગણીસ|વીસ|એકવીસ|બાવીસ|ત્રેવીસ|ચોવીસ|પચ્ચીસ|છવ્વીસ|સત્તાવીસ|અઠ્ઠાવીસ|ઓગણત્રીસ|ત્રીસ|એકત્રીસ|બત્રીસ|તેત્રીસ|ચોત્રીસ|પાંત્રીસ|છત્રીસ|સાડત્રીસ|આડત્રીસ|ઓગણચાલીસ|ચાલીસ|એકતાલીસ|બેતાલીસ|તેતાલીસ|ચુંમાલીસ|પિસ્તાલીસ|છેતાલીસ|સુડતાલીસ|અડતાલીસ|ઓગણપચાસ|પચાસ|એકાવન|બાવન|ત્રેપન|ચોપન|પંચાવન|છપ્પન|સત્તાવન|અઠ્ઠાવન|ઓગણસાઠ|સાઠ|એકસઠ|બાસઠ|ત્રેસઠ|ચોસઠ|પાંસઠ|છાસઠ|સડસઠ|અડસઠ|ઓગણસિત્તેર|સિત્તેર|એકોતેર|બોતેર|તોતેર|ચુમોતેર|પંચોતેર|છોતેર|સિત્યોતેર|ઇઠ્યોતેર|ઓગણએંસી|એંસી|એક્યાસી|બ્યાસી|ત્યાસી|ચોર્યાસી|પંચાસી|છ્યાસી|સિત્યાસી|ઇઠ્યાસી|નેવ્યાસી|નેવું|એકાણું|બાણું|ત્રાણું|ચોરાણું|પંચાણું|છન્નું|સત્તાણું|અઠ્ઠાણું|નવ્વાણું').split('|');
function gw(n) { n = Math.floor(n); if (!n) return 'શૂન્ય'; const o = []; const cr = Math.floor(n / 1e7); n %= 1e7; const l = Math.floor(n / 1e5); n %= 1e5; const t = Math.floor(n / 1e3); n %= 1e3; const h = Math.floor(n / 100); n %= 100;
  if (cr) o.push(gw(cr) + ' કરોડ'); if (l) o.push(W[l] + ' લાખ'); if (t) o.push(W[t] + ' હજાર'); if (h) o.push(h === 2 ? 'બસો' : (h === 1 ? 'એકસો' : W[h] + 'સો')); if (n) o.push(W[n]); return o.join(' '); }
const inWords = a => { a = Math.abs(a); const p = Math.round((a - Math.floor(a)) * 100); return 'રૂપિયા ' + gw(a) + (p ? ' અને ' + gw(p) + ' પૈસા' : '') + ' પૂરા'; };
const X = t => t && t.c ? t.r.map(r => { const o = {}; t.c.forEach((k, i) => o[k] = r[i]); return o; }) : (t || []);

/* ================= API ================= */
async function api(action, data, key) {
  if (!API) { const x = new Error('API સરનામું ગોઠવાયું નથી (config.js)'); x.cfg = true; throw x; }
  let res;
  try { res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, data: data || {}, token: SESSION && SESSION.token, key }), redirect: 'follow' }); }
  catch (e) { const x = new Error('ઇન્ટરનેટ કનેક્શન નથી'); x.net = true; throw x; }
  let j;
  try { j = await res.json(); } catch (e) { const x = new Error('સર્વરનો જવાબ મળ્યો નથી – ફરી પ્રયાસ કરો'); x.net = true; throw x; }
  if (!j.ok) { const x = new Error(j.error || 'અજાણી ભૂલ'); x.code = j.code; if (j.code === 'AUTH') { SESSION = null; LSset('vh_session', null); } throw x; }
  return j.data;
}
const QUEUE = () => LSget('vh_queue', []);
function queuePush(item) { const q = QUEUE(); q.push(item); LSset('vh_queue', q); }
async function mutate(action, data, label) {
  const key = uuid();
  if (!navigator.onLine) { queuePush({ key, action, data, label, ts: new Date().toISOString() }); toast('ઇન્ટરનેટ નથી – “' + label + '” આ ફોનમાં બાકી-સિંક તરીકે રાખ્યું છે. હજુ સર્વર પર સેવ થયું નથી.', 1); render(); return null; }
  busy(1);
  try { const r = await api(action, data, key); await reload(true); return r; }
  catch (e) {
    if (e.net) { queuePush({ key, action, data, label, ts: new Date().toISOString() }); toast('કનેક્શન તૂટ્યું – એન્ટ્રી બાકી-સિંકમાં છે. સિંક થતાં સર્વર નક્કી કરશે (ડુપ્લિકેટ નહીં બને).', 1); render(); return null; }
    throw e;
  } finally { busy(-1); }
}
let FLUSHING = false;
async function flush(manual) {
  if (FLUSHING || !navigator.onLine || !SESSION) return;
  const q = QUEUE(); if (!q.length) { if (manual) toast('બાકી એન્ટ્રી નથી'); return; }
  FLUSHING = true; busy(1); let ok = 0;
  try {
    for (const it of q) {
      try { await api(it.action, it.data, it.key); ok++; LSset('vh_queue', QUEUE().filter(x => x.key !== it.key)); }
      catch (e) {
        if (e.net) break;
        const f = LSget('vh_failed', []); f.push({ ...it, error: e.message }); LSset('vh_failed', f);
        LSset('vh_queue', QUEUE().filter(x => x.key !== it.key));
      }
    }
    if (ok) toast(ok + ' બાકી એન્ટ્રી સર્વર પર સેવ થઈ');
    if (LSget('vh_failed', []).length) toast('કેટલીક બાકી એન્ટ્રી સેવ ન થઈ – સિંક બટન દબાવી કારણ જુઓ', 1);
    await reload(true);
  } finally { FLUSHING = false; busy(-1); }
}
async function reload(quiet) {
  const b = await api('bootstrap');
  for (const k in b) if (b[k] && b[k].c) b[k] = X(b[k]);
  BOOT = b; STALE = false;
  LSset('vh_masters', { today: b.today, fy: b.fy, me: b.me, settings: b.settings, series: b.series, users: b.users, accounts: b.accounts, products: b.products, customers: b.customers, suppliers: b.suppliers, expenseCategories: b.expenseCategories, at: new Date().toISOString() });
  build(b);
  if (!quiet) render(); else render();
}
function busy(d) { BUSY = Math.max(0, BUSY + d); const el = document.getElementById('busy'); if (el) el.classList.toggle('on', BUSY > 0); }

/* ================= BUILD LOCAL MODEL ================= */
const MOVE_T = { OPENING: 'શરૂઆતનો સ્ટોક', PURCHASE: 'ખરીદી', SALE: 'વેચાણ', PURCHASE_RETURN: 'ખરીદી પરત', SALES_RETURN: 'વેચાણ પરત', ADJUSTMENT: 'ગોઠવણ' };
const SRC_T = { SALE: 'વેચાણ', PURCHASE: 'ખરીદી', RECEIPT: 'મળેલ પેમેન્ટ', PAYMENT: 'ચૂકવેલ પેમેન્ટ', EXPENSE: 'ખર્ચ', TRANSFER: 'ટ્રાન્સફર', SALES_RETURN: 'વેચાણ પરત', PURCHASE_RETURN: 'ખરીદી પરત', ADJUSTMENT: 'સ્ટોક ગોઠવણ', OPENING: 'શરૂઆતની બાકી' };
const TYPE_MAP = { ASSET: 'A', LIABILITY: 'L', EQUITY: 'C', INCOME: 'I', EXPENSE: 'X' };
function build(b) {
  TODAY = b.today || localToday(); SET = b.settings || {}; FY0 = SET.fy_start || TODAY.slice(0, 4) + '-04-01'; FYL = b.fy || '';
  CO = { name: SET.company_name || '', addr: SET.address || '', mob: SET.mobile || '', email: SET.email || '', bank: SET.bank_details || '', upi: SET.upi_id || '', logo: SET.logo_data || '', footer: SET.invoice_footer || '' };
  USERS = {}; (b.users || []).forEach(u => USERS[u.user_id] = { id: u.user_id, name: u.display_name, uname: u.username, r: u.role, role: u.role === 'ADMIN' ? 'એડમિન / માલિક' : 'સ્ટાફ / ઓપરેટર', ini: (u.display_name || '?').slice(0, 1), last: u.last_login_at });
  USERS.system = { name: 'સિસ્ટમ', role: '', ini: 'સ' }; USERS.setup = USERS.system;
  ACCT = {}; (X(b.accounts)).forEach(a => ACCT[a.account_id] = { n: a.name, t: TYPE_MAP[a.type] || 'A', cb: a.is_cash_bank, sub: a.sub_type, op: a.opening_balance, bal: a.balance, active: a.active, bank: a.bank_name, accno: a.account_no_masked });
  CB = Object.keys(ACCT).filter(k => ACCT[k].cb && ACCT[k].active).sort().map(k => ({ c: k, n: ACCT[k].n, k: ACCT[k].sub === 'CASH' ? 'cash' : 'bank' }));
  EXC = X(b.expenseCategories).filter(c => c.active).map(c => [c.account_id, c.name, c.category_id]);
  PRALL = X(b.products).map(p => ({ id: p.product_id, code: p.sku, name: p.name, cat: p.category, unit: p.unit, hsn: p.hsn, gst: p.purchase_gst_rate, buy: p.purchase_price, sell: p.selling_price, min: p.min_stock, oq: p.opening_qty, orate: p.opening_rate, status: p.status, qty: p.current_qty, val: p.stock_value, last: p.last_cost }));
  PR = PRALL.filter(p => p.status === 'ACTIVE');
  CUALL = X(b.customers).map(c => ({ id: c.customer_id, name: c.name, city: c.city, mob: c.mobile, addr: c.address, state: c.state, gstin: c.gstin, lim: c.credit_limit, ob: c.opening_balance, bal: c.balance, notes: c.notes, status: c.status }));
  CU = CUALL.filter(c => c.status === 'ACTIVE');
  SUALL = X(b.suppliers).map(s => ({ id: s.supplier_id, name: s.name, city: s.city, mob: s.mobile, addr: s.address, person: s.contact_person, gstin: s.gstin, terms: s.credit_days, ob: s.opening_balance, bal: s.balance, notes: s.notes, status: s.status }));
  SU = SUALL.filter(s => s.status === 'ACTIVE');
  D = { sales: [], pur: [], rcpt: [], rcptAll: [], pay: [], payAll: [], exp: [], expAll: [], trf: [], sret: [], pret: [], adj: [], jr: [], stk: [], audit: [], prod: {}, bal: {}, cust: {}, sup: {}, series: b.series || {}, corr: X(b.corrections), byId: {}, no: {} };
  PRALL.forEach(p => D.prod[p.id] = { qty: p.qty, val: p.val, last: p.last });
  Object.keys(ACCT).forEach(k => D.bal[k] = ACCT[k].bal);
  CUALL.forEach(c => D.cust[c.id] = c.bal); SUALL.forEach(s => D.sup[s.id] = s.bal);
  const si = {}; X(b.salesItems).forEach(i => (si[i.sale_id] = si[i.sale_id] || []).push({ id: i.sale_item_id, pid: i.product_id, pname: i.product_name_snap, unit: i.unit, qty: i.qty, rate: i.rate, disc: i.discount_pct, dAmt: i.discount_amount, net: i.net_amount, cost: i.cost_rate }));
  X(b.sales).forEach(s => { const o = { id: s.sale_id, no: s.invoice_no, date: s.invoice_date, cust: s.customer_id, cname: s.customer_name_snap, caddr: s.customer_address_snap, items: si[s.sale_id] || [], sub: s.gross_amount, disc: s.discount_amount, ro: s.round_off, total: s.total_amount, paid: s.amount_received, ret: s.returns_credit, dueS: s.balance_due, cogs: s.cogs_amount, ob: s.doc_type === 'OPENING', notes: s.notes, user: s.created_by, cancel: s.status === 'CANCELLED' ? { date: (s.cancelled_at || '').slice(0, 10), reason: s.cancel_reason, user: s.cancelled_by } : null }; D.sales.push(o); D.byId[o.id] = o; D.no[o.id] = o.ob ? 'શરૂઆતની બાકી' : o.no; });
  const pi = {}; X(b.purchaseItems).forEach(i => (pi[i.purchase_id] = pi[i.purchase_id] || []).push({ id: i.purchase_item_id, pid: i.product_id, qty: i.qty, rate: i.rate, disc: i.discount_pct, basic: i.basic_amount, gst: i.gst_rate, gAmt: i.gst_amount, fs: i.freight_share, landed: i.landed_amount, avgAfter: i.avg_cost_after }));
  X(b.purchases).forEach(p => { const o = { id: p.purchase_id, no: p.purchase_no, date: p.entry_date, sup: p.supplier_id, supInv: p.supplier_invoice_no, supDate: p.supplier_invoice_date, gstin: p.supplier_gstin_snap, items: pi[p.purchase_id] || [], basic: p.basic_amount, gstAmt: p.gst_on_bill, freight: p.freight_other, ro: p.round_off, total: p.total_amount, paid: p.amount_paid, ret: p.returns_debit, dueS: p.balance_due, ob: p.doc_type === 'OPENING', notes: p.notes, cancel: p.status === 'CANCELLED' ? { reason: p.cancel_reason } : null }; D.pur.push(o); D.byId[o.id] = o; D.no[o.id] = o.ob ? 'શરૂઆતની બાકી' : o.no; });
  X(b.payments).forEach(p => { const o = { id: p.payment_id, no: p.voucher_no, date: p.payment_date, amt: p.amount, mode: p.mode, acct: p.cash_bank_account_id, ref: p.reference_no, againstId: p.against_doc, notes: p.notes, cancel: p.status === 'CANCELLED' ? { reason: p.cancel_reason } : null, dir: p.direction };
    if (p.direction === 'IN') { o.cust = p.party_id; D.rcptAll.push(o); if (!o.cancel) D.rcpt.push(o); } else { o.sup = p.party_id; D.payAll.push(o); if (!o.cancel) D.pay.push(o); }
    D.byId[o.id] = o; D.no[o.id] = o.no; });
  X(b.payments).length; // keep order
  X(b.expenses).forEach(e => { const o = { id: e.expense_id, no: e.expense_no, date: e.expense_date, catId: e.category_id, cat: (EXC.find(x => x[2] === e.category_id) || [])[0] || '', desc: e.description, amt: e.amount, gst: e.gst_amount, mode: e.mode, acct: e.cash_bank_account_id, ref: e.reference_no, vendor: e.vendor_name, cancel: e.status === 'CANCELLED' ? { reason: e.cancel_reason } : null }; D.expAll.push(o); if (!o.cancel) D.exp.push(o); D.byId[o.id] = o; D.no[o.id] = o.no; });
  X(b.transfers).forEach(t => { const o = { id: t.transfer_id, no: t.transfer_no, date: t.transfer_date, from: t.from_account_id, to: t.to_account_id, amt: t.amount, note: t.notes, cancel: t.status === 'CANCELLED' }; if (!o.cancel) D.trf.push(o); D.byId[o.id] = o; D.no[o.id] = o.no; });
  const sri = {}; X(b.salesReturnItems).forEach(i => (sri[i.return_id] = sri[i.return_id] || []).push({ pid: i.product_id, lineId: i.sale_item_id, qty: i.qty, rate: i.rate, amt: i.amount }));
  X(b.salesReturns).forEach(r => { const s = D.byId[r.sale_id]; const o = { id: r.return_id, no: r.return_no, date: r.return_date, saleId: r.sale_id, inv: s ? s.no : '', cust: r.customer_id, restock: r.goods_received, reason: r.reason, total: r.total_credit, items: sri[r.return_id] || [] }; D.sret.push(o); D.byId[o.id] = o; D.no[o.id] = o.no; });
  const pri = {}; X(b.purchaseReturnItems).forEach(i => (pri[i.return_id] = pri[i.return_id] || []).push({ pid: i.product_id, lineId: i.purchase_item_id, qty: i.qty, amt: i.amount }));
  X(b.purchaseReturns).forEach(r => { const p = D.byId[r.purchase_id]; const o = { id: r.return_id, no: r.return_no, date: r.return_date, purId: r.purchase_id, pur: p ? p.no : '', sup: r.supplier_id, reason: r.reason, total: r.total_debit, items: pri[r.return_id] || [] }; D.pret.push(o); D.byId[o.id] = o; D.no[o.id] = o.no; });
  X(b.adjustments).forEach(a => { const o = { id: a.adj_id, no: a.adj_no, date: a.adj_date, pid: a.product_id, qty: a.qty_change, val: a.value, reason: a.reason }; D.adj.push(o); D.byId[o.id] = o; D.no[o.id] = o.no; });
  PRALL.forEach(p => { if (!D.no[p.id]) D.no[p.id] = 'શરૂઆત'; });
  X(b.stock).forEach(m => { const qin = m.qty_in, qout = m.qty_out; let t = MOVE_T[m.move_type] || m.move_type; if (m.move_type === 'REVERSAL') t = m.source_doc_type === 'PURCHASE' ? 'ખરીદી રદ' : 'બિલ રદ';
    D.stk.push({ date: m.move_date, pid: m.product_id, ref: D.no[m.source_doc_id] || '', docId: m.source_doc_id, type: t, qin, qout, dv: m.value_change, rate: (qin || qout) ? Math.abs(m.value_change) / (qin || qout) : 0, bq: m.balance_qty, bv: m.balance_value }); });
  const lines = {}; X(b.journalItems).forEach(i => (lines[i.journal_id] = lines[i.journal_id] || []).push({ a: i.account_id, dr: i.debit, cr: i.credit, c: i.party_type === 'C' ? i.party_id : '', s: i.party_type === 'S' ? i.party_id : '' }));
  X(b.journal).forEach(j => { let t = SRC_T[j.source_doc_type] || j.source_doc_type; if (j.is_reversal) t = 'રદ (રિવર્સલ)'; else if (/^વેચેલ માલની પડતર/.test(j.narration)) t = 'વેચાણ પડતર'; else if (/^પરત માલ/.test(j.narration)) t = 'પરત માલ સ્ટોકમાં';
    D.jr.push({ id: j.journal_id, date: j.journal_date, ref: j.doc_no, docId: j.source_doc_id, type: t, narr: j.narration, lines: lines[j.journal_id] || [] }); });
  (b.audit || []).forEach(a => { let det = a.reason || ''; if (!det && a.after_json) { try { const o = JSON.parse(a.after_json); det = Object.entries(o).map(([k, v]) => v).filter(v => v !== '' && v != null).join(' · '); } catch (e) {} } D.audit.push({ ts: a.ts, user: a.user_id, action: a.action, ref: a.doc_no || '', detail: det }); });
}
function buildOffline() { const m = LSget('vh_masters', null); if (!m) return false; build({ ...m, sales: [], purchases: [], payments: [], expenses: [], transfers: [], salesReturns: [], purchaseReturns: [], adjustments: [], stock: [], journal: [], journalItems: [], salesItems: [], purchaseItems: [], salesReturnItems: [], purchaseReturnItems: [], corrections: [] }); STALE = true; return true; }

const avg = pid => { const p = D.prod[pid]; return p && p.qty > 0 ? p.val / p.qty : (p ? p.last : 0); };
const due = d => d.cancel ? 0 : r2(d.dueS);
const stat = d => d.cancel ? 'રદ' : due(d) <= 0.5 ? 'ચૂકવેલ' : (d.paid || d.ret) ? 'આંશિક' : 'બાકી';
const peekNo = k => k + '/' + FYL + '/' + String((D.series[k] || 0) + 1).padStart(4, '0');
const acForMode = m => m === 'રોકડ' ? ((CB.find(c => c.k === 'cash') || CB[0] || {}).c) : ((CB.find(c => c.k === 'bank') || CB[0] || {}).c);
const allowNeg = () => SET.allow_negative_stock === 'TRUE';

/* ================= QUERIES ================= */
function balBetween(f, t) { const b = {}; D.jr.forEach(j => { if (j.date < f || j.date > t) return; j.lines.forEach(l => b[l.a] = r2((b[l.a] || 0) + l.dr - l.cr)); }); return b; }
function pnl(f, t) { const b = balBetween(f, t); const sales = -(b['4000'] || 0), ret = b['4010'] || 0, cogs = b['5000'] || 0; const gp = r2(sales - ret - cogs);
  const ex = Object.keys(ACCT).filter(k => ACCT[k].t === 'X' && k !== '5000').map(k => ({ a: k, v: b[k] || 0 })).filter(x => x.v); const te = r2(ex.reduce((a, x) => a + x.v, 0)); return { sales, ret, cogs, gp, ex, te, np: r2(gp - te) }; }
const inR = (d, [f, t]) => d >= f && d <= t;
const live = a => a.filter(x => !x.ob);
function range() { const p = U.period; return p === 'today' ? [TODAY, TODAY] : p === 'month' ? [TODAY.slice(0, 8) + '01', TODAY] : p === 'fy' ? [FY0, TODAY] : [U.from, U.to]; }

/* ================= UI STATE ================= */
const U = { role: 'admin', view: 'dash', period: 'month', from: '', to: '', arg: null, tab: {}, q: {}, lim: {}, sort: {} };
const $ = s => document.querySelector(s);
const NAV = [
  ['g', 'મુખ્ય'], ['dash', 'ડેશબોર્ડ', 'layout-dashboard'],
  ['g', 'વ્યવહાર'], ['sales', 'વેચાણ બિલ', 'receipt'], ['pur', 'ખરીદી', 'shopping-cart'], ['pay', 'પેમેન્ટ', 'wallet'], ['exp', 'ખર્ચ', 'banknote'], ['ret', 'પરત માલ', 'undo-2'],
  ['g', 'ખાતાં'], ['cust', 'ગ્રાહકો', 'users'], ['sup', 'સપ્લાયર', 'truck'], ['bank', 'રોકડ અને બેંક', 'landmark'],
  ['g', 'માલ'], ['prod', 'પ્રોડક્ટ્સ', 'package'], ['stock', 'સ્ટોક', 'boxes'],
  ['g', 'હિસાબ અને રિપોર્ટ'], ['acct', 'હિસાબી ચોપડા', 'book-open'], ['rep', 'રિપોર્ટ્સ', 'file-text'],
  ['g', 'વહીવટ'], ['set', 'સેટિંગ્સ', 'settings'], ['aud', 'ઓડિટ લોગ', 'shield-check']];
const ADMIN_ONLY = new Set(['acct', 'aud']);
const TITLE = { dash: 'ડેશબોર્ડ', sales: 'વેચાણ બિલ', saleNew: 'નવું વેચાણ બિલ', inv: 'બિલ', pur: 'ખરીદી', purNew: 'નવી ખરીદી', purView: 'ખરીદી વિગત', pay: 'પેમેન્ટ', exp: 'ખર્ચ', ret: 'પરત માલ', cust: 'ગ્રાહકો', custD: 'ગ્રાહક ખાતું', sup: 'સપ્લાયર', supD: 'સપ્લાયર ખાતું', bank: 'રોકડ અને બેંક', prod: 'પ્રોડક્ટ્સ', stock: 'સ્ટોક', stockD: 'સ્ટોક ખાતાવહી', acct: 'હિસાબી ચોપડા', rep: 'રિપોર્ટ્સ', repV: 'રિપોર્ટ', set: 'સેટિંગ્સ', aud: 'ઓડિટ લોગ' };
const PARENT = { saleNew: 'sales', inv: 'sales', purNew: 'pur', purView: 'pur', custD: 'cust', supD: 'sup', stockD: 'stock', repV: 'rep' };
const isAdmin = () => U.role === 'admin';
function go(v, arg) {
  if (ADMIN_ONLY.has(v) && !isAdmin()) { toast('આ વિભાગ ફક્ત એડમિન માટે છે', 1); return; }
  if (v === 'repV') delete U.q.rp;
  mclose(); U.view = v; U.arg = arg; closeSb();
  try { history.replaceState(null, '', '#' + v + (arg ? '-' + encodeURIComponent(arg) : '')); } catch (e) {}
  render(); $('#view').scrollTop = 0;
}
function toast(m, e) { const t = $('#toast'); t.className = 'toast on' + (e ? ' e' : ''); t.innerHTML = (e ? ic('triangle-alert') : ic('circle-check')) + '<span>' + esc(m) + '</span>'; icons(); clearTimeout(t._h); t._h = setTimeout(() => t.className = 'toast' + (e ? ' e' : ''), e ? 6000 : 3200); }
function icons() { if (window.lucide) try { lucide.createIcons({ attrs: { 'stroke-width': 1.9 } }); } catch (e) {} }
function closeSb() { $('#sb').classList.remove('open'); $('#scrim').classList.remove('on'); }
function logoSvg(s) { return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 19V9l8-5 8 5v10"/><path d="M9 19v-6h6v6"/><path d="M4 19h16"/></svg>`; }
const logoBox = (sz, s2) => CO.logo ? `<img src="${esc(CO.logo)}" alt="" style="width:${sz}px;height:${sz}px;object-fit:contain;border-radius:12px;background:#fff">` : `<div class="logo" style="width:${sz}px;height:${sz}px;border-radius:${Math.round(sz / 3.6)}px;background:#11234a">${logoSvg(s2)}</div>`;

function shell() {
  const me = USERS[SESSION.user.user_id] || { name: SESSION.user.display_name, role: '', ini: '?' };
  $('#sb').innerHTML = `<div class="brand">${CO.logo ? logoBox(38, 22) : `<div class="logo">${logoSvg(22)}</div>`}<div><b>${esc(CO.name || 'વેપાર હિસાબ')}</b><small>નાણાકીય વર્ષ ${esc(FYL)}</small></div></div><nav class="nv">${NAV.map(n => n[0] === 'g' ? `<div class="gh">${n[1]}</div>` : (ADMIN_ONLY.has(n[0]) && !isAdmin() ? '' : `<a data-go="${n[0]}" class="${(PARENT[U.view] || U.view) === n[0] ? 'on' : ''}">${ic(n[2])}<span>${n[1]}</span></a>`)).join('')}<div class="gh">&nbsp;</div><a data-act="install" id="instLink" style="${INSTALL ? '' : 'display:none'}">${ic('download')}<span>એપ ઇન્સ્ટોલ કરો</span></a><a data-act="logout">${ic('log-out')}<span>લૉગઆઉટ</span></a></nav>`;
  $('#who').innerHTML = `<div class="av">${esc(me.ini)}</div><div><span>${esc(me.name)}</span><small>${esc(me.role)}</small></div>`;
  const pc = QUEUE().length + LSget('vh_failed', []).length, on = navigator.onLine;
  $('#sync').className = 'chip' + (on && !pc && !STALE ? '' : ' off');
  $('#sync').innerHTML = on ? (pc ? `${ic('refresh-cw')}<span>${pc} એન્ટ્રી સિંક બાકી</span>` : STALE ? `${ic('refresh-cw')}<span>જૂનો ડેટા – તાજું કરો</span>` : `${ic('cloud')}<span>સર્વર સાથે સિંક</span>`) : `${ic('wifi-off')}<span>ઓફલાઇન · ${pc} બાકી</span>`;
  const cur = PARENT[U.view] || U.view;
  $('#bn').innerHTML = [['dash', 'ડેશબોર્ડ', 'layout-dashboard'], ['sales', 'વેચાણ', 'receipt'], ['+'], ['cust', 'ગ્રાહકો', 'users'], ['more', 'વધુ', 'ellipsis']].map(b => b[0] === '+' ? `<button class="plus" data-act="quick" aria-label="નવી એન્ટ્રી">${ic('plus')}</button>` : `<button data-${b[0] === 'more' ? 'act' : 'go'}="${b[0]}" class="${cur === b[0] ? 'on' : ''}">${ic(b[2])}<span>${b[1]}</span></button>`).join('');
  $('#ttl').textContent = TITLE[U.view] || '';
}
function render() {
  if (!SESSION || !D) { if (!$('#login').innerHTML || $('#login').style.display === 'none') gate(); return; }
  $('#login').style.display = 'none'; shell();
  const f = V[U.view] || V.dash; let html;
  try { html = f(); } catch (e) { console.error(e); html = `<div class="empty">આ પાનું ખોલવામાં ભૂલ: ${esc(e.message)}</div>`; }
  $('#view').innerHTML = (STALE ? `<div class="note w noprint" style="margin-bottom:12px">${ic('wifi-off')}<div>ઓફલાઇન: વ્યવહારોની યાદી અને રિપોર્ટ હમણાં દેખાશે નહીં. નવી એન્ટ્રી બાકી-સિંકમાં રહેશે.</div></div>` : '') + html;
  icons(); (AFTER[U.view] || (() => {}))();
}

/* ---------- generic list ---------- */
function list(id, cols, rows, o = {}) {
  const lim = U.lim[id] || 40; const sk = U.sort[id];
  if (sk) { const c = cols.find(c => c.k === sk.k); if (c) rows = [...rows].sort((a, b) => { const x = c.v ? c.v(a) : a[c.k], y = c.v ? c.v(b) : b[c.k]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * sk.d; }); }
  const sh = rows.slice(0, lim); const val = (c, r) => c.f ? c.f(r) : esc(c.v ? c.v(r) : r[c.k]);
  const tb = `<div class="tw ${o.nocards ? '' : 'cv'}"><table class="dt"><thead><tr>${cols.map(c => `<th class="${c.n ? 'num' : ''} ${c.k ? 'srt' : ''}" data-sort="${id}|${c.k || ''}">${c.l}${sk && sk.k === c.k ? (sk.d > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>${sh.map(r => `<tr class="${o.click && o.click(r) ? 'ck' : ''}" ${o.click ? `data-click="${esc(o.click(r))}"` : ''}>${cols.map(c => `<td class="${c.n ? 'num' : ''}">${val(c, r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">કોઈ રેકોર્ડ મળ્યો નથી</td></tr>`}</tbody>${o.foot ? `<tfoot><tr>${o.foot}</tr></tfoot>` : ''}</table></div>`;
  const cd = o.nocards ? '' : `<div class="cards">${sh.map(r => { const c = o.card ? o.card(r) : { t: val(cols[0], r), m: val(cols[1], r), r: val(cols[cols.length - 1], r) }; return `<div class="lc" ${o.click ? `data-click="${esc(o.click(r))}"` : ''}><div><div class="t">${c.t}</div><div class="m">${c.m || ''}</div></div><div class="r">${c.r || ''}${c.r2 ? `<div class="m">${c.r2}</div>` : ''}</div></div>`; }).join('') || '<div class="empty">કોઈ રેકોર્ડ મળ્યો નથી</div>'}</div>`;
  return tb + cd + (rows.length > lim ? `<div class="more"><button class="btn s" data-more="${id}">વધુ બતાવો (${rows.length - lim} બાકી)</button></div>` : '');
}
const badge = s => `<span class="badge ${s === 'ચૂકવેલ' ? 'b-ok' : s === 'આંશિક' ? 'b-warn' : s === 'રદ' ? 'b-mut' : 'b-bad'}">${s}</span>`;
const srch = (k, ph) => `<label class="search">${ic('search')}<input data-q="${k}" value="${esc(U.q[k] || '')}" placeholder="${ph}"></label>`;
const match = (k, ...f) => { const q = (U.q[k] || '').trim().toLowerCase(); return !q || f.join(' ').toLowerCase().includes(q); };
const tabs = (k, arr) => `<div class="tabs">${arr.map(([v, l]) => `<button data-tab="${k}|${v}" class="${(U.tab[k] || arr[0][0]) === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const tab = (k, d) => U.tab[k] || d;
const kpi = (l, v, s, i, hl) => `<div class="card kpi ${hl ? 'hl' : ''}"><div class="l">${ic(i)}${l}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
const emptyHint = (msg, btn) => `<div class="card pad" style="text-align:center;padding:36px 18px"><div class="mut" style="margin-bottom:12px">${msg}</div>${btn || ''}</div>`;

/* ================= VIEWS ================= */
const V = {}, AFTER = {};
V.dash = () => {
  const R = range(); const sl = live(D.sales).filter(s => !s.cancel && inR(s.date, R)), pu = live(D.pur).filter(p => !p.cancel && inR(p.date, R));
  const sv = sl.reduce((a, s) => a + s.total, 0), pv = pu.reduce((a, p) => a + p.total, 0), ev = D.exp.filter(e => inR(e.date, R)).reduce((a, e) => a + e.amt, 0);
  const cv = D.rcpt.filter(r => inR(r.date, R)).reduce((a, r) => a + r.amt, 0), spv = D.pay.filter(r => inR(r.date, R)).reduce((a, r) => a + r.amt, 0);
  const pl = pnl(R[0], R[1]); const ar = Object.values(D.cust).reduce((a, b) => a + Math.max(b, 0), 0), ap = Object.values(D.sup).reduce((a, b) => a + Math.max(b, 0), 0);
  const cash = CB.reduce((a, c) => a + (D.bal[c.c] || 0), 0); const low = PR.filter(p => D.prod[p.id].qty <= p.min);
  const pl2 = { today: 'આજે', month: 'આ મહિને', fy: 'નાણાકીય વર્ષ', custom: 'તારીખ પસંદ કરો' };
  const rec = [...D.jr].reverse().filter(j => !['વેચાણ પડતર', 'પરત માલ સ્ટોકમાં'].includes(j.type)).slice(0, 8);
  const first = !PR.length ? `<div class="note" style="margin-bottom:14px">${ic('info')}<div><b>શરૂઆત કરો:</b> ${isAdmin() ? 'પહેલા પ્રોડક્ટ્સ (શરૂઆતના સ્ટોક સાથે), ગ્રાહકો અને સપ્લાયર ઉમેરો. પછી બિલ અને ખરીદી શરૂ કરો.' : 'એડમિન પ્રોડક્ટ્સ ઉમેરે પછી બિલ બનાવી શકાશે.'} ${isAdmin() ? `<a data-go="prod" style="color:var(--pri);cursor:pointer;font-weight:600">પ્રોડક્ટ ઉમેરો →</a>` : ''}</div></div>` : '';
  return first + `<div class="row between" style="margin-bottom:14px"><div class="pills">${Object.entries(pl2).map(([k, l]) => `<button data-period="${k}" class="${U.period === k ? 'on' : ''}">${l}</button>`).join('')}</div>
 ${U.period === 'custom' ? `<div class="row"><input type="date" data-from value="${U.from}" class="btn s"><span class="mut">થી</span><input type="date" data-to value="${U.to}" class="btn s"></div>` : `<span class="mut sm">${dd(R[0])}${R[0] !== R[1] ? ' થી ' + dd(R[1]) : ''}</span>`}</div>
 <div class="g k4">${kpi('વેચાણ', f0(sv), sl.length + ' બિલ', 'receipt', 1)}${kpi('ખરીદી', f0(pv), pu.length + ' બિલ', 'shopping-cart')}${kpi('ખર્ચ', f0(ev), '', 'banknote')}${kpi('ગ્રાહકો પાસેથી વસૂલાત', f0(cv), '', 'arrow-down-left')}
 ${kpi('સપ્લાયરને ચુકવણી', f0(spv), '', 'arrow-up-right')}${kpi('કાચો નફો', f0(pl.gp), 'વેચાણ − પરત − માલની પડતર', 'trending-up')}${isAdmin() ? kpi('ચોખ્ખો નફો', `<span class="${pl.np < 0 ? 'bad' : 'ok'}">${f0(pl.np)}</span>`, 'કાચો નફો − ખર્ચ', 'piggy-bank') : kpi('ઓછા સ્ટોકવાળી પ્રોડક્ટ', low.length, '', 'triangle-alert')}${kpi('રોકડ + બેંક', f0(cash), CB.map(c => esc(c.n) + ' ' + f0(D.bal[c.c])).join(' · '), 'landmark')}</div>
 <div class="g k3" style="margin-top:16px">${kpi('ગ્રાહકો પાસે કુલ લેણાં', `<span class="bad">${f0(ar)}</span>`, Object.values(D.cust).filter(b => b > 0).length + ' ગ્રાહકો', 'users')}${kpi('સપ્લાયરને કુલ દેવાં', f0(ap), Object.values(D.sup).filter(b => b > 0).length + ' સપ્લાયર', 'truck')}${kpi('સ્ટોકની કુલ કિંમત', f0(D.bal['1200'] || 0), 'ભારિત સરેરાશ પડતર મુજબ', 'boxes')}</div>
 <div class="g dash2" style="margin-top:16px"><div class="card pad"><div class="row between"><h2>માસિક વેચાણ અને ખરીદી</h2><div class="lg"><span><i style="background:var(--pri)"></i>વેચાણ</span><span><i style="background:#9db3e8"></i>ખરીદી</span></div></div><div class="fig" id="ch"><svg></svg></div></div>
 <div class="card pad"><div class="row between"><h2>ઓછા સ્ટોકની ચેતવણી</h2><span class="badge ${low.length ? 'b-bad' : 'b-ok'}">${low.length}</span></div>${low.length ? low.map(p => `<div class="lc" data-go="stockD" data-arg="${p.id}" style="padding:10px 0"><div><div class="t">${esc(p.name)}</div><div class="m">ઓછામાં ઓછો: ${nq(p.min)} ${esc(p.unit)}</div></div><div class="r bad"><b>${nq(D.prod[p.id].qty)}</b> ${esc(p.unit)}</div></div>`).join('') : `<div class="empty">${PR.length ? 'બધા માલનો સ્ટોક પૂરતો છે' : 'હજુ કોઈ પ્રોડક્ટ નથી'}</div>`}
 <h2 style="margin-top:14px">ઝડપી એન્ટ્રી</h2><div class="g k2" style="gap:8px"><button class="btn p" data-go="saleNew">${ic('plus')}નવું બિલ</button><button class="btn" data-go="purNew">${ic('plus')}નવી ખરીદી</button><button class="btn" data-act="newRcpt">${ic('arrow-down-left')}પેમેન્ટ મળ્યું</button><button class="btn" data-act="newExp">${ic('banknote')}ખર્ચ ઉમેરો</button></div></div></div>
 <div class="card" style="margin-top:16px"><div class="pad" style="padding-bottom:6px"><h2>તાજેતરના વ્યવહાર</h2></div>${list('rec', [{ k: 'date', l: 'તારીખ', f: r => dd(r.date) }, { k: 'ref', l: 'નંબર' }, { k: 'type', l: 'પ્રકાર' }, { k: 'narr', l: 'વિગત' }, { l: 'રકમ', n: 1, f: r => fm(r.lines.reduce((a, l) => a + l.dr, 0)) }], rec, { card: r => ({ t: esc(r.narr), m: dd(r.date) + ' · ' + esc(r.ref), r: '<b>' + fm(r.lines.reduce((a, l) => a + l.dr, 0)) + '</b>', r2: r.type }) })}</div>`;
};
AFTER.dash = () => {
  const el = $('#ch'); if (!el) return;
  const months = []; let m = FY0.slice(0, 7); while (m <= TODAY.slice(0, 7) && months.length < 12) { months.push(m); const [y, mm] = m.split('-').map(Number); m = mm === 12 ? (y + 1) + '-01' : y + '-' + String(mm + 1).padStart(2, '0'); }
  const data = months.map(mo => ({ m: mo, s: live(D.sales).filter(x => !x.cancel && x.date.slice(0, 7) === mo).reduce((a, x) => a + x.total, 0), p: live(D.pur).filter(x => !x.cancel && x.date.slice(0, 7) === mo).reduce((a, x) => a + x.total, 0) }));
  const svg = el.querySelector('svg');
  const draw = () => { const Wd = el.clientWidth, H = el.clientHeight; if (!Wd) return; const pl = Wd < 520 ? 44 : 58, pb = 26, pt = 8, mx0 = Math.max(...data.map(x => Math.max(x.s, x.p)), 0);
    const mx = mx0 * 1.1 || 100000; const raw = mx / 5, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 5, 10].map(k => k * mag).find(v => v >= raw) || raw;
    const ih = H - pb - pt, bw = (Wd - pl) / Math.max(1, data.length), y = v => pt + ih - (v / mx) * ih; let g = '';
    const lab = v => v >= 1e5 ? (v / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' લા.' : v >= 1e3 ? (v / 1e3).toFixed(0) + ' હ.' : String(v);
    for (let v = 0; v <= mx; v += st) g += `<line x1="${pl}" x2="${Wd}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${lab(v)}</text>`;
    data.forEach((x, i) => { const b = Math.min(18, bw * .3), cx = pl + bw * i + bw / 2; g += `<rect x="${cx - b - 1}" y="${y(x.s)}" width="${b}" height="${ih + pt - y(x.s)}" rx="3" fill="var(--pri)"><title>વેચાણ ${f0(x.s)}</title></rect><rect x="${cx + 1}" y="${y(x.p)}" width="${b}" height="${ih + pt - y(x.p)}" rx="3" fill="#9db3e8"><title>ખરીદી ${f0(x.p)}</title></rect><text x="${cx}" y="${H - 7}" text-anchor="middle" font-size="11" fill="var(--mut)">${Wd < 520 || data.length > 9 ? MON[+x.m.slice(5) - 1].slice(0, 3) : MON[+x.m.slice(5) - 1]}</text>`; });
    svg.innerHTML = g; };
  draw(); if (window._ro) window._ro.disconnect(); window._ro = new ResizeObserver(draw); window._ro.observe(el);
};

V.sales = () => {
  const st = tab('sst', 'all'); let rows = live(D.sales).filter(s => match('sales', s.no, C(s.cust).name, C(s.cust).city, dd(s.date))); if (st !== 'all') rows = rows.filter(s => stat(s) === st); rows = rows.slice().reverse();
  return `<div class="row between" style="margin-bottom:12px">${srch('sales', 'બિલ નં., ગ્રાહક અથવા તારીખથી શોધો')}<button class="btn p" data-go="saleNew">${ic('plus')}નવું બિલ</button></div>
 ${tabs('sst', [['all', 'બધાં'], ['બાકી', 'બાકી'], ['આંશિક', 'આંશિક'], ['ચૂકવેલ', 'ચૂકવેલ'], ['રદ', 'રદ']])}
 <div class="card">${list('sales', [{ k: 'no', l: 'બિલ નં.' }, { k: 'date', l: 'તારીખ', f: s => dd(s.date) }, { k: 'cust', l: 'ગ્રાહક', v: s => C(s.cust).name }, { k: 'total', l: 'રકમ', n: 1, f: s => fm(s.total) }, { k: 'due', l: 'બાકી', n: 1, v: s => due(s), f: s => s.cancel ? '—' : `<span class="${due(s) > 0 ? 'bad' : ''}">${fm(due(s))}</span>` }, { l: 'સ્થિતિ', f: s => badge(stat(s)) }], rows, { click: s => 'inv|' + s.id, card: s => ({ t: esc(C(s.cust).name), m: esc(s.no) + ' · ' + dd(s.date), r: '<b>' + fm(s.total) + '</b>', r2: badge(stat(s)) }) })}</div>`;
};

function itemRow(i, k, pur) {
  const p = i.pid ? P(i.pid) : null; const opts = `<option value="">— માલ પસંદ કરો —</option>` + PR.map(x => `<option value="${x.id}" ${x.id === i.pid ? 'selected' : ''}>${esc(x.name)} (સ્ટોક ${nq(D.prod[x.id].qty)})</option>`).join('');
  if (!pur) {
    const amt = r2((+i.qty || 0) * (+i.rate || 0) * (1 - (+i.disc || 0) / 100)); const over = p && +i.qty > D.prod[p.id].qty;
    return `<div class="ir"><div class="fl"><label>માલ</label><select data-it="${k}|pid">${opts}</select></div><div class="fl"><label>જથ્થો</label><input type="number" inputmode="decimal" min="0" step="any" data-it="${k}|qty" value="${esc(i.qty)}"></div><div class="fl"><label>ભાવ (₹)</label><input type="number" inputmode="decimal" step="any" data-it="${k}|rate" value="${esc(i.rate)}"></div><div class="fl"><label>વળતર %</label><input type="number" inputmode="decimal" step="any" data-it="${k}|disc" value="${esc(i.disc)}"></div><div class="amt">${fm(amt)}</div><button class="ib del" data-del="${k}" aria-label="દૂર કરો">${ic('trash-2')}</button>
  ${p ? `<div class="info ${over ? 'bad' : ''}">ઉપલબ્ધ: ${nq(D.prod[p.id].qty)} ${esc(p.unit)}${isAdmin() ? ' · સરેરાશ પડતર ' + fm(avg(p.id)) + ' · નફો/એકમ ≈ ' + fm((+i.rate || 0) * (1 - (+i.disc || 0) / 100) - avg(p.id)) : ''}${over ? (allowNeg() ? ' · સ્ટોક ઓછો (નેગેટિવ સ્ટોક ચાલુ છે)' : ' · સ્ટોક પૂરતો નથી!') : ''}</div>` : ''}</div>`;
  }
  const basic = r2((+i.qty || 0) * (+i.rate || 0) * (1 - (+i.disc || 0) / 100)), g = r2(basic * (+i.gst || 0) / 100); const st = p ? D.prod[p.id] : null; const lu = (+i.qty) ? (basic + g) / (+i.qty) : 0; const na = st && +i.qty ? (Math.max(st.val, 0) + basic + g) / (Math.max(st.qty, 0) + (+i.qty)) : 0;
  return `<div class="ir pu"><div class="fl"><label>માલ</label><select data-it="${k}|pid">${opts}</select></div><div class="fl"><label>જથ્થો</label><input type="number" inputmode="decimal" step="any" data-it="${k}|qty" value="${esc(i.qty)}"></div><div class="fl"><label>મૂળ ભાવ (₹)</label><input type="number" inputmode="decimal" step="any" data-it="${k}|rate" value="${esc(i.rate)}"></div><div class="fl"><label>વળતર %</label><input type="number" inputmode="decimal" step="any" data-it="${k}|disc" value="${esc(i.disc)}"></div><div class="fl"><label>બિલ પર GST %</label><input type="number" inputmode="decimal" step="any" data-it="${k}|gst" value="${esc(i.gst ?? '')}"></div><div class="fl"><label>GST રકમ</label><input readonly value="${fm(g)}"></div><div class="amt">${fm(basic + g)}</div><button class="ib del" data-del="${k}" aria-label="દૂર કરો">${ic('trash-2')}</button>
 ${p ? `<div class="info">હાલ સ્ટોક ${nq(st.qty)} @ ${fm(avg(p.id))} · આ ખરીદીની પડતર/એકમ ${fm(lu)} (GST સહિત, ભાડું અલગ ઉમેરાશે) · નવી સરેરાશ ≈ <b>${fm(na)}</b></div>` : ''}</div>`;
}

let F = null;
const blankItem = () => ({ pid: '', qty: '', rate: '', disc: '', gst: '' });
V.saleNew = () => {
  if (!F || F.kind !== 'sale') F = { kind: 'sale', date: TODAY, cust: '', items: [blankItem()], recv: '', mode: 'રોકડ', acct: '', note: '' };
  if (!PR.length) return emptyHint('બિલ બનાવતા પહેલાં પ્રોડક્ટ્સ ઉમેરવી પડશે.', isAdmin() ? `<button class="btn p" data-go="prod">${ic('plus')}પ્રોડક્ટ ઉમેરો</button>` : '');
  if (!CU.length) return emptyHint('બિલ બનાવતા પહેલાં ગ્રાહક ઉમેરો.', `<button class="btn p" data-act="newParty" data-k="c">${ic('user-plus')}નવો ગ્રાહક</button>`);
  let sub = 0, disc = 0; F.items.forEach(i => { const g = (+i.qty || 0) * (+i.rate || 0); sub += g; disc += r2(g * (+i.disc || 0) / 100); }); sub = r2(sub); disc = r2(disc);
  const net = r2(sub - disc), tot = Math.round(net), ro = r2(tot - net), bal = r2(tot - (+F.recv || 0));
  const c = F.cust ? C(F.cust) : null; const ob = c ? D.cust[c.id] : 0; const overL = c && c.lim > 0 && ob + bal > c.lim;
  const acct = F.acct || acForMode(F.mode);
  return `<div class="form2"><div class="g"><div class="card pad"><div class="fg"><div class="fl"><label>બિલ નંબર</label><input readonly value="${peekNo('INV')}"><span class="h">સેવ વખતે નક્કી થશે</span></div><div class="fl"><label>તારીખ</label><input type="date" data-f="date" value="${F.date}" max="${TODAY}"></div><div class="fl"><label>બિલનો પ્રકાર</label><input readonly value="કોમર્શિયલ ઇન્વોઇસ (બિલ)"></div>
 <div class="fl w3"><label>ગ્રાહક *</label><select data-f="cust"><option value="">— ગ્રાહક પસંદ કરો —</option>${CU.map(x => `<option value="${x.id}" ${x.id === F.cust ? 'selected' : ''}>${esc(x.name)}${x.city ? ', ' + esc(x.city) : ''} (બાકી ${f0(D.cust[x.id])})</option>`).join('')}</select>${c ? `<span class="h">મોબાઇલ ${esc(c.mob || '—')} · જૂની બાકી ${fm(ob)} · ક્રેડિટ મર્યાદા ${c.lim ? f0(c.lim) : 'નથી'}</span>` : ''}</div></div></div>
 <div class="card pad"><div class="row between"><h2>માલની વિગત</h2><button class="btn s" data-act="addItem">${ic('plus')}માલ ઉમેરો</button></div><div class="items">${F.items.map((i, k) => itemRow(i, k)).join('')}</div></div>
 ${overL ? `<div class="note w">${ic('triangle-alert')}<div>આ બિલ પછી ગ્રાહકની કુલ બાકી ${f0(ob + bal)} થશે, જે ક્રેડિટ મર્યાદા ${f0(c.lim)} કરતાં વધુ છે.${isAdmin() ? ' એડમિન તરીકે તમે સેવ કરી શકો છો – ઓડિટ લોગમાં નોંધ થશે.' : ' આ બિલ ફક્ત એડમિન સેવ કરી શકે.'}</div></div>` : ''}</div>
 <div class="card pad sticky"><h2>બિલનો સારાંશ</h2><div class="sum"><div><span>કુલ રકમ</span><span>${fm(sub)}</span></div><div><span>વળતર</span><span>− ${fm(disc)}</span></div><div><span>રાઉન્ડ ઓફ</span><span>${fm(ro)}</span></div><div class="gt"><span>ચૂકવવાપાત્ર</span><span>${fm(tot)}</span></div></div>
 <div class="fg c2" style="margin-top:14px"><div class="fl"><label>મળેલ રકમ</label><input type="number" inputmode="decimal" step="any" data-f="recv" value="${esc(F.recv)}"></div><div class="fl"><label>પેમેન્ટ રીત</label><select data-f="mode">${MODES.map(m => `<option ${m === F.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
 ${+F.recv > 0 ? `<div class="fl w2" style="grid-column:1/-1"><label>જમા ખાતું</label><select data-f="acct">${CB.map(x => `<option value="${x.c}" ${x.c === acct ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></div>` : ''}</div>
 <div class="sum" style="margin-top:10px"><div><span>આ બિલની બાકી</span><b class="${bal > 0 ? 'bad' : 'ok'}">${fm(bal)}</b></div>${bal < 0 ? `<div class="sm mut"><span>વધારાની રકમ ગ્રાહકની એડવાન્સ તરીકે જમા રહેશે</span></div>` : ''}</div>
 <div class="fl" style="margin-top:10px"><label>નોંધ</label><input data-f="note" value="${esc(F.note)}" placeholder="વૈકલ્પિક"></div>
 <div class="row hide-m" style="margin-top:14px"><button class="btn p" data-act="saveSale" style="flex:1;justify-content:center">${ic('save')}સેવ કરો અને બિલ જુઓ</button><button class="btn" data-act="clearForm">રદ</button></div>
 <p class="sm mut" style="margin:10px 0 0">સેવ થતાં: સ્ટોક ઘટશે, ગ્રાહક ખાતું અને રોકડ/બેંક આપોઆપ અપડેટ થશે.</p></div></div>
 <div class="mbar"><div><div class="sm mut">ચૂકવવાપાત્ર</div><b>${fm(tot)}</b></div><button class="btn p" data-act="saveSale">${ic('save')}સેવ કરો</button></div>`;
};

function waLink(mob, text) { const m = String(mob || '').replace(/\D/g, ''); return 'https://wa.me/' + (m.length === 10 ? '91' + m : m) + '?text=' + encodeURIComponent(text); }
V.inv = () => {
  const s = D.byId[U.arg] || D.sales.find(x => x.no === U.arg); if (!s || !s.items) return '<div class="empty">બિલ મળ્યું નથી</div>';
  const c = C(s.cust); const dup = U.tab.dup; const rets = D.sret.filter(r => r.saleId === s.id);
  const cname = s.cname || c.name, caddr = s.caddr || [c.addr, c.city].filter(Boolean).join(', ');
  const rows = s.items.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(i.pname || P(i.pid).name)}</td><td class="num">${nq(i.qty)} ${esc(i.unit || P(i.pid).unit)}</td><td class="num">${fm(i.rate)}</td><td class="num">${i.disc ? i.disc + '%' : '—'}</td><td class="num">${fm(i.net)}</td></tr>`).join('');
  const wa = waLink(c.mob, `${CO.name}\nબિલ: ${s.no}\nતારીખ: ${dd(s.date)}\nરકમ: ${fm(s.total)}\nમળેલ: ${fm(s.paid)}\nબાકી: ${fm(due(s))}\n${CO.upi ? 'UPI: ' + CO.upi : ''}\nઆભાર!`);
  const tool = `<div class="row between noprint" style="margin-bottom:14px"><button class="btn" data-go="sales">${ic('arrow-left')}પાછા</button><div class="row"><button class="btn s" data-act="print">${ic('printer')}A4 પ્રિન્ટ</button><button class="btn s" data-act="print">${ic('download')}PDF</button><a class="btn s" href="${esc(wa)}" target="_blank" rel="noopener">${ic('share-2')}WhatsApp</a><button class="btn s ${dup ? 'p' : ''}" data-act="dup">${ic('copy')}ડુપ્લિકેટ નકલ</button>${isAdmin() && !s.cancel ? `<button class="btn s d" data-act="cancelDoc" data-t="SALE" data-id="${s.id}" data-no="${esc(s.no)}">${ic('ban')}બિલ રદ કરો</button>` : ''}${!isAdmin() && !s.cancel ? `<button class="btn s" data-act="corrReq" data-t="SALE" data-id="${s.id}" data-no="${esc(s.no)}">${ic('pencil')}સુધારા વિનંતી</button>` : ''}</div></div>
 ${s.cancel ? `<div class="note w noprint" style="margin-bottom:12px">${ic('ban')}<div>આ બિલ રદ કરવામાં આવ્યું. કારણ: ${esc(s.cancel.reason)}. મૂળ એન્ટ્રી કાઢી નથી – સામે રિવર્સલ એન્ટ્રી નોંધાઈ છે.</div></div>` : ''}`;
  const paper = `<div class="inv-wrap"><div class="paper" id="paper">${dup ? '<div class="dup">ડુપ્લિકેટ નકલ</div>' : ''}${s.cancel ? '<div class="cx">રદ</div>' : ''}
  <div class="ih"><div class="row" style="align-items:flex-start;gap:14px">${logoBox(54, 30)}<div><div class="cn">${esc(CO.name)}</div><div>${esc(CO.addr)}</div><div>${CO.mob ? 'મો. ' + esc(CO.mob) : ''}${CO.email ? ' · ' + esc(CO.email) : ''}</div></div></div><div><div class="ttl">બિલ</div><div style="text-align:right;color:#64708a">(કોમર્શિયલ ઇન્વોઇસ)</div></div></div>
  <div class="meta"><div class="bx"><small>બિલ મેળવનાર</small><b style="font-size:15px">${esc(cname)}</b><div>${esc(caddr)}</div><div>${c.mob ? 'મો. ' + esc(c.mob) : ''}</div></div><div class="bx"><small>બિલ નંબર</small><b>${esc(s.no)}</b><small style="margin-top:6px">તારીખ</small><b>${dd(s.date)}</b></div></div>
  <table><thead><tr><th>ક્રમ</th><th>માલની વિગત</th><th class="num">જથ્થો</th><th class="num">ભાવ</th><th class="num">વળતર</th><th class="num">રકમ</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="tot"><div><small style="color:#64708a">અંકે રકમ</small><div style="font-weight:600">${inWords(s.total)}</div>${CO.bank || CO.upi ? `<div style="margin-top:14px;font-size:12.5px;color:#4b5670"><b>પેમેન્ટ વિગત:</b>${CO.bank ? ' ' + esc(CO.bank) : ''}${CO.upi ? (CO.bank ? '<br>' : ' ') + 'UPI: ' + esc(CO.upi) : ''}</div>` : ''}${s.notes ? `<div style="margin-top:10px;font-size:12.5px">નોંધ: ${esc(s.notes)}</div>` : ''}</div>
  <div class="sum"><div><span>કુલ રકમ</span><span>${fm(s.sub)}</span></div><div><span>વળતર</span><span>− ${fm(s.disc)}</span></div><div><span>રાઉન્ડ ઓફ</span><span>${fm(s.ro)}</span></div><div class="gt"><span>કુલ ચૂકવવાપાત્ર</span><span>${fm(s.total)}</span></div><div><span>મળેલ રકમ</span><span>${fm(s.paid)}</span></div>${s.ret ? `<div><span>પરત માલની જમા</span><span>${fm(s.ret)}</span></div>` : ''}<div><b>બાકી રકમ</b><b>${fm(due(s))}</b></div></div></div>
  <div class="ft"><div>${esc(CO.footer || '')}<br>આભાર – ફરી પધારજો!</div><div class="sig"><div style="height:46px"></div>${esc(CO.name)} વતી<br>અધિકૃત સહી</div></div></div></div>`;
  const mob = `<div class="mobinv"><div class="card"><div class="hd"><div class="row between"><b>${esc(CO.name)}</b><span class="badge" style="background:#fff;color:#11234a">બિલ</span></div><small>${esc(s.no)} · ${dd(s.date)}</small></div><div class="pad"><div class="mut sm">ગ્રાહક</div><b>${esc(cname)}</b><div class="sm mut">${esc(c.city)} · ${esc(c.mob)}</div>
  <div style="margin-top:12px">${s.items.map(i => `<div class="lc" style="padding:9px 0;cursor:default"><div><div class="t">${esc(i.pname || P(i.pid).name)}</div><div class="m">${nq(i.qty)} ${esc(i.unit)} × ${fm(i.rate)}${i.disc ? ' · વળતર ' + i.disc + '%' : ''}</div></div><div class="r"><b>${fm(i.net)}</b></div></div>`).join('')}</div>
  <div class="sum" style="margin-top:10px"><div><span>વળતર</span><span>− ${fm(s.disc)}</span></div><div><span>રાઉન્ડ ઓફ</span><span>${fm(s.ro)}</span></div><div class="gt"><span>કુલ</span><span>${fm(s.total)}</span></div><div><span>મળેલ</span><span class="ok">${fm(s.paid)}</span></div><div><span>બાકી</span><b class="bad">${fm(due(s))}</b></div></div><div class="sm mut" style="margin-top:8px">${inWords(s.total)}</div>${badge(stat(s))}</div></div></div>`;
  return tool + paper + mob + (rets.length ? `<div class="card pad noprint" style="margin-top:14px"><h3>આ બિલ સામે પરત માલ</h3>${rets.map(r => `<div class="sm">${esc(r.no)} · ${dd(r.date)} · ${r.items.map(i => esc(P(i.pid).name) + ' × ' + nq(i.qty)).join(', ')} · ${fm(r.total)} (${esc(r.reason)})</div>`).join('')}</div>` : '');
};
AFTER.inv = () => { const p = $('#paper'); if (!p) return; const w = p.parentElement; const fit = () => { const sc = Math.min(1, (w.clientWidth - 4) / 794); p.style.transform = `scale(${sc})`; w.style.height = (p.offsetHeight * sc) + 'px'; }; fit(); if (window._ro) window._ro.disconnect(); window._ro = new ResizeObserver(fit); window._ro.observe(w); };

V.pur = () => {
  const rows = live(D.pur).filter(p => match('pur', p.no, p.supInv, S(p.sup).name, dd(p.date))).reverse();
  return `<div class="row between" style="margin-bottom:12px">${srch('pur', 'ખરીદી નં., સપ્લાયર બિલ નં. કે સપ્લાયર')}<button class="btn p" data-go="purNew">${ic('plus')}નવી ખરીદી</button></div>
 <div class="card">${list('pur', [{ k: 'no', l: 'ખરીદી નં.' }, { k: 'date', l: 'તારીખ', f: p => dd(p.date) }, { k: 'sup', l: 'સપ્લાયર', v: p => S(p.sup).name }, { k: 'supInv', l: 'સપ્લાયર બિલ નં.' }, { k: 'basic', l: 'મૂળ રકમ', n: 1, f: p => fm(p.basic) }, { k: 'gstAmt', l: 'બિલ પર GST', n: 1, f: p => fm(p.gstAmt) }, { k: 'total', l: 'કુલ', n: 1, f: p => fm(p.total) }, { k: 'due', l: 'બાકી', n: 1, v: p => due(p), f: p => fm(due(p)) }, { l: 'સ્થિતિ', f: p => badge(stat(p)) }], rows, { click: p => 'purView|' + p.id, card: p => ({ t: esc(S(p.sup).name), m: esc(p.no) + ' · ' + dd(p.date) + ' · બિલ ' + esc(p.supInv), r: '<b>' + fm(p.total) + '</b>', r2: badge(stat(p)) }) })}</div>`;
};
V.purNew = () => {
  if (!F || F.kind !== 'pur') F = { kind: 'pur', date: TODAY, supDate: TODAY, sup: '', supInv: '', items: [blankItem()], freight: '', paidNow: '', mode: 'બેંક ટ્રાન્સફર', acct: '', note: '' };
  if (!PR.length) return emptyHint('ખરીદી નોંધતા પહેલાં પ્રોડક્ટ્સ ઉમેરવી પડશે.', isAdmin() ? `<button class="btn p" data-go="prod">${ic('plus')}પ્રોડક્ટ ઉમેરો</button>` : '');
  if (!SU.length) return emptyHint('ખરીદી નોંધતા પહેલાં સપ્લાયર ઉમેરો.', `<button class="btn p" data-act="newParty" data-k="s">${ic('plus')}નવો સપ્લાયર</button>`);
  let b = 0, g = 0; F.items.forEach(i => { const x = r2((+i.qty || 0) * (+i.rate || 0) * (1 - (+i.disc || 0) / 100)); b += x; g += r2(x * (+i.gst || 0) / 100); }); b = r2(b); g = r2(g);
  const raw = r2(b + g + (+F.freight || 0)), tot = Math.round(raw); const s = F.sup ? S(F.sup) : null; const acct = F.acct || acForMode(F.mode);
  return `<div class="note" style="margin-bottom:14px">${ic('info')}<div>આપણો વ્યવસાય GST માં નોંધાયેલ નથી. સપ્લાયરના બિલ પરનો GST <b>ઇનપુટ ટેક્સ ક્રેડિટ તરીકે લેવાશે નહીં</b>; તે માલની પડતરમાં ઉમેરાઈને ભારિત સરેરાશ ભાવમાં ગણાશે.</div></div>
 <div class="form2"><div class="g"><div class="card pad"><div class="fg"><div class="fl"><label>ખરીદી નંબર</label><input readonly value="${peekNo('PUR')}"><span class="h">સેવ વખતે નક્કી થશે</span></div><div class="fl"><label>નોંધ તારીખ</label><input type="date" data-f="date" value="${F.date}" max="${TODAY}"></div><div class="fl"><label>સપ્લાયર *</label><select data-f="sup"><option value="">— સપ્લાયર પસંદ કરો —</option>${SU.map(x => `<option value="${x.id}" ${x.id === F.sup ? 'selected' : ''}>${esc(x.name)}${x.city ? ', ' + esc(x.city) : ''}</option>`).join('')}</select></div>
 <div class="fl"><label>સપ્લાયર બિલ નં. *</label><input data-f="supInv" value="${esc(F.supInv)}"></div><div class="fl"><label>સપ્લાયર બિલ તારીખ</label><input type="date" data-f="supDate" value="${F.supDate}" max="${TODAY}"></div><div class="fl"><label>સપ્લાયર GSTIN</label><input readonly value="${s ? esc(s.gstin || 'ઉપલબ્ધ નથી') : ''}"></div></div></div>
 <div class="card pad"><div class="row between"><h2>માલની વિગત</h2><button class="btn s" data-act="addItem">${ic('plus')}માલ ઉમેરો</button></div><div class="items">${F.items.map((i, k) => itemRow(i, k, 1)).join('')}</div></div></div>
 <div class="card pad sticky"><h2>સપ્લાયર બિલ સારાંશ</h2><div class="sum"><div><span>મૂળ રકમ (વળતર પછી)</span><span>${fm(b)}</span></div><div><span>બિલ પર GST</span><span>${fm(g)}</span></div></div>
 <div class="fl" style="margin:10px 0"><label>ભાડું / અન્ય સીધો ખર્ચ (બિલમાં)</label><input type="number" inputmode="decimal" step="any" data-f="freight" value="${esc(F.freight)}"></div>
 <div class="sum"><div><span>રાઉન્ડ ઓફ</span><span>${fm(tot - raw)}</span></div><div class="gt"><span>કુલ બિલ રકમ</span><span>${fm(tot)}</span></div><div class="sm mut"><span>સ્ટોકમાં ઉમેરાતી પડતર</span><span>${fm(raw)}</span></div></div>
 <div class="fg c2" style="margin-top:12px"><div class="fl"><label>હમણાં ચૂકવેલ</label><input type="number" inputmode="decimal" step="any" data-f="paidNow" value="${esc(F.paidNow)}"></div><div class="fl"><label>રીત</label><select data-f="mode">${MODES.map(m => `<option ${m === F.mode ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
 ${+F.paidNow > 0 ? `<div class="fl" style="grid-column:1/-1"><label>કયા ખાતામાંથી</label><select data-f="acct">${CB.map(x => `<option value="${x.c}" ${x.c === acct ? 'selected' : ''}>${esc(x.n)} (${f0(D.bal[x.c])})</option>`).join('')}</select></div>` : ''}</div>
 <div class="sum" style="margin-top:10px"><div><span>બાકી દેવું</span><b class="bad">${fm(tot - (+F.paidNow || 0))}</b></div></div>
 <div class="fl" style="margin-top:10px"><label>નોંધ</label><input data-f="note" value="${esc(F.note)}" placeholder="વૈકલ્પિક"></div>
 <div class="row hide-m" style="margin-top:14px"><button class="btn p" data-act="savePur" style="flex:1;justify-content:center">${ic('save')}ખરીદી સેવ કરો</button><button class="btn" data-act="clearForm">રદ</button></div></div></div>
 <div class="mbar"><div><div class="sm mut">કુલ બિલ</div><b>${fm(tot)}</b></div><button class="btn p" data-act="savePur">${ic('save')}સેવ કરો</button></div>`;
};
V.purView = () => {
  const p = D.byId[U.arg]; if (!p || !p.items) return '<div class="empty">ખરીદી મળી નથી</div>'; const s = S(p.sup);
  return `<div class="row between" style="margin-bottom:14px"><button class="btn" data-go="pur">${ic('arrow-left')}પાછા</button><div class="row">${badge(stat(p))}${isAdmin() && !p.cancel ? `<button class="btn s d" data-act="cancelDoc" data-t="PURCHASE" data-id="${p.id}" data-no="${esc(p.no)}">${ic('ban')}ખરીદી રદ કરો</button>` : ''}${!isAdmin() && !p.cancel ? `<button class="btn s" data-act="corrReq" data-t="PURCHASE" data-id="${p.id}" data-no="${esc(p.no)}">${ic('pencil')}સુધારા વિનંતી</button>` : ''}</div></div>
 ${p.cancel ? `<div class="note w" style="margin-bottom:12px">${ic('ban')}<div>આ ખરીદી રદ થયેલ છે. કારણ: ${esc(p.cancel.reason)}</div></div>` : ''}
 <div class="g k4">${kpi('સપ્લાયર', esc(s.name), 'બિલ ' + esc(p.supInv) + ' · ' + dd(p.supDate || p.date), 'truck', 1)}${kpi('મૂળ રકમ', fm(p.basic || 0), esc(p.no) + ' · ' + dd(p.date), 'receipt')}${kpi('બિલ પર GST (ITC નહીં)', fm(p.gstAmt || 0), 'પડતરમાં ઉમેરાયો', 'percent')}${kpi('કુલ / બાકી', fm(p.total), 'બાકી ' + fm(due(p)), 'wallet')}</div>
 <div class="card" style="margin-top:16px">${list('pv', [{ l: 'માલ', f: i => esc(P(i.pid).name) }, { l: 'જથ્થો', n: 1, f: i => nq(i.qty) }, { l: 'મૂળ ભાવ', n: 1, f: i => fm(i.rate) }, { l: 'GST', n: 1, f: i => i.gst + '% · ' + fm(i.gAmt) }, { l: 'ભાડું ભાગ', n: 1, f: i => fm(i.fs) }, { l: 'કુલ પડતર', n: 1, f: i => fm(i.landed) }, { l: 'પડતર/એકમ', n: 1, f: i => fm(i.landed / i.qty) }, { l: 'પછીની સરેરાશ', n: 1, f: i => fm(i.avgAfter) }], p.items, { card: i => ({ t: esc(P(i.pid).name), m: nq(i.qty) + ' × ' + fm(i.rate) + ' + GST ' + i.gst + '%', r: '<b>' + fm(i.landed) + '</b>', r2: 'પડતર/એકમ ' + fm(i.landed / i.qty) }) })}</div>`;
};

/* ---------- parties ---------- */
const byDate = () => D.jr.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
function ledgerRows(key, id) { let b = 0; return byDate().filter(j => j.lines.some(l => l[key] === id)).map(j => { const l = j.lines.filter(l => l[key] === id); const dr = l.reduce((a, x) => a + x.dr, 0), cr = l.reduce((a, x) => a + x.cr, 0); b = r2(b + (key === 'c' ? dr - cr : cr - dr)); return { date: j.date, ref: j.ref, type: j.type, narr: j.narr, dr, cr, b }; }); }
const balTxt = (b, key) => `<b class="${b > 0 ? 'bad' : 'ok'}">${fm(Math.abs(b))}</b> <span class="sm mut">${b >= 0 ? (key === 'c' ? 'લેણાં' : 'દેવાં') : 'એડવાન્સ'}</span>`;
V.cust = () => {
  const rows = CU.filter(c => match('cust', c.name, c.city, c.mob)); const tot = rows.reduce((a, c) => a + Math.max(0, D.cust[c.id]), 0);
  return `<div class="row between" style="margin-bottom:12px">${srch('cust', 'નામ, શહેર કે મોબાઇલથી શોધો')}<button class="btn p" data-act="newParty" data-k="c">${ic('user-plus')}નવો ગ્રાહક</button></div>
 ${CU.length ? `<div class="card">${list('cust', [{ k: 'id', l: 'કોડ' }, { k: 'name', l: 'ગ્રાહકનું નામ' }, { k: 'city', l: 'શહેર' }, { k: 'mob', l: 'મોબાઇલ' }, { k: 'lim', l: 'ક્રેડિટ મર્યાદા', n: 1, f: c => c.lim ? f0(c.lim) : '—' }, { l: 'મર્યાદા વપરાશ', f: c => c.lim ? `<div class="bar" style="width:110px"><i style="width:${Math.min(100, Math.max(0, D.cust[c.id] / c.lim * 100))}%;${D.cust[c.id] > c.lim * .8 ? 'background:var(--bad)' : ''}"></i></div>` : '' }, { k: 'bal', l: 'બાકી', n: 1, v: c => D.cust[c.id], f: c => balTxt(D.cust[c.id], 'c') }], rows, { click: c => 'custD|' + c.id, foot: `<td colspan="6">કુલ લેણાં</td><td class="num">${fm(tot)}</td>`, card: c => ({ t: esc(c.name), m: esc(c.city) + ' · ' + esc(c.mob), r: balTxt(D.cust[c.id], 'c') }) })}</div>` : emptyHint('હજુ કોઈ ગ્રાહક નથી.', `<button class="btn p" data-act="newParty" data-k="c">${ic('user-plus')}પહેલો ગ્રાહક ઉમેરો</button>`)}`;
};
V.sup = () => {
  const rows = SU.filter(c => match('sup', c.name, c.city, c.mob));
  return `<div class="row between" style="margin-bottom:12px">${srch('sup', 'સપ્લાયર શોધો')}<button class="btn p" data-act="newParty" data-k="s">${ic('plus')}નવો સપ્લાયર</button></div>
 ${SU.length ? `<div class="card">${list('sup', [{ k: 'id', l: 'કોડ' }, { k: 'name', l: 'સપ્લાયરનું નામ' }, { k: 'person', l: 'સંપર્ક વ્યક્તિ' }, { k: 'mob', l: 'મોબાઇલ' }, { l: 'GSTIN', f: s => esc(s.gstin) || '<span class="mut">—</span>' }, { k: 'terms', l: 'ક્રેડિટ દિવસ', n: 1 }, { k: 'bal', l: 'બાકી દેવું', n: 1, v: s => D.sup[s.id], f: s => balTxt(D.sup[s.id], 's') }], rows, { click: s => 'supD|' + s.id, card: s => ({ t: esc(s.name), m: esc(s.city) + ' · ' + esc(s.person), r: balTxt(D.sup[s.id], 's') }) })}</div>` : emptyHint('હજુ કોઈ સપ્લાયર નથી.', `<button class="btn p" data-act="newParty" data-k="s">${ic('plus')}પહેલો સપ્લાયર ઉમેરો</button>`)}`;
};
function partyView(key) {
  const id = U.arg, isC = key === 'c', p = isC ? C(id) : S(id);
  const docs = (isC ? D.sales : D.pur).filter(x => x[isC ? 'cust' : 'sup'] === id && !x.ob); const pays = (isC ? D.rcptAll : D.payAll).filter(x => x[isC ? 'cust' : 'sup'] === id);
  const tot = docs.filter(x => !x.cancel).reduce((a, x) => a + x.total, 0), pd = pays.filter(x => !x.cancel).reduce((a, x) => a + x.amt, 0); const t = tab('pt' + key, 'led'); const led = ledgerRows(key, id);
  const body = t === 'led' ? list('led' + key, [{ k: 'date', l: 'તારીખ', f: r => dd(r.date) }, { k: 'ref', l: 'નંબર' }, { k: 'narr', l: 'વિગત' }, { k: 'dr', l: 'ઉધાર', n: 1, f: r => r.dr ? fm(r.dr) : '' }, { k: 'cr', l: 'જમા', n: 1, f: r => r.cr ? fm(r.cr) : '' }, { l: 'બાકી', n: 1, f: r => fm(Math.abs(r.b)) + (r.b >= 0 ? (isC ? ' ઉ.' : ' જ.') : (isC ? ' જ.' : ' ઉ.')) }], led.slice().reverse(), { card: r => ({ t: esc(r.narr), m: dd(r.date) + ' · ' + esc(r.ref), r: r.dr ? '<span class="bad">+' + fm(r.dr) + '</span>' : '<span class="ok">−' + fm(r.cr) + '</span>', r2: 'બાકી ' + fm(r.b) }) })
    : t === 'docs' ? list('dc' + key, [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: x => dd(x.date) }, { k: 'total', l: 'રકમ', n: 1, f: x => fm(x.total) }, { l: 'બાકી', n: 1, f: x => x.cancel ? '—' : fm(due(x)) }, { l: 'સ્થિતિ', f: x => badge(stat(x)) }], [...docs].reverse(), { click: x => (isC ? 'inv|' : 'purView|') + x.id, card: x => ({ t: esc(x.no), m: dd(x.date), r: '<b>' + fm(x.total) + '</b>', r2: badge(stat(x)) }) })
      : list('py' + key, [{ k: 'no', l: 'રસીદ નં.' }, { k: 'date', l: 'તારીખ', f: x => dd(x.date) }, { k: 'mode', l: 'રીત' }, { l: 'ખાતું', f: x => esc(accName(x.acct)) }, { k: 'ref', l: 'સંદર્ભ' }, { k: 'amt', l: 'રકમ', n: 1, f: x => x.cancel ? '<s>' + fm(x.amt) + '</s> ' + badge('રદ') : fm(x.amt) }], [...pays].reverse(), { card: x => ({ t: fm(x.amt) + (x.cancel ? ' ' + badge('રદ') : ''), m: esc(x.no) + ' · ' + dd(x.date) + ' · ' + esc(x.mode), r: '' }) });
  const stTxt = `${p.name} – ખાતાનું સ્ટેટમેન્ટ\nહાલની બાકી: ${fm(Math.abs(isC ? D.cust[id] : D.sup[id]))}\n${CO.name}`;
  return `<div class="row between noprint" style="margin-bottom:14px"><button class="btn" data-go="${isC ? 'cust' : 'sup'}">${ic('arrow-left')}પાછા</button><div class="row">${isC ? `<button class="btn s p" data-act="saleFor" data-id="${id}">${ic('plus')}નવું બિલ</button><button class="btn s" data-act="newRcpt" data-id="${id}">${ic('arrow-down-left')}પેમેન્ટ મળ્યું</button>` : `<button class="btn s" data-act="newPay" data-id="${id}">${ic('arrow-up-right')}ચુકવણી કરો</button>`}<button class="btn s" data-act="statement">${ic('download')}સ્ટેટમેન્ટ PDF</button><a class="btn s" target="_blank" rel="noopener" href="${esc(waLink(p.mob, stTxt))}">${ic('share-2')}WhatsApp</a><button class="btn s" data-act="editParty" data-k="${key}" data-id="${id}">${ic('pencil')}વિગત સુધારો</button></div></div>
 <div class="card pad" style="margin-bottom:16px"><div class="row between"><div><h2 style="margin:0">${esc(p.name)}</h2><div class="mut sm">${esc([p.addr, p.city].filter(Boolean).join(', '))}${p.mob ? ' · મો. ' + esc(p.mob) : ''}${!isC ? (p.person ? ' · ' + esc(p.person) : '') + (p.gstin ? ' · GSTIN ' + esc(p.gstin) : '') : ''}</div></div><div style="text-align:right"><div class="mut sm">હાલની બાકી</div><div style="font-size:24px">${balTxt(isC ? D.cust[id] : D.sup[id], key)}</div></div></div></div>
 <div class="g k4">${kpi('શરૂઆતની બાકી', fm(p.ob), dd(FY0), 'calendar')}${kpi(isC ? 'કુલ વેચાણ' : 'કુલ ખરીદી', fm(tot), docs.length + ' બિલ', 'receipt')}${kpi(isC ? 'કુલ મળેલ' : 'કુલ ચૂકવેલ', fm(pd), pays.length + ' પેમેન્ટ', 'wallet')}${kpi(isC ? 'ક્રેડિટ મર્યાદા' : 'ક્રેડિટ દિવસ', isC ? (p.lim ? f0(p.lim) : 'નથી') : p.terms + ' દિવસ', '', 'shield')}</div>
 <div class="card pad" style="margin-top:16px">${tabs('pt' + key, [['led', 'ખાતાવહી'], ['docs', isC ? 'બિલ ઇતિહાસ' : 'ખરીદી ઇતિહાસ'], ['pay', 'પેમેન્ટ ઇતિહાસ']])}${body}</div>`;
}
V.custD = () => partyView('c'); V.supD = () => partyView('s');

/* ---------- products & stock ---------- */
V.prod = () => {
  const rows = PRALL.filter(p => match('prod', p.name, p.code, p.cat));
  return `<div class="row between" style="margin-bottom:12px">${srch('prod', 'નામ, કોડ કે શ્રેણી')}${isAdmin() ? `<button class="btn p" data-act="editProd">${ic('plus')}નવી પ્રોડક્ટ</button>` : ''}</div>
 ${PRALL.length ? `<div class="card">${list('prod', [{ k: 'code', l: 'કોડ / SKU' }, { k: 'name', l: 'પ્રોડક્ટ' }, { k: 'cat', l: 'શ્રેણી' }, { k: 'unit', l: 'એકમ' }, { k: 'gst', l: 'ખરીદી GST %', n: 1 }, ...(isAdmin() ? [{ l: 'છેલ્લી પડતર', n: 1, f: p => fm(D.prod[p.id].last) }] : []), { k: 'sell', l: 'વેચાણ ભાવ', n: 1, f: p => fm(p.sell) }, { l: 'સ્ટોક', n: 1, f: p => `<b class="${D.prod[p.id].qty <= p.min ? 'bad' : ''}">${nq(D.prod[p.id].qty)}</b>` }, { l: 'સ્થિતિ', f: p => p.status === 'ACTIVE' ? '<span class="badge b-ok">સક્રિય</span>' : '<span class="badge b-mut">બંધ</span>' }, { l: '', f: p => isAdmin() ? `<button class="btn s" data-act="editProd" data-id="${p.id}" aria-label="સુધારો">${ic('pencil')}</button>` : '' }], rows, { card: p => ({ t: esc(p.name), m: esc(p.code) + ' · ' + esc(p.cat), r: '<b class="' + (D.prod[p.id].qty <= p.min ? 'bad' : '') + '">' + nq(D.prod[p.id].qty) + ' ' + esc(p.unit) + '</b>', r2: fm(p.sell) }), click: p => isAdmin() ? 'editProd|' + p.id : '' })}</div>`
    : emptyHint('હજુ કોઈ પ્રોડક્ટ નથી. પ્રોડક્ટ ઉમેરતી વખતે શરૂઆતનો સ્ટોક અને તેનો પડતર ભાવ લખો.', isAdmin() ? `<button class="btn p" data-act="editProd">${ic('plus')}પહેલી પ્રોડક્ટ ઉમેરો</button>` : '')}`;
};
function stockSum(pid) { const o = { op: 0, pu: 0, sa: 0, pr: 0, sr: 0, ad: 0 }; D.stk.filter(m => m.pid === pid).forEach(m => { const t = m.type; if (t === 'શરૂઆતનો સ્ટોક') o.op += m.qin; else if (t === 'ખરીદી') o.pu += m.qin; else if (t === 'વેચાણ') o.sa += m.qout; else if (t === 'ખરીદી પરત') o.pr += m.qout; else if (t === 'વેચાણ પરત') o.sr += m.qin; else if (t === 'બિલ રદ') o.sa -= m.qin; else if (t === 'ખરીદી રદ') o.pu -= m.qout; else o.ad += m.qin - m.qout; }); return o; }
V.stock = () => {
  const rows = PR.map(p => ({ ...p, ...stockSum(p.id), q: D.prod[p.id].qty, a: avg(p.id), v: D.prod[p.id].val })); const tv = rows.reduce((a, r) => a + r.v, 0);
  return `<div class="g k3" style="margin-bottom:16px">${kpi('સ્ટોકની કુલ કિંમત', fm(tv), 'ખાતાવહી સાથે મેળ: ' + (Math.abs(tv - (D.bal['1200'] || 0)) < 1 ? '✓ બરાબર' : '✗ ફરક – એડમિન “ડેટા ચકાસણી” ચલાવે'), 'boxes', 1)}${kpi('ઓછા સ્ટોકવાળી પ્રોડક્ટ', rows.filter(r => r.q <= r.min).length, '', 'triangle-alert')}${kpi('મૂલ્યાંકન પદ્ધતિ', 'ભારિત સરેરાશ', 'GST અને ભાડું પડતરમાં સામેલ', 'calculator')}</div>
 <div class="row between" style="margin-bottom:12px"><h2 style="margin:0">સ્ટોક સારાંશ (${dd(FY0)} થી આજ સુધી)</h2>${isAdmin() ? `<button class="btn" data-act="adj">${ic('sliders-horizontal')}સ્ટોક ગોઠવણ</button>` : ''}</div>
 <div class="card">${list('stock', [{ k: 'name', l: 'પ્રોડક્ટ' }, { k: 'op', l: 'શરૂઆત', n: 1, f: r => nq(r.op) }, { k: 'pu', l: 'ખરીદી', n: 1, f: r => nq(r.pu) }, { k: 'sa', l: 'વેચાણ', n: 1, f: r => nq(r.sa) }, { k: 'pr', l: 'ખરીદી પરત', n: 1, f: r => nq(r.pr) }, { k: 'sr', l: 'વેચાણ પરત', n: 1, f: r => nq(r.sr) }, { k: 'ad', l: 'ગોઠવણ', n: 1, f: r => nq(r.ad) }, { k: 'q', l: 'બંધ સ્ટોક', n: 1, f: r => `<b class="${r.q <= r.min ? 'bad' : ''}">${nq(r.q)}</b>` }, { k: 'a', l: 'સરેરાશ પડતર', n: 1, f: r => fm(r.a) }, { k: 'v', l: 'કિંમત', n: 1, f: r => fm(r.v) }], rows, { click: r => 'stockD|' + r.id, foot: `<td colspan="9">કુલ</td><td class="num">${fm(tv)}</td>`, card: r => ({ t: esc(r.name), m: 'સરેરાશ ' + fm(r.a) + ' · ખરીદી ' + nq(r.pu) + ' · વેચાણ ' + nq(r.sa), r: '<b class="' + (r.q <= r.min ? 'bad' : '') + '">' + nq(r.q) + ' ' + esc(r.unit) + '</b>', r2: fm(r.v) }) })}</div>`;
};
V.stockD = () => {
  const p = P(U.arg); const mv = D.stk.filter(m => m.pid === p.id).slice().reverse();
  return `<div class="row between" style="margin-bottom:14px"><button class="btn" data-go="stock">${ic('arrow-left')}પાછા</button></div><div class="g k4" style="margin-bottom:16px">${kpi(esc(p.name), nq(D.prod[p.id].qty) + ' ' + esc(p.unit), 'ઓછામાં ઓછો ' + nq(p.min), 'package', 1)}${kpi('સરેરાશ પડતર', fm(avg(p.id)), '', 'calculator')}${kpi('સ્ટોક કિંમત', fm(D.prod[p.id].val), '', 'boxes')}${kpi('વેચાણ ભાવ', fm(p.sell), '', 'tag')}</div>
 <div class="card">${list('sd', [{ k: 'date', l: 'તારીખ', f: m => dd(m.date) }, { k: 'ref', l: 'નંબર' }, { k: 'type', l: 'પ્રકાર' }, { l: 'આવક', n: 1, f: m => m.qin ? '+' + nq(m.qin) : '' }, { l: 'જાવક', n: 1, f: m => m.qout ? '−' + nq(m.qout) : '' }, { l: 'ભાવ', n: 1, f: m => fm(m.rate) }, { l: 'બાકી જથ્થો', n: 1, f: m => '<b>' + nq(m.bq) + '</b>' }, { l: 'બાકી કિંમત', n: 1, f: m => fm(m.bv) }, { l: 'સરેરાશ', n: 1, f: m => m.bq > 0 ? fm(m.bv / m.bq) : '—' }], mv, { click: m => D.byId[m.docId] && D.byId[m.docId].items ? ((D.byId[m.docId].cust !== undefined ? 'inv|' : 'purView|') + m.docId) : '', card: m => ({ t: m.type, m: dd(m.date) + ' · ' + esc(m.ref), r: m.qin ? '<span class="ok">+' + nq(m.qin) + '</span>' : '<span class="bad">−' + nq(m.qout) + '</span>', r2: 'બાકી ' + nq(m.bq) }) })}</div>`;
};

/* ---------- payments, expenses, returns, bank ---------- */
V.pay = () => {
  const t = tab('pay', 'in'); const rows = (t === 'in' ? D.rcptAll : D.payAll).filter(r => match('pay', r.no, (t === 'in' ? C(r.cust) : S(r.sup)).name, r.mode, r.ref || '')).slice().reverse();
  return `<div class="row between" style="margin-bottom:12px">${srch('pay', 'રસીદ નં., નામ કે રીત')}<div class="row"><button class="btn p" data-act="newRcpt">${ic('arrow-down-left')}પેમેન્ટ મળ્યું</button><button class="btn" data-act="newPay">${ic('arrow-up-right')}પેમેન્ટ ચૂકવ્યું</button></div></div>
 ${tabs('pay', [['in', 'મળેલ પેમેન્ટ'], ['out', 'ચૂકવેલ પેમેન્ટ']])}<div class="card">${list('pay' + t, [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: r => dd(r.date) }, { l: t === 'in' ? 'ગ્રાહક' : 'સપ્લાયર', f: r => esc((t === 'in' ? C(r.cust) : S(r.sup)).name) }, { k: 'mode', l: 'રીત' }, { l: 'ખાતું', f: r => esc(accName(r.acct)) }, { l: 'બિલ સામે', f: r => r.againstId ? esc(D.no[r.againstId] || '') : '<span class="mut">ઓન-એકાઉન્ટ</span>' }, { k: 'amt', l: 'રકમ', n: 1, f: r => r.cancel ? `<s>${fm(r.amt)}</s> ${badge('રદ')}` : `<b class="${t === 'in' ? 'ok' : ''}">${fm(r.amt)}</b>` }, { l: '', f: r => `<button class="btn s" data-act="rcptView" data-id="${r.id}" aria-label="જુઓ">${ic('printer')}</button>` }], rows, { card: r => ({ t: esc((t === 'in' ? C(r.cust) : S(r.sup)).name), m: esc(r.no) + ' · ' + dd(r.date) + ' · ' + esc(r.mode), r: r.cancel ? badge('રદ') : '<b>' + fm(r.amt) + '</b>' }), click: r => 'rcptView|' + r.id })}</div>`;
};
V.exp = () => {
  const cat = tab('exc', 'all'); const m0 = TODAY.slice(0, 8) + '01';
  const pm = addD(m0, -1).slice(0, 8) + '01'; const mon = D.exp.filter(e => e.date >= m0);
  const by = EXC.map(([c, n]) => ({ c, n, v: D.exp.filter(e => e.cat === c && e.date >= pm && e.date < m0).reduce((a, e) => a + e.amt, 0) })).filter(x => x.v).sort((a, b) => b.v - a.v); const mx = Math.max(...by.map(x => x.v), 1);
  const rows = D.expAll.filter(e => (cat === 'all' || e.cat === cat) && match('exp', e.no, e.desc, accName(e.cat))).slice().reverse();
  return `<div class="g dash2" style="margin-bottom:16px"><div class="card pad"><h2>ગયા મહિને (${MON[+pm.slice(5, 7) - 1]}) – પ્રકાર મુજબ ખર્ચ</h2>${by.length ? by.map(x => `<div style="margin:9px 0"><div class="row between sm"><span>${esc(x.n)}</span><b>${fm(x.v)}</b></div><div class="bar"><i style="width:${x.v / mx * 100}%"></i></div></div>`).join('') : '<div class="empty">ગયા મહિને કોઈ ખર્ચ નથી</div>'}</div>
 <div class="g">${kpi('આ મહિનાનો ખર્ચ', fm(mon.reduce((a, e) => a + e.amt, 0)), mon.length + ' એન્ટ્રી', 'banknote', 1)}${kpi('ગયા મહિનાનો કુલ ખર્ચ', fm(by.reduce((a, x) => a + x.v, 0)), '', 'calendar')}<button class="btn p" data-act="newExp" style="justify-content:center">${ic('plus')}નવો ખર્ચ ઉમેરો</button></div></div>
 <div class="row between" style="margin-bottom:10px">${srch('exp', 'વિગત કે નંબરથી શોધો')}<select class="btn" data-tabsel="exc"><option value="all">બધા પ્રકાર</option>${EXC.map(([c, n]) => `<option value="${c}" ${cat === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
 <div class="card">${list('exp', [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: e => dd(e.date) }, { l: 'પ્રકાર', f: e => esc(accName(e.cat)) }, { k: 'desc', l: 'વિગત' }, { k: 'mode', l: 'રીત' }, { l: 'GST (સામેલ)', n: 1, f: e => e.gst ? fm(e.gst) : '—' }, { k: 'amt', l: 'રકમ', n: 1, f: e => e.cancel ? `<s>${fm(e.amt)}</s> ${badge('રદ')}` : '<b>' + fm(e.amt) + '</b>' }, { l: '', f: e => isAdmin() && !e.cancel ? `<button class="btn s d" data-act="cancelDoc" data-t="EXPENSE" data-id="${e.id}" data-no="${esc(e.no)}" aria-label="રદ કરો">${ic('ban')}</button>` : '' }], rows, { card: e => ({ t: esc(e.desc), m: esc(accName(e.cat)) + ' · ' + dd(e.date), r: e.cancel ? badge('રદ') : '<b>' + fm(e.amt) + '</b>', r2: esc(e.mode) }) })}</div>`;
};
V.ret = () => {
  const t = tab('ret', 's'); const rows = (t === 's' ? D.sret : D.pret).slice().reverse();
  return `<div class="row between" style="margin-bottom:12px"><div class="note" style="flex:1;max-width:640px">${ic('info')}<div>વેચાણ પરતમાં માલ ભૌતિક રીતે પાછો આવે તો જ સ્ટોક વધે છે. ખરીદી પરત મૂળ પડતર ભાવે સ્ટોક ઘટાડે છે.</div></div><div class="row"><button class="btn p" data-act="newSRet">${ic('undo-2')}વેચાણ પરત</button><button class="btn" data-act="newPRet">${ic('redo-2')}ખરીદી પરત</button></div></div>
 ${tabs('ret', [['s', 'વેચાણ પરત'], ['p', 'ખરીદી પરત']])}<div class="card">${list('ret' + t, [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: r => dd(r.date) }, { l: 'મૂળ બિલ', f: r => esc(r.inv || r.pur) }, { l: t === 's' ? 'ગ્રાહક' : 'સપ્લાયર', f: r => esc((t === 's' ? C(r.cust) : S(r.sup)).name) }, { l: 'માલ', f: r => r.items.map(i => esc(P(i.pid).name) + ' × ' + nq(i.qty)).join(', ') }, { l: 'સ્ટોક', f: r => t === 'p' || r.restock ? '<span class="badge b-ok">અપડેટ</span>' : '<span class="badge b-mut">પાછો નથી આવ્યો</span>' }, { k: 'reason', l: 'કારણ' }, { k: 'total', l: 'રકમ', n: 1, f: r => fm(r.total) }], rows, { card: r => ({ t: esc((t === 's' ? C(r.cust) : S(r.sup)).name), m: esc(r.no) + ' · ' + r.items.map(i => esc(P(i.pid).name) + ' × ' + nq(i.qty)).join(', '), r: '<b>' + fm(r.total) + '</b>', r2: dd(r.date) }) })}</div>`;
};
function book(ac) { let b = 0; return byDate().filter(j => j.lines.some(l => l.a === ac)).map(j => { const l = j.lines.filter(l => l.a === ac); const dr = l.reduce((a, x) => a + x.dr, 0), cr = l.reduce((a, x) => a + x.cr, 0); b = r2(b + dr - cr); return { date: j.date, ref: j.ref, type: j.type, narr: j.narr, dr, cr, b }; }); }
V.bank = () => {
  const a = tab('bk', (CB[0] || {}).c); if (!a) return emptyHint('કોઈ રોકડ/બેંક ખાતું નથી.');
  const rows = book(a).reverse();
  return `<div class="g k3" style="margin-bottom:16px">${CB.map(c => `<div class="card kpi ${a === c.c ? 'hl' : ''}" data-tab="bk|${c.c}" style="cursor:pointer"><div class="l">${ic(c.k === 'cash' ? 'wallet' : 'landmark')}${esc(c.n)}</div><div class="v">${fm(D.bal[c.c])}</div><div class="s">શરૂઆત ${fm(ACCT[c.c].op)}</div></div>`).join('')}</div>
 <div class="row between" style="margin-bottom:10px"><h2 style="margin:0">${esc(accName(a))} – ${ACCT[a].sub === 'CASH' ? 'રોકડમેળ' : 'બેંક બુક'}</h2><div class="row"><button class="btn" data-act="trf">${ic('repeat')}ખાતા વચ્ચે ટ્રાન્સફર</button>${isAdmin() ? `<button class="btn" data-act="addAccount">${ic('plus')}નવું ખાતું</button>` : ''}</div></div>
 <div class="note" style="margin-bottom:12px">${ic('info')}<div>રોકડ બેંકમાં જમા કે એક બેંકમાંથી બીજીમાં ટ્રાન્સફર ફક્ત ખાતા વચ્ચેની હેરફેર છે – તે આવક કે ખર્ચ તરીકે ગણાતી નથી.</div></div>
 <div class="card">${list('bk' + a, [{ k: 'date', l: 'તારીખ', f: r => dd(r.date) }, { k: 'ref', l: 'નંબર' }, { k: 'narr', l: 'વિગત' }, { k: 'dr', l: 'આવક (ઉધાર)', n: 1, f: r => r.dr ? '<span class="ok">' + fm(r.dr) + '</span>' : '' }, { k: 'cr', l: 'જાવક (જમા)', n: 1, f: r => r.cr ? fm(r.cr) : '' }, { l: 'બાકી', n: 1, f: r => '<b>' + fm(r.b) + '</b>' }], rows, { card: r => ({ t: esc(r.narr), m: dd(r.date) + ' · ' + esc(r.ref), r: r.dr ? '<span class="ok">+' + fm(r.dr) + '</span>' : '<span class="bad">−' + fm(r.cr) + '</span>', r2: 'બાકી ' + fm(r.b) }) })}</div>`;
};

/* ---------- accounting ---------- */
function tbRows(t) { const b = balBetween('0000-00-00', t); return Object.keys(ACCT).filter(k => b[k]).sort().map(k => ({ code: k, n: ACCT[k].n, t: ACCT[k].t, dr: b[k] > 0 ? b[k] : 0, cr: b[k] < 0 ? -b[k] : 0 })); }
function plHtml(f, t) { const p = pnl(f, t); const L = (a, b, c) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid var(--line)${c ? ';font-weight:700' : ''}"><span>${a}</span><span>${b}</span></div>`;
  return `<div style="max-width:620px">${L('વેચાણ', fm(p.sales))}${L('ઓછા: વેચાણ પરત', '− ' + fm(p.ret))}${L('ચોખ્ખું વેચાણ', fm(p.sales - p.ret), 1)}${L('ઓછા: વેચેલ માલની પડતર (ભારિત સરેરાશ)', '− ' + fm(p.cogs))}${L('કાચો નફો', fm(p.gp), 1)}<div class="mut sm" style="margin-top:12px">ખર્ચ</div>${p.ex.map(x => L(esc(ACCT[x.a].n), fm(x.v))).join('')}${L('કુલ ખર્ચ', fm(p.te), 1)}<div class="row between" style="padding:12px 0;font-size:19px;font-weight:700"><span>ચોખ્ખો ${p.np >= 0 ? 'નફો' : 'નુકસાન'}</span><span class="${p.np >= 0 ? 'ok' : 'bad'}">${fm(Math.abs(p.np))}</span></div></div>`; }
function bsHtml(t) {
  const b = balBetween('0000-00-00', t); const np = pnl(FY0, t).np + pnl('0000-00-00', addD(FY0, -1)).np;
  const A = Object.keys(ACCT).filter(k => ACCT[k].t === 'A' && b[k]).sort().map(k => [ACCT[k].n, b[k]]);
  const cap = -(b['3000'] || 0), draw = b['3100'] || 0, liab = Object.keys(ACCT).filter(k => ACCT[k].t === 'L' && b[k]).map(k => [ACCT[k].n, -b[k]]);
  const ta = A.reduce((a, x) => a + x[1], 0), tl = r2(cap - draw + np + liab.reduce((a, x) => a + x[1], 0));
  const L = (a, v, s) => `<div class="row between" style="padding:7px 0;border-bottom:1px solid var(--line)${s ? ';font-weight:700' : ''}"><span>${esc(a)}</span><span>${fm(v)}</span></div>`;
  return `<div class="g k2"><div><h3>મૂડી અને દેવાં</h3>${L('મૂડી ખાતું', cap)}${draw ? L('ઓછા: ઉપાડ', -draw) : ''}${L('ઉમેરો: ચોખ્ખો નફો', np)}${liab.map(x => L(x[0], x[1])).join('')}${L('કુલ', tl, 1)}</div><div><h3>મિલકત</h3>${A.map(x => L(x[0], x[1])).join('')}${L('કુલ', ta, 1)}</div></div><div class="note" style="margin-top:14px">${ic(Math.abs(ta - tl) < 0.01 ? 'circle-check' : 'triangle-alert')}<div>${Math.abs(ta - tl) < 0.01 ? 'પાકું સરવૈયું સંતુલિત છે: મિલકત = મૂડી + દેવાં' : 'ફરક: ' + fm(ta - tl)}</div></div>`;
}
V.acct = () => {
  const t = tab('ac', 'tb'); let body = '';
  if (t === 'coa') body = list('coa', [{ k: 'code', l: 'કોડ' }, { k: 'n', l: 'ખાતાનું નામ' }, { l: 'પ્રકાર', f: r => ({ A: 'મિલકત', L: 'દેવું', C: 'મૂડી', I: 'આવક', X: 'ખર્ચ' })[r.t] }, { l: 'બાકી', n: 1, f: r => fm(Math.abs(D.bal[r.code] || 0)) + ((D.bal[r.code] || 0) >= 0 ? ' ઉ.' : ' જ.') }], Object.keys(ACCT).sort().filter(k => ACCT[k].active).map(k => ({ code: k, ...ACCT[k] })), { card: r => ({ t: esc(r.n), m: r.code, r: fm(Math.abs(D.bal[r.code] || 0)) }) });
  if (t === 'jv') { const rows = D.jr.slice(-80).reverse(); body = rows.map(j => `<div style="border:1px solid var(--line);border-radius:12px;margin-bottom:10px;overflow:hidden"><div class="row between" style="background:var(--soft);padding:8px 12px"><b class="sm">${esc(j.ref)} · ${dd(j.date)}</b><span class="sm mut">${esc(j.type)}</span></div><div class="pad" style="padding:8px 12px"><div class="sm mut" style="margin-bottom:4px">${esc(j.narr)}</div>${j.lines.map(l => `<div class="row between sm" style="padding:2px 0 2px ${l.cr ? '28px' : '0'}"><span>${l.dr ? 'ઉ.' : 'જ.'} ${esc(accName(l.a))}${l.c ? ' – ' + esc(C(l.c).name) : ''}${l.s ? ' – ' + esc(S(l.s).name) : ''}</span><span>${fm(l.dr || l.cr)}</span></div>`).join('')}</div></div>`).join('') + '<p class="sm mut">છેલ્લી 80 જર્નલ એન્ટ્રી બતાવી છે. દરેક એન્ટ્રીમાં ઉધાર = જમા.</p>'; }
  if (t === 'tb') { const r = tbRows(TODAY); const td = r.reduce((a, x) => a + x.dr, 0), tc = r.reduce((a, x) => a + x.cr, 0); body = `<p class="sm mut">${dd(TODAY)} સુધી</p>` + list('tb', [{ k: 'code', l: 'કોડ' }, { k: 'n', l: 'ખાતું' }, { k: 'dr', l: 'ઉધાર', n: 1, f: x => x.dr ? fm(x.dr) : '' }, { k: 'cr', l: 'જમા', n: 1, f: x => x.cr ? fm(x.cr) : '' }], r, { foot: `<td colspan="2">કુલ ${Math.abs(td - tc) < 0.01 ? '✓ સંતુલિત' : '✗'}</td><td class="num">${fm(td)}</td><td class="num">${fm(tc)}</td>`, card: x => ({ t: esc(x.n), m: x.code, r: x.dr ? fm(x.dr) + ' ઉ.' : fm(x.cr) + ' જ.' }) }) + `<div class="cards"><div class="lc"><b>કુલ ઉધાર / જમા</b><b>${fm(td)} / ${fm(tc)}</b></div></div>`; }
  if (t === 'pl') body = `<p class="sm mut">${dd(FY0)} થી ${dd(TODAY)}</p>` + plHtml(FY0, TODAY);
  if (t === 'bs') body = `<p class="sm mut">${dd(TODAY)} ના રોજ</p>` + bsHtml(TODAY);
  return `<div class="card pad">${tabs('ac', [['tb', 'કાચું સરવૈયું'], ['pl', 'નફા-નુકસાન ખાતું'], ['bs', 'પાકું સરવૈયું'], ['jv', 'જર્નલ'], ['coa', 'ખાતાઓની યાદી']])}${body}</div>`;
};

/* ---------- reports ---------- */
const REP = [
  ['ds', 'દૈનિક વેચાણ રિપોર્ટ', 'calendar-days', 1], ['ms', 'માસિક વેચાણ રિપોર્ટ', 'calendar-range', 1], ['pr', 'ખરીદી રિપોર્ટ', 'shopping-cart', 1], ['ps', 'પ્રોડક્ટ મુજબ વેચાણ', 'package', 1], ['pp', 'પ્રોડક્ટ મુજબ ખરીદી', 'package-plus', 1], ['st', 'સ્ટોક રિપોર્ટ', 'boxes', 1], ['sv', 'સ્ટોક મૂલ્યાંકન રિપોર્ટ', 'calculator', 0], ['cl', 'ગ્રાહક ખાતાવહી', 'user', 1], ['sl', 'સપ્લાયર ખાતાવહી', 'truck', 1], ['co', 'ગ્રાહક બાકી રિપોર્ટ', 'user-x', 1], ['so', 'સપ્લાયર બાકી રિપોર્ટ', 'clock', 1], ['ex', 'ખર્ચ રિપોર્ટ', 'banknote', 1], ['cb', 'રોકડમેળ (કેશ બુક)', 'wallet', 0], ['bb', 'બેંક બુક', 'landmark', 0], ['pl', 'નફા-નુકસાન પત્રક', 'trending-up', 0], ['gs', 'ખરીદી પર ચૂકવેલ GST સારાંશ', 'percent', 0], ['pc', 'પેમેન્ટ વસૂલાત રિપોર્ટ', 'arrow-down-left', 1], ['pp2', 'ખરીદી ચુકવણી રિપોર્ટ', 'arrow-up-right', 1]];
V.rep = () => `<div class="note" style="margin-bottom:14px">${ic('info')}<div>દરેક રિપોર્ટમાં તારીખ ગાળો, શોધ, કૉલમ પર ક્લિક કરી ક્રમ, PDF (પ્રિન્ટ → PDF તરીકે સેવ), Excel અને પ્રિન્ટ ઉપલબ્ધ છે.${isAdmin() ? '' : ' તાળાવાળા રિપોર્ટ ફક્ત એડમિન જોઈ શકે.'}</div></div><div class="rgrid">${REP.map(([k, n, i, st]) => `<div class="card rc ${!st && !isAdmin() ? 'lock' : ''}" ${!st && !isAdmin() ? '' : `data-go="repV" data-arg="${k}"`}><div class="ic">${ic(!st && !isAdmin() ? 'lock' : i)}</div><div><b>${n}</b><div class="sm mut">${st ? 'એડમિન અને સ્ટાફ' : 'ફક્ત એડમિન'}</div></div></div>`).join('')}</div>`;
function repData(k, f, t) {
  const sl = live(D.sales).filter(s => !s.cancel && inR(s.date, [f, t])), pu = live(D.pur).filter(p => !p.cancel && inR(p.date, [f, t]));
  const agg = (arr, key) => { const m = {}; arr.forEach(x => { const kk = key(x); (m[kk] = m[kk] || []).push(x); }); return m; };
  switch (k) {
    case 'ds': { const m = agg(sl, s => s.date); return { cols: [{ k: 'd', l: 'તારીખ', f: r => dd(r.d), x: r => dd(r.d) }, { k: 'n', l: 'બિલ', n: 1 }, { k: 'v', l: 'વેચાણ', n: 1, f: r => fm(r.v) }, { k: 'c', l: 'તે દિવસે વસૂલાત', n: 1, f: r => fm(r.c) }], rows: Object.entries(m).map(([d, a]) => ({ d, n: a.length, v: a.reduce((x, s) => x + s.total, 0), c: D.rcpt.filter(r => r.date === d).reduce((x, r) => x + r.amt, 0) })).sort((a, b) => a.d < b.d ? 1 : -1), tot: ['v', 'c'] }; }
    case 'ms': { const m = agg(sl, s => s.date.slice(0, 7)); return { cols: [{ k: 'm', l: 'મહિનો', f: r => MON[+r.m.slice(5) - 1] + ' ' + r.m.slice(0, 4), x: r => MON[+r.m.slice(5) - 1] + ' ' + r.m.slice(0, 4) }, { k: 'n', l: 'બિલ', n: 1 }, { k: 'v', l: 'વેચાણ', n: 1, f: r => fm(r.v) }, ...(isAdmin() ? [{ k: 'g', l: 'કાચો નફો', n: 1, f: r => fm(r.g) }] : [])], rows: Object.entries(m).map(([m2, a]) => ({ m: m2, n: a.length, v: a.reduce((x, s) => x + s.total, 0), g: pnl(m2 + '-01', m2 + '-31').gp })), tot: ['v', 'g'] }; }
    case 'pr': return { cols: [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: p => dd(p.date), x: p => dd(p.date) }, { k: 's', l: 'સપ્લાયર', v: p => S(p.sup).name }, { k: 'supInv', l: 'બિલ નં.' }, { k: 'basic', l: 'મૂળ', n: 1, f: p => fm(p.basic) }, { k: 'gstAmt', l: 'GST', n: 1, f: p => fm(p.gstAmt) }, { k: 'total', l: 'કુલ', n: 1, f: p => fm(p.total) }], rows: pu.slice().reverse(), tot: ['basic', 'gstAmt', 'total'] };
    case 'ps': case 'pp': { const it = k === 'ps' ? sl.flatMap(s => s.items) : pu.flatMap(p => p.items); return { cols: [{ k: 'n', l: 'પ્રોડક્ટ' }, { k: 'q', l: 'જથ્થો', n: 1, f: r => nq(r.q) }, { k: 'v', l: k === 'ps' ? 'વેચાણ રકમ' : 'પડતર રકમ', n: 1, f: r => fm(r.v) }, ...(k === 'ps' && isAdmin() ? [{ k: 'g', l: 'કાચો નફો', n: 1, f: r => fm(r.g) }] : [])], rows: PRALL.map(p => { const a = it.filter(i => i.pid === p.id); return { n: p.name, q: a.reduce((x, i) => x + i.qty, 0), v: a.reduce((x, i) => x + (k === 'ps' ? i.net : i.landed), 0), g: a.reduce((x, i) => x + i.net - i.qty * (i.cost || 0), 0) }; }).filter(r => r.q), tot: ['v', 'g'] }; }
    case 'st': case 'sv': return { cols: [{ k: 'n', l: 'પ્રોડક્ટ' }, { k: 'q', l: 'જથ્થો', n: 1, f: r => nq(r.q) }, { k: 'u', l: 'એકમ' }, ...(k === 'sv' ? [{ k: 'a', l: 'સરેરાશ પડતર', n: 1, f: r => fm(r.a) }, { k: 'v', l: 'કિંમત', n: 1, f: r => fm(r.v) }] : []), { k: 's', l: 'વેચાણ ભાવે કિંમત', n: 1, f: r => fm(r.s) }, { k: 'm', l: 'ઓછામાં ઓછો', n: 1 }], rows: PR.map(p => ({ n: p.name, q: D.prod[p.id].qty, u: p.unit, a: avg(p.id), v: D.prod[p.id].val, s: D.prod[p.id].qty * p.sell, m: p.min })), tot: ['v', 's'] };
    case 'cl': case 'sl': { const isC = k === 'cl'; const list0 = isC ? CU : SU; const id = U.q.rp || (list0[0] || {}).id; return { pick: list0, cols: [{ k: 'date', l: 'તારીખ', f: r => dd(r.date), x: r => dd(r.date) }, { k: 'ref', l: 'નંબર' }, { k: 'narr', l: 'વિગત' }, { k: 'dr', l: 'ઉધાર', n: 1, f: r => r.dr ? fm(r.dr) : '' }, { k: 'cr', l: 'જમા', n: 1, f: r => r.cr ? fm(r.cr) : '' }, { k: 'b', l: 'બાકી', n: 1, f: r => fm(r.b) }], rows: id ? ledgerRows(isC ? 'c' : 's', id).filter(r => inR(r.date, [f, t])) : [], tot: ['dr', 'cr'] }; }
    case 'co': return { cols: [{ k: 'n', l: 'ગ્રાહક' }, { k: 'c', l: 'શહેર' }, { k: 'm', l: 'મોબાઇલ' }, { k: 'o', l: '30 દિવસથી જૂનું', n: 1, f: r => fm(r.o) }, { k: 'b', l: 'કુલ બાકી', n: 1, f: r => '<b>' + fm(r.b) + '</b>' }], rows: CU.map(c => ({ n: c.name, c: c.city, m: c.mob, b: D.cust[c.id], o: D.sales.filter(s => s.cust === c.id && !s.cancel && s.date < addD(TODAY, -30)).reduce((a, s) => a + due(s), 0) })).filter(r => r.b > 0).sort((a, b) => b.b - a.b), tot: ['o', 'b'] };
    case 'so': return { cols: [{ k: 'n', l: 'સપ્લાયર' }, { k: 'c', l: 'શહેર' }, { k: 't', l: 'ક્રેડિટ દિવસ', n: 1 }, { k: 'b', l: 'બાકી', n: 1, f: r => '<b>' + fm(r.b) + '</b>' }], rows: SU.map(s => ({ n: s.name, c: s.city, t: s.terms, b: D.sup[s.id] })).filter(r => r.b), tot: ['b'] };
    case 'ex': return { cols: [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: e => dd(e.date), x: e => dd(e.date) }, { k: 'c', l: 'પ્રકાર', v: e => accName(e.cat) }, { k: 'desc', l: 'વિગત' }, { k: 'mode', l: 'રીત' }, { k: 'amt', l: 'રકમ', n: 1, f: e => fm(e.amt) }], rows: D.exp.filter(e => inR(e.date, [f, t])).reverse(), tot: ['amt'] };
    case 'cb': case 'bb': { const cash = CB.filter(c => c.k === 'cash'), banks = CB.filter(c => c.k === 'bank'); const pick = k === 'cb' ? cash : banks; const ac = U.q.rp && pick.some(c => c.c === U.q.rp) ? U.q.rp : (pick[0] || {}).c; return { pick: pick.length > 1 ? pick.map(c => ({ id: c.c, name: c.n })) : null, cols: [{ k: 'date', l: 'તારીખ', f: r => dd(r.date), x: r => dd(r.date) }, { k: 'ref', l: 'નંબર' }, { k: 'narr', l: 'વિગત' }, { k: 'dr', l: 'આવક', n: 1, f: r => r.dr ? fm(r.dr) : '' }, { k: 'cr', l: 'જાવક', n: 1, f: r => r.cr ? fm(r.cr) : '' }, { k: 'b', l: 'બાકી', n: 1, f: r => fm(r.b) }], rows: ac ? book(ac).filter(r => inR(r.date, [f, t])) : [], tot: ['dr', 'cr'] }; }
    case 'pl': return { html: plHtml(f, t) };
    case 'gs': { const it = pu.flatMap(p => p.items); return { cols: [{ k: 'n', l: 'પ્રોડક્ટ' }, { k: 'r', l: 'GST દર', n: 1, f: r => r.r + '%' }, { k: 'b', l: 'મૂળ ખરીદી', n: 1, f: r => fm(r.b) }, { k: 'g', l: 'ચૂકવેલ GST', n: 1, f: r => fm(r.g) }], rows: PRALL.map(p => { const a = it.filter(i => i.pid === p.id); return { n: p.name, r: p.gst, b: a.reduce((x, i) => x + i.basic, 0), g: a.reduce((x, i) => x + i.gAmt, 0) }; }).filter(r => r.b), tot: ['b', 'g'], note: 'વ્યવસાય GST માં નોંધાયેલ નથી. આ GST ઇનપુટ ટેક્સ ક્રેડિટ નથી – તે માલની પડતરમાં ઉમેરાયો છે. આ રિપોર્ટ ફક્ત માહિતી માટે છે.' }; }
    case 'pc': return { cols: [{ k: 'no', l: 'રસીદ' }, { k: 'date', l: 'તારીખ', f: r => dd(r.date), x: r => dd(r.date) }, { k: 'c', l: 'ગ્રાહક', v: r => C(r.cust).name }, { k: 'mode', l: 'રીત' }, { k: 'amt', l: 'રકમ', n: 1, f: r => fm(r.amt) }], rows: D.rcpt.filter(r => inR(r.date, [f, t])).reverse(), tot: ['amt'] };
    case 'pp2': return { cols: [{ k: 'no', l: 'નંબર' }, { k: 'date', l: 'તારીખ', f: r => dd(r.date), x: r => dd(r.date) }, { k: 's', l: 'સપ્લાયર', v: r => S(r.sup).name }, { k: 'mode', l: 'રીત' }, { k: 'amt', l: 'રકમ', n: 1, f: r => fm(r.amt) }], rows: D.pay.filter(r => inR(r.date, [f, t])).reverse(), tot: ['amt'] };
  }
  return { cols: [], rows: [] };
}
let LASTREP = null;
V.repV = () => {
  const k = U.arg, meta = REP.find(r => r[0] === k); if (!meta) return '';
  if (!meta[3] && !isAdmin()) return '<div class="empty">આ રિપોર્ટ ફક્ત એડમિન માટે છે</div>';
  const f = U.q.rf || TODAY.slice(0, 8) + '01', t = U.q.rt || TODAY; const d = repData(k, f, t);
  let rows = d.rows || []; if (d.cols) rows = rows.filter(r => match('rep', ...d.cols.map(c => c.v ? c.v(r) : r[c.k])));
  LASTREP = { title: meta[1], cols: d.cols, rows, f, t };
  const foot = d.tot && d.cols ? d.cols.map((c, i) => i === 0 ? '<td>કુલ</td>' : `<td class="num">${d.tot.includes(c.k) ? fm(rows.reduce((a, r) => a + (+r[c.k] || 0), 0)) : ''}</td>`).join('') : '';
  return `<div class="row between noprint" style="margin-bottom:12px"><button class="btn" data-go="rep">${ic('arrow-left')}બધા રિપોર્ટ</button><div class="row"><button class="btn s" data-act="print">${ic('download')}PDF</button>${d.cols ? `<button class="btn s" data-act="xls">${ic('sheet')}Excel</button>` : ''}<button class="btn s" data-act="print">${ic('printer')}પ્રિન્ટ</button></div></div>
 <div class="card pad"><div class="row between" style="margin-bottom:12px"><div><h2 style="margin:0">${meta[1]}</h2><div class="sm mut">${esc(CO.name)} · ${dd(f)} થી ${dd(t)}</div></div><div class="row noprint">${d.pick ? `<select class="btn s" data-rq="rp">${d.pick.map(x => `<option value="${x.id}" ${(U.q.rp || (d.pick[0] || {}).id) === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}<input type="date" class="btn s" data-rq="rf" value="${f}"><span class="mut">થી</span><input type="date" class="btn s" data-rq="rt" value="${t}"></div></div>
 ${d.note ? `<div class="note w" style="margin-bottom:12px">${ic('info')}<div>${d.note}</div></div>` : ''}${d.html ? d.html : `<div style="margin-bottom:10px" class="noprint">${srch('rep', 'આ રિપોર્ટમાં શોધો')}</div>` + list('r' + k, d.cols, rows, { foot, nocards: false })}</div>`;
};
function exportCsv() {
  if (!LASTREP || !LASTREP.cols) return;
  const strip = s => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const cell = (c, r) => { let v = c.x ? c.x(r) : c.v ? c.v(r) : r[c.k]; if (v === undefined && c.f) v = strip(c.f(r)); if (typeof v === 'number') v = r2(v); return '"' + String(v ?? '').replace(/"/g, '""') + '"'; };
  const lines = [LASTREP.cols.map(c => '"' + strip(c.l) + '"').join(','), ...LASTREP.rows.map(r => LASTREP.cols.map(c => cell(c, r)).join(','))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = LASTREP.title.replace(/[^\p{L}\p{M}\p{N} _-]/gu, '') + ' ' + LASTREP.f + ' to ' + LASTREP.t + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------- settings & audit ---------- */
V.set = () => {
  const t = tab('st', 'co'); let b = '';
  const F2 = (l, k, v, ro, h) => `<div class="fl"><label>${l}</label><input ${k ? `name="${k}"` : ''} value="${esc(v)}" ${ro || !isAdmin() ? 'readonly' : ''}>${h ? `<span class="h">${h}</span>` : ''}</div>`;
  if (t === 'co') b = `<div class="row" style="gap:16px;margin-bottom:16px">${logoBox(72, 38)}${isAdmin() ? `<label class="btn s">${ic('upload')}લોગો બદલો<input type="file" accept="image/*" data-logo hidden></label>${CO.logo ? `<button class="btn s" data-act="rmLogo">લોગો કાઢો</button>` : ''}` : ''}</div><form id="coForm" class="fg">${F2('કંપનીનું નામ', 'company_name', CO.name)}${F2('મોબાઇલ', 'mobile', CO.mob)}${F2('ઇમેઇલ', 'email', CO.email)}<div class="fl w3"><label>સરનામું</label><input name="address" value="${esc(CO.addr)}" ${isAdmin() ? '' : 'readonly'}></div>${F2('રાજ્ય', 'state', SET.state || 'ગુજરાત')}${F2('નાણાકીય વર્ષ શરૂ', '', dd(FY0), 1)}${F2('UPI ID', 'upi_id', CO.upi)}<div class="fl w3"><label>બિલ પર બેંક વિગત</label><input name="bank_details" value="${esc(CO.bank)}" ${isAdmin() ? '' : 'readonly'}></div><div class="fl w3"><label>બિલની નીચેની નોંધ</label><input name="invoice_footer" value="${esc(CO.footer)}" ${isAdmin() ? '' : 'readonly'}></div></form>${isAdmin() ? `<button class="btn p" style="margin-top:14px" data-act="saveCo">${ic('save')}સેવ કરો</button>` : ''}`;
  if (t === 'gst') b = `<div class="note w" style="margin-bottom:14px">${ic('shield-alert')}<div><b>GST નોંધણી સ્થિતિ: નોંધાયેલ નથી.</b> બિલ ફક્ત “કોમર્શિયલ ઇન્વોઇસ (બિલ)” તરીકે બનશે. બિલ પર GSTIN, CGST, SGST, IGST કે ટેક્સ રકમ દેખાશે નહીં. ખરીદી પરનો GST પડતરમાં ઉમેરાય છે (ITC નહીં).</div></div>
  <div class="fg">${F2('GST નોંધણી સ્થિતિ', '', 'નોંધાયેલ નથી', 1)}${F2('GSTIN', '', '—', 1, 'નોંધણી પછી જ દાખલ થઈ શકશે')}${F2('નોંધણી તારીખ', '', '—', 1, 'આ તારીખ પહેલાંના જૂના બિલ બદલાશે નહીં')}${F2('સક્રિય બિલ પ્રકાર', '', 'કોમર્શિયલ ઇન્વોઇસ', 1)}${F2('GST ટેક્સ ઇન્વોઇસ', '', 'બંધ (નોંધણી બાકી)', 1)}${F2('બિલ ઓફ સપ્લાય', '', 'બંધ (નોંધણી બાકી)', 1)}</div>
  <p class="sm mut" style="margin-top:12px">GST નોંધણી મળે ત્યારે GST સુવિધા ચાલુ કરવા માટે એપમાં અલગ અપડેટ કરવામાં આવશે – ત્યાં સુધી કોઈ બિલ પર ટેક્સ લાગશે નહીં.</p>`;
  if (t === 'num') b = list('num', [{ k: 'd', l: 'દસ્તાવેજ' }, { k: 'p', l: 'ફોર્મેટ' }, { k: 'n', l: 'આગામી નંબર' }], [['વેચાણ બિલ', 'INV'], ['ખરીદી', 'PUR'], ['મળેલ પેમેન્ટ (રસીદ)', 'RCT'], ['ચૂકવેલ પેમેન્ટ', 'PAY'], ['ખર્ચ', 'EXP'], ['વેચાણ પરત', 'SR'], ['ખરીદી પરત', 'PR'], ['ટ્રાન્સફર', 'TRF'], ['સ્ટોક ગોઠવણ', 'ADJ']].map(([d, p]) => ({ d, p: p + '/' + FYL + '/0001', n: peekNo(p) })), { card: r => ({ t: r.d, m: r.p, r: r.n }) }) + `<p class="sm mut">નંબર સર્વર પર લૉક સાથે બને છે – બે યુઝર એકસાથે સેવ કરે તો પણ નંબર ડુપ્લિકેટ નહીં થાય. દર નાણાકીય વર્ષે ક્રમ 0001 થી શરૂ થાય.</p>`;
  if (t === 'users') b = list('users', [{ l: 'નામ', f: r => esc(r.name) }, { l: 'યુઝરનેમ', f: r => esc(r.uname) }, { l: 'ભૂમિકા', f: r => r.role }, { l: 'છેલ્લું લૉગિન', f: r => r.last ? dd(r.last.slice(0, 10)) + ' ' + r.last.slice(11, 16) : '—' }, { l: '', f: r => isAdmin() && r.id !== SESSION.user.user_id ? `<button class="btn s" data-act="resetPin" data-id="${r.id}">${ic('key-round')}PIN બદલો</button>` : '' }], Object.values(USERS).filter(u => u.uname), { card: r => ({ t: esc(r.name), m: r.role + ' · ' + esc(r.uname), r: isAdmin() && r.id !== SESSION.user.user_id ? `<button class="btn s" data-act="resetPin" data-id="${r.id}">PIN</button>` : '' }) }) + `<div class="row" style="margin-top:12px"><button class="btn" data-act="changePin">${ic('key-round')}મારો PIN બદલો</button></div><div class="note" style="margin-top:12px">${ic('info')}<div>સ્ટાફ નાણાકીય એન્ટ્રી કાઢી કે બદલી શકતો નથી – ફક્ત “સુધારા વિનંતી” મોકલી શકે છે. એડમિન દસ્તાવેજ રદ કરે ત્યારે રિવર્સલ એન્ટ્રીથી સુધારો થાય છે.</div></div>`;
  if (t === 'corr') { const rows = D.corr.slice().reverse(); b = rows.length ? list('corr', [{ l: 'તારીખ', f: r => dd(r.requested_at.slice(0, 10)) }, { l: 'દસ્તાવેજ', f: r => r.doc_id && D.byId[r.doc_id] ? `<a style="color:var(--pri);cursor:pointer" data-click="${D.byId[r.doc_id].cust !== undefined && D.byId[r.doc_id].items ? 'inv' : 'purView'}|${r.doc_id}">${esc(r.doc_no)}</a>` : esc(r.doc_no) }, { l: 'કોણે', f: r => esc((USERS[r.requested_by] || {}).name || '') }, { l: 'વિગત', f: r => esc(r.description) }, { l: 'સ્થિતિ', f: r => r.status === 'OPEN' ? '<span class="badge b-warn">બાકી</span>' : r.status === 'APPROVED' ? '<span class="badge b-ok">મંજૂર</span>' : '<span class="badge b-mut">નામંજૂર</span>' }, { l: '', f: r => isAdmin() && r.status === 'OPEN' ? `<button class="btn s" data-act="resolve" data-id="${r.request_id}" data-s="APPROVED">મંજૂર</button> <button class="btn s" data-act="resolve" data-id="${r.request_id}" data-s="REJECTED">નામંજૂર</button>` : esc(r.resolution_note || '') }], rows, { card: r => ({ t: esc(r.doc_no) + ' – ' + esc(r.description), m: dd(r.requested_at.slice(0, 10)) + ' · ' + esc((USERS[r.requested_by] || {}).name || ''), r: r.status === 'OPEN' ? (isAdmin() ? `<button class="btn s" data-act="resolve" data-id="${r.request_id}" data-s="APPROVED">મંજૂર</button>` : '<span class="badge b-warn">બાકી</span>') : r.status === 'APPROVED' ? '<span class="badge b-ok">મંજૂર</span>' : '<span class="badge b-mut">નામંજૂર</span>' }) }) + `<p class="sm mut">મંજૂર કર્યા પછી: દસ્તાવેજ ખોલો → “રદ કરો”, પછી સાચી એન્ટ્રી ફરી કરો.</p>` : '<div class="empty">કોઈ સુધારા વિનંતી નથી</div>'; }
  if (t === 'mst') b = `<div class="g k3"><div class="card pad"><h3>એકમ</h3>${UNITS.map(u => `<span class="badge b-mut" style="margin:3px">${u}</span>`).join('')}</div><div class="card pad"><h3>પેમેન્ટ રીત</h3>${MODES.map(u => `<span class="badge b-mut" style="margin:3px">${u}</span>`).join('')}</div><div class="card pad"><h3>ખર્ચના પ્રકાર</h3>${EXC.map(u => `<span class="badge b-mut" style="margin:3px">${esc(u[1])}</span>`).join('')}${isAdmin() ? `<div style="margin-top:8px"><button class="btn s" data-act="addExpCat">${ic('plus')}નવો પ્રકાર</button></div>` : ''}</div></div>
  <div class="card pad" style="margin-top:14px"><div class="row between"><div><h3>નેગેટિવ સ્ટોક પર વેચાણ</h3><div class="sm mut">બંધ રાખવાની ભલામણ. ચાલુ કરશો તો સ્ટોક કરતાં વધુ વેચાણ થઈ શકશે.</div></div>${isAdmin() ? `<button class="btn s ${allowNeg() ? 'p' : ''}" data-act="neg">${allowNeg() ? 'ચાલુ' : 'બંધ'}</button>` : `<span class="badge b-mut">${allowNeg() ? 'ચાલુ' : 'બંધ'}</span>`}</div></div>`;
  if (t === 'bk') b = `<div class="g k2"><div class="card pad"><h3>આપોઆપ બેકઅપ</h3><p class="sm">દરરોજ રાત્રે 11 વાગ્યે આખી Google Sheet ની નકલ Google Drive ના “વેપાર હિસાબ બેકઅપ” ફોલ્ડરમાં બને છે. છેલ્લી 30 નકલ રખાય છે.</p><div class="sm mut">છેલ્લો બેકઅપ: ${SET.last_backup_at ? dd(SET.last_backup_at.slice(0, 10)) + ' ' + SET.last_backup_at.slice(11, 16) : 'હજુ નહીં'}</div></div><div class="card pad"><h3>હાથથી બેકઅપ અને ચકાસણી</h3><div class="row">${isAdmin() ? `<button class="btn" data-act="backup">${ic('download')}હમણાં બેકઅપ લો</button><button class="btn" data-act="repair">${ic('shield-check')}ડેટા ચકાસણી</button>` : '<span class="mut sm">ફક્ત એડમિન</span>'}</div><p class="sm mut">રિસ્ટોર: Google Drive માંથી બેકઅપ ફાઇલની નકલ બનાવી તેને મુખ્ય શીટ તરીકે જોડવી પડે – માર્ગદર્શિકામાં પગલાં છે.</p></div></div>`;
  const openCorr = D.corr.filter(r => r.status === 'OPEN').length;
  return `<div class="card pad">${tabs('st', [['co', 'કંપની પ્રોફાઇલ'], ['gst', 'GST સેટિંગ'], ['num', 'બિલ નંબર સિરીઝ'], ['users', 'યુઝર અને PIN'], ['corr', 'સુધારા વિનંતી' + (openCorr ? ' (' + openCorr + ')' : '')], ['mst', 'માસ્ટર યાદીઓ'], ['bk', 'બેકઅપ']])}${b}</div>`;
};
V.aud = () => {
  const rows = D.audit.filter(a => match('aud', a.ref, a.action, a.detail, (USERS[a.user] || {}).name || '')).slice().reverse();
  return `<div class="row between" style="margin-bottom:12px">${srch('aud', 'નંબર, ક્રિયા કે યુઝર')}<span class="sm mut">છેલ્લી ${D.audit.length} નોંધ · ઓડિટ લોગ ફક્ત ઉમેરી શકાય, કાઢી ન શકાય</span></div>
 <div class="card">${list('aud', [{ k: 'ts', l: 'તારીખ-સમય', f: a => dd(a.ts.slice(0, 10)) + ' ' + a.ts.slice(11, 16) }, { l: 'યુઝર', f: a => esc((USERS[a.user] || {}).name || a.user) }, { k: 'action', l: 'ક્રિયા' }, { k: 'ref', l: 'વ્યવહાર' }, { k: 'detail', l: 'વિગત' }], rows, { card: a => ({ t: esc(a.action), m: esc((USERS[a.user] || {}).name || '') + ' · ' + dd(a.ts.slice(0, 10)) + ' ' + a.ts.slice(11, 16), r: esc(a.ref), r2: esc(a.detail) }) })}</div>`;
};

/* ================= MODALS ================= */
let M = {};
function modal(t, body, foot, save) { $('#mT').textContent = t; $('#mB').innerHTML = body; $('#mF').innerHTML = foot != null ? foot : `<button class="btn" data-act="mclose">રદ</button><button class="btn p" data-act="msave">${ic('save')}સેવ કરો</button>`; M.save = save; $('#modal').classList.add('on'); icons(); const f = $('#mB input:not([readonly]),#mB select'); if (f && matchMedia('(min-width:700px)').matches) f.focus(); }
function mclose() { $('#modal').classList.remove('on'); M = {}; }
const val = n => { const e = $('#mB [name="' + n + '"]'); return e ? e.value : ''; };
const sel = (n, opts, v) => `<select name="${n}">${opts.map(([a, b]) => `<option value="${esc(a)}" ${a === v ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
const fl = (l, inner, cls = '') => `<div class="fl ${cls}"><label>${l}</label>${inner}</div>`;
const cbOpts = (withBal) => CB.map(c => [c.c, c.n + (withBal ? ' (' + f0(D.bal[c.c]) + ')' : '')]);
function openRcpt(cid) {
  modal('પેમેન્ટ મળ્યું (રસીદ)', `<div class="fg c2">${fl('રસીદ નંબર', '<input readonly value="' + peekNo('RCT') + '">')}${fl('તારીખ', `<input type="date" name="date" value="${TODAY}" max="${TODAY}">`)}${fl('ગ્રાહક *', sel('cust', [['', '— પસંદ કરો —'], ...CU.map(c => [c.id, c.name + ' (બાકી ' + f0(D.cust[c.id]) + ')'])], cid || ''), 'w2')}${fl('રકમ (₹) *', '<input type="number" inputmode="decimal" step="any" name="amt">')}${fl('પેમેન્ટ રીત', sel('mode', MODES.map(m => [m, m]), 'UPI'))}${fl('જમા ખાતું', sel('acct', cbOpts(), acForMode('UPI')))}${fl('સંદર્ભ (UTR / ચેક નં.)', '<input name="ref">')}${fl('બિલ સામે (વૈકલ્પિક)', sel('against', [['', 'જૂનામાં જૂના બિલ સામે આપોઆપ'], ...D.sales.filter(s => s.cust === cid && !s.cancel && due(s) > 0).map(s => [s.id, (s.ob ? 'શરૂઆતની બાકી' : s.no) + ' · બાકી ' + f0(due(s))])]), 'w2')}</div><p class="sm mut">બાકી કરતાં વધુ રકમ ગ્રાહકની એડવાન્સ તરીકે જમા રહેશે.</p>`, null,
    () => mutate('receipt', { date: val('date'), customer_id: val('cust'), amount: val('amt'), mode: val('mode'), account_id: val('acct'), reference: val('ref'), against: val('against') }, 'પેમેન્ટ મળ્યું ' + f0(val('amt'))));
  $('#mB [name=cust]').onchange = e => openRcpt(e.target.value);
  $('#mB [name=mode]').onchange = e => { $('#mB [name=acct]').value = acForMode(e.target.value); };
}
function openPay(sid) {
  modal('સપ્લાયરને ચુકવણી', `<div class="fg c2">${fl('નંબર', '<input readonly value="' + peekNo('PAY') + '">')}${fl('તારીખ', `<input type="date" name="date" value="${TODAY}" max="${TODAY}">`)}${fl('સપ્લાયર *', sel('sup', [['', '— પસંદ કરો —'], ...SU.map(s => [s.id, s.name + ' (બાકી ' + f0(D.sup[s.id]) + ')'])], sid || ''), 'w2')}${fl('રકમ (₹) *', '<input type="number" inputmode="decimal" step="any" name="amt">')}${fl('રીત', sel('mode', MODES.map(m => [m, m]), 'બેંક ટ્રાન્સફર'))}${fl('કયા ખાતામાંથી', sel('acct', cbOpts(1), acForMode('બેંક ટ્રાન્સફર')))}${fl('સંદર્ભ', '<input name="ref">')}${fl('બિલ સામે (વૈકલ્પિક)', sel('against', [['', 'જૂનામાં જૂના બિલ સામે આપોઆપ'], ...D.pur.filter(p => p.sup === sid && !p.cancel && due(p) > 0).map(p => [p.id, (p.ob ? 'શરૂઆતની બાકી' : p.no + ' (' + p.supInv + ')') + ' · બાકી ' + f0(due(p))])]), 'w2')}</div>`, null,
    () => mutate('payment', { date: val('date'), supplier_id: val('sup'), amount: val('amt'), mode: val('mode'), account_id: val('acct'), reference: val('ref'), against: val('against') }, 'સપ્લાયરને ચુકવણી ' + f0(val('amt'))));
  $('#mB [name=sup]').onchange = e => openPay(e.target.value);
  $('#mB [name=mode]').onchange = e => { $('#mB [name=acct]').value = acForMode(e.target.value); };
}
function openExp() {
  modal('નવો ખર્ચ', `<div class="fg c2">${fl('નંબર', '<input readonly value="' + peekNo('EXP') + '">')}${fl('તારીખ', `<input type="date" name="date" value="${TODAY}" max="${TODAY}">`)}${fl('ખર્ચનો પ્રકાર *', sel('cat', EXC.map(x => [x[2], x[1]]), (EXC[0] || [])[2]))}${fl('રકમ (GST સહિત) ₹ *', '<input type="number" inputmode="decimal" step="any" name="amt">')}${fl('વિગત', '<input name="desc">', 'w2')}${fl('બિલમાં GST (હોય તો)', '<input type="number" inputmode="decimal" step="any" name="gst">')}${fl('પેમેન્ટ રીત', sel('mode', MODES.map(m => [m, m]), 'રોકડ'))}${fl('કયા ખાતામાંથી', sel('acct', cbOpts(1), acForMode('રોકડ')))}${fl('સંદર્ભ / બિલ નં.', '<input name="ref">')}</div><p class="sm mut">GST માં નોંધાયેલ ન હોવાથી ખર્ચ પરનો GST પણ ખર્ચમાં જ ગણાય છે.</p>`, null,
    () => mutate('expense', { date: val('date'), category_id: val('cat'), amount: val('amt'), description: val('desc'), gst_amount: val('gst'), mode: val('mode'), account_id: val('acct'), reference: val('ref') }, 'ખર્ચ ' + f0(val('amt'))));
  $('#mB [name=mode]').onchange = e => { $('#mB [name=acct]').value = acForMode(e.target.value); };
}
function openTrf() {
  if (CB.length < 2) { toast('ટ્રાન્સફર માટે ઓછામાં ઓછાં બે ખાતાં જોઈએ', 1); return; }
  modal('ખાતા વચ્ચે ટ્રાન્સફર', `<div class="fg c2">${fl('તારીખ', `<input type="date" name="date" value="${TODAY}" max="${TODAY}">`)}${fl('રકમ (₹) *', '<input type="number" inputmode="decimal" step="any" name="amt">')}${fl('કયા ખાતામાંથી', sel('from', cbOpts(1), CB[0].c))}${fl('કયા ખાતામાં', sel('to', cbOpts(), CB[1].c))}${fl('નોંધ', '<input name="note" placeholder="દા.ત. રોકડ બેંકમાં જમા">', 'w2')}</div>`, null,
    () => mutate('transfer', { date: val('date'), amount: val('amt'), from_account_id: val('from'), to_account_id: val('to'), notes: val('note') }, 'ટ્રાન્સફર ' + f0(val('amt'))));
}
function openAdj() {
  modal('સ્ટોક ગોઠવણ', `<div class="note w" style="margin-bottom:12px">${ic('triangle-alert')}<div>નુકસાન, ઘટ કે ગણતરી ફરક માટે. ભારિત સરેરાશ પડતરે “સ્ટોક ઘટ / નુકસાન” ખાતે નોંધાશે.</div></div><div class="fg c2">${fl('તારીખ', `<input type="date" name="date" value="${TODAY}" max="${TODAY}">`)}${fl('પ્રોડક્ટ', sel('pid', PR.map(p => [p.id, p.name + ' (' + nq(D.prod[p.id].qty) + ')'])))}${fl('જથ્થો (ઘટ માટે − લખો) *', '<input type="number" step="any" name="qty" placeholder="-2">')}${fl('કારણ *', '<input name="reason">')}</div>`, null,
    () => mutate('adjustStock', { date: val('date'), product_id: val('pid'), qty_change: val('qty'), reason: val('reason') }, 'સ્ટોક ગોઠવણ'));
}
function openRet(kind, docId) {
  const isS = kind === 's'; const docs = (isS ? live(D.sales) : live(D.pur)).filter(x => !x.cancel).slice(-150).reverse(); const d = docId ? D.byId[docId] : null;
  const done = (lineId) => (isS ? D.sret : D.pret).reduce((a, r) => a + r.items.filter(i => i.lineId === lineId).reduce((b, i) => b + i.qty, 0), 0);
  modal(isS ? 'વેચાણ પરત' : 'ખરીદી પરત', `<div class="fg c2">${fl('તારીખ', `<input type="date" name="date" value="${TODAY}" max="${TODAY}">`)}${fl(isS ? 'મૂળ બિલ *' : 'મૂળ ખરીદી *', sel('doc', [['', '— પસંદ કરો —'], ...docs.map(x => [x.id, x.no + ' · ' + (isS ? C(x.cust) : S(x.sup)).name + ' · ' + dd(x.date)])], docId || ''))}</div>
 ${d ? `<div class="items" style="margin-top:12px">${d.items.map(i => { const dn = done(i.id); return `<div class="ir" style="grid-template-columns:minmax(0,1fr) 120px"><div><b>${esc(P(i.pid).name)}</b><div class="sm mut">${isS ? 'વેચેલ' : 'ખરીદેલ'} ${nq(i.qty)} · પહેલાં પરત ${nq(dn)} · ભાવ ${fm(isS ? i.net / i.qty : i.landed / i.qty)}</div></div><div class="fl"><label>પરત જથ્થો</label><input type="number" step="any" name="q_${i.id}" max="${i.qty - dn}" min="0"></div></div>`; }).join('')}</div>
 <div class="fg c2" style="margin-top:12px">${fl('કારણ *', '<input name="reason">')}${isS ? fl('માલ પાછો આવ્યો?', sel('restock', [['1', 'હા – સ્ટોકમાં ઉમેરો'], ['0', 'ના – ફક્ત ગ્રાહકને જમા']])) : fl('સપ્લાયર ડેબિટ નોટ નં.', '<input name="note_ref">')}</div>` : ''}`, null,
    () => { if (!d) throw new Error('બિલ પસંદ કરો'); if (!val('reason').trim()) throw new Error('કારણ લખવું ફરજિયાત છે');
      const items = d.items.map(i => ({ [isS ? 'sale_item_id' : 'purchase_item_id']: i.id, qty: val('q_' + i.id) })).filter(i => +i.qty > 0); if (!items.length) throw new Error('પરત જથ્થો લખો');
      return isS ? mutate('salesReturn', { date: val('date'), sale_id: d.id, items, goods_received: val('restock') === '1', reason: val('reason') }, 'વેચાણ પરત ' + d.no) : mutate('purchaseReturn', { date: val('date'), purchase_id: d.id, items, reason: val('reason'), supplier_note_ref: val('note_ref') }, 'ખરીદી પરત ' + d.no); });
  $('#mB [name=doc]').onchange = e => openRet(kind, e.target.value);
}
function openParty(k, id) {
  const c = k === 'c', o = id ? (c ? C(id) : S(id)) : null;
  modal(o ? 'વિગત સુધારો' : c ? 'નવો ગ્રાહક' : 'નવો સપ્લાયર', `<div class="fg c2">${fl('નામ *', `<input name="name" value="${esc(o ? o.name : '')}">`, 'w2')}${c ? '' : fl('સંપર્ક વ્યક્તિ', `<input name="person" value="${esc(o ? o.person : '')}">`)}${fl('મોબાઇલ', `<input name="mob" inputmode="tel" value="${esc(o ? o.mob : '')}">`)}${fl('સરનામું', `<input name="addr" value="${esc(o ? o.addr : '')}">`, 'w2')}${fl('શહેર / ગામ', `<input name="city" value="${esc(o ? o.city : '')}">`)}${fl('GSTIN (હોય તો)', `<input name="gstin" value="${esc(o ? o.gstin : '')}">`)}${o ? '' : fl('શરૂઆતની બાકી (' + dd(FY0) + ')', `<input type="number" step="any" name="ob" value="0" ${isAdmin() ? '' : 'readonly'}>`)}${c ? fl('ક્રેડિટ મર્યાદા (0 = મર્યાદા નહીં)', `<input type="number" step="any" name="lim" value="${o ? o.lim : 0}">`) : fl('ક્રેડિટ દિવસ', `<input type="number" name="terms" value="${o ? o.terms : 15}">`)}${fl('નોંધ', `<input name="note" value="${esc(o ? o.notes : '')}">`, 'w2')}</div>${o ? '' : `<p class="sm mut">${c ? 'શરૂઆતની બાકી = ગ્રાહક પાસેથી લેવાના (એડવાન્સ હોય તો − લખો).' : 'શરૂઆતની બાકી = સપ્લાયરને આપવાના.'}${isAdmin() ? '' : ' શરૂઆતની બાકી ફક્ત એડમિન લખી શકે.'}</p>`}`, null,
    () => { if (!val('name').trim()) throw new Error('નામ લખવું ફરજિયાત છે'); const mob = val('mob').replace(/\D/g, ''); if (mob && mob.length !== 10) throw new Error('10 અંકનો મોબાઇલ નંબર લખો');
      if (o) return guardOnline(() => api('updateParty', { kind: c ? 'C' : 'S', id, name: val('name'), mobile: mob, address: val('addr'), city: val('city'), gstin: val('gstin'), notes: val('note'), contact_person: val('person'), credit_limit: val('lim'), credit_days: val('terms') }).then(() => reload(true)));
      return mutate(c ? 'addCustomer' : 'addSupplier', { name: val('name'), mobile: mob, address: val('addr'), city: val('city'), gstin: val('gstin'), opening_balance: val('ob'), credit_limit: val('lim'), credit_days: val('terms'), contact_person: val('person'), notes: val('note') }, (c ? 'નવો ગ્રાહક ' : 'નવો સપ્લાયર ') + val('name')); });
}
function openProd(id) {
  const p = id ? P(id) : {};
  modal(id ? 'પ્રોડક્ટ સુધારો' : 'નવી પ્રોડક્ટ', `<div class="fg c2">${fl('કોડ / SKU', `<input name="code" value="${esc(p.code || '')}">`)}${fl('શ્રેણી', `<input name="cat" value="${esc(p.cat || '')}" list="catList"><datalist id="catList">${[...new Set(PRALL.map(x => x.cat).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`)}${fl('પ્રોડક્ટનું નામ *', `<input name="name" value="${esc(p.name || '')}">`, 'w2')}${fl('એકમ', sel('unit', UNITS.map(u => [u, u]), p.unit || 'નંગ'))}${fl('HSN કોડ (વૈકલ્પિક)', `<input name="hsn" value="${esc(p.hsn || '')}">`)}${fl('ખરીદી પર GST % (સપ્લાયર બિલ મુજબ)', `<input type="number" step="any" name="gst" value="${p.gst ?? 5}">`)}${fl('સામાન્ય ખરીદ ભાવ (GST વગર)', `<input type="number" step="any" name="buy" value="${p.buy || ''}">`)}${fl('વેચાણ ભાવ *', `<input type="number" step="any" name="sell" value="${p.sell || ''}">`)}${fl('ઓછામાં ઓછો સ્ટોક (ચેતવણી)', `<input type="number" step="any" name="min" value="${p.min || ''}">`)}
 ${id ? fl('સ્થિતિ', sel('status', [['ACTIVE', 'સક્રિય'], ['INACTIVE', 'બંધ (નવા બિલમાં નહીં દેખાય)']], p.status)) : `${fl('શરૂઆતનો સ્ટોક (' + dd(FY0) + ')', '<input type="number" step="any" name="oq" value="0">')}${fl('શરૂઆતના સ્ટોકનો પડતર ભાવ / એકમ (GST સહિત)', '<input type="number" step="any" name="orate" value="">')}`}</div>${id ? '<p class="sm mut">શરૂઆતનો સ્ટોક પછીથી બદલી શકાતો નથી – જરૂર હોય તો “સ્ટોક ગોઠવણ” વાપરો.</p>' : ''}`, null,
    () => { if (!val('name').trim()) throw new Error('પ્રોડક્ટનું નામ લખો'); if (!id && +val('oq') > 0 && !(+val('orate') > 0)) throw new Error('શરૂઆતના સ્ટોકનો પડતર ભાવ લખો');
      const o = { sku: val('code'), name: val('name'), category: val('cat'), unit: val('unit'), hsn: val('hsn'), purchase_gst_rate: val('gst'), purchase_price: val('buy'), selling_price: val('sell'), min_stock: val('min') };
      if (id) return guardOnline(() => api('updateProduct', { product_id: id, ...o, status: val('status') }).then(() => reload(true)));
      return mutate('addProduct', { ...o, opening_qty: val('oq'), opening_rate: val('orate') }, 'નવી પ્રોડક્ટ ' + val('name')); });
}
function guardOnline(fn) { if (!navigator.onLine) throw new Error('આ કામ માટે ઇન્ટરનેટ જરૂરી છે'); busy(1); return Promise.resolve(fn()).finally(() => busy(-1)); }
function rcptView(id) {
  const r = D.byId[id]; if (!r) return; const isR = !!r.cust; const pt = isR ? C(r.cust) : S(r.sup);
  modal(isR ? 'પેમેન્ટ રસીદ' : 'ચુકવણી વાઉચર', `<div id="rcptBox" style="border:1px dashed var(--line);border-radius:14px;padding:18px">${r.cancel ? `<div class="note w" style="margin-bottom:10px">${ic('ban')}<div>રદ થયેલ: ${esc(r.cancel.reason)}</div></div>` : ''}<div class="row between"><div><b>${esc(CO.name)}</b><div class="sm mut">${esc(CO.addr)}</div></div><b>${esc(r.no)}</b></div><hr style="border:0;border-top:1px solid var(--line);margin:14px 0"><p>${isR ? 'શ્રી' : 'પ્રતિ'} <b>${esc(pt.name)}</b> ${isR ? 'તરફથી' : 'ને'} ${dd(r.date)} ના રોજ <b>${fm(r.amt)}</b> (${inWords(r.amt)}) ${esc(r.mode)} દ્વારા ${isR ? 'મળ્યા છે' : 'ચૂકવ્યા છે'}.</p><div class="sm mut">ખાતું: ${esc(accName(r.acct))}${r.ref ? ' · સંદર્ભ: ' + esc(r.ref) : ''}${r.againstId ? ' · બિલ: ' + esc(D.no[r.againstId] || '') : ''}</div><div style="text-align:right;margin-top:30px" class="sm">અધિકૃત સહી</div></div>`,
    `${isAdmin() && !r.cancel ? `<button class="btn d" data-act="cancelDoc" data-t="${isR ? 'RECEIPT' : 'PAYMENT'}" data-id="${r.id}" data-no="${esc(r.no)}">${ic('ban')}રદ કરો</button>` : ''}<a class="btn" target="_blank" rel="noopener" href="${esc(waLink(pt.mob, `${CO.name}\n${isR ? 'રસીદ' : 'વાઉચર'}: ${r.no}\nતારીખ: ${dd(r.date)}\nરકમ: ${fm(r.amt)} (${r.mode})\nઆભાર!`))}">${ic('share-2')}WhatsApp</a><button class="btn p" data-act="printModal">${ic('printer')}પ્રિન્ટ</button>`);
}
function doPrint() { document.body.classList.add('printing'); setTimeout(() => { try { window.print(); } finally { setTimeout(() => document.body.classList.remove('printing'), 500); } }, 60); }

/* ================= LOGIN & FIRST-RUN ================= */
function gate() {
  const l = $('#login'); l.style.display = 'grid';
  if (!API) { l.innerHTML = `<div class="lbox"><h2>એપ ગોઠવણી બાકી</h2><p class="sm">સર્વર (Apps Script) નું સરનામું હજુ જોડાયું નથી. config.js માં API_URL લખો અથવા નીચે પેસ્ટ કરો.</p><div class="fl"><label>Apps Script વેબ એપ URL</label><input id="apiIn" placeholder="https://script.google.com/macros/s/.../exec"></div><button class="btn p" data-act="saveApi" style="width:100%;justify-content:center;margin-top:14px">સેવ કરો</button></div>`; return; }
  if (!STATUS || (SESSION && STATUS.initialized)) { l.innerHTML = `<div class="lbox" style="text-align:center"><div class="spin"></div><p class="mut">${STATUS ? 'ડેટા લોડ થઈ રહ્યો છે…' : 'સર્વર સાથે જોડાઈ રહ્યું છે…'}</p></div>`; return; }
  if (!STATUS.initialized) { setupView(); return; }
  loginView();
}
function loginView() {
  const l = $('#login'); const users = STATUS.users || []; const sel0 = U.loginUser || (users[0] || {}).username;
  l.innerHTML = `<div class="lbox"><div class="row" style="gap:12px"><div class="logo" style="width:48px;height:48px;border-radius:14px;background:var(--nav)">${logoSvg(26)}</div><div><b style="font-size:18px">${esc(STATUS.company || 'વેપાર હિસાબ')}</b><div class="sm mut">વેપાર હિસાબ અને સ્ટોક</div></div></div>
 <h2 style="margin:20px 0 4px">લૉગિન કરો</h2><div class="sm mut">તમારું ખાતું પસંદ કરો</div>
 <div class="ut">${users.map(u => `<button data-lu="${esc(u.username)}" class="${u.username === sel0 ? 'on' : ''}"><b>${esc(u.display_name)}</b><small>${u.role === 'ADMIN' ? 'એડમિન / માલિક' : 'સ્ટાફ / ઓપરેટર'}</small></button>`).join('')}</div>
 <form id="loginForm"><div class="fl"><label for="pinIn">PIN</label><input id="pinIn" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8"></div><button class="btn p" type="submit" style="width:100%;justify-content:center;margin-top:14px;min-height:46px">${ic('log-in')}પ્રવેશ કરો</button></form>
 <p class="sm bad" id="loginErr" style="min-height:1.2em;margin:10px 0 0"></p></div>`;
  U.loginUser = sel0; icons(); setTimeout(() => { const p = $('#pinIn'); if (p) p.focus(); }, 50);
  $('#loginForm').onsubmit = async e => { e.preventDefault(); const pin = $('#pinIn').value; $('#loginErr').textContent = ''; busy(1);
    try { const r = await api('login', { username: U.loginUser, pin, device: navigator.userAgent.slice(0, 100) }); SESSION = r; LSset('vh_session', r); U.role = r.user.role === 'ADMIN' ? 'admin' : 'staff'; U.view = 'dash'; await reload(); flush(); toast('સ્વાગત છે, ' + r.user.display_name); }
    catch (x) { $('#loginErr').textContent = x.message; } finally { busy(-1); } };
}
function setupView() {
  const l = $('#login'); const y = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
  l.innerHTML = `<div class="lbox wide"><div class="row" style="gap:12px"><div class="logo" style="width:48px;height:48px;border-radius:14px;background:var(--nav)">${logoSvg(26)}</div><div><b style="font-size:18px">વેપાર હિસાબ – પ્રથમ સેટઅપ</b><div class="sm mut">એક જ વાર ભરવાનું છે. પછીથી સેટિંગ્સમાં બદલી શકાશે.</div></div></div>
 <form id="setupForm"><h3 style="margin-top:18px">કંપનીની વિગત</h3><div class="fg c2">${fl('કંપનીનું નામ *', '<input name="company_name" required>', 'w2')}${fl('સરનામું', '<input name="address">', 'w2')}${fl('મોબાઇલ', '<input name="mobile" inputmode="tel">')}${fl('ઇમેઇલ', '<input name="email" type="email">')}${fl('UPI ID (બિલ પર)', '<input name="upi_id">')}${fl('નાણાકીય વર્ષ શરૂ *', `<input name="fy_start" type="date" value="${y}-04-01">`)}${fl('બિલ પર બેંક વિગત', '<input name="bank_details" placeholder="બેંક, શાખા, ખાતા નં., IFSC">', 'w2')}</div>
 <h3 style="margin-top:18px">યુઝર ૧ – એડમિન / માલિક</h3><div class="fg c2">${fl('નામ *', '<input name="a_name" required>')}${fl('યુઝરનેમ (અંગ્રેજીમાં) *', '<input name="a_user" value="owner" autocapitalize="none">')}${fl('PIN (4–8 અંક) *', '<input name="a_pin" type="password" inputmode="numeric" maxlength="8">')}${fl('PIN ફરી *', '<input name="a_pin2" type="password" inputmode="numeric" maxlength="8">')}</div>
 <h3 style="margin-top:18px">યુઝર ૨ – સ્ટાફ / ઓપરેટર</h3><div class="fg c2">${fl('નામ *', '<input name="s_name" required>')}${fl('યુઝરનેમ (અંગ્રેજીમાં) *', '<input name="s_user" value="operator" autocapitalize="none">')}${fl('PIN (4–8 અંક) *', '<input name="s_pin" type="password" inputmode="numeric" maxlength="8">')}${fl('PIN ફરી *', '<input name="s_pin2" type="password" inputmode="numeric" maxlength="8">')}</div>
 <h3 style="margin-top:18px">રોકડ અને બેંક – શરૂઆતની બાકી</h3><p class="sm mut" style="margin-top:0">નાણાકીય વર્ષની શરૂઆતની તારીખે હાથ પરની રોકડ અને બેંક બેલેન્સ. ન હોય તો 0 રાખો.</p><div class="fg c2">${fl('રોકડ (₹)', '<input name="ob1001" type="number" step="any" value="0">')}<div></div>${fl('બેંક ખાતું 1 – નામ', '<input name="n1002" placeholder="દા.ત. SBI બેંક">')}${fl('બેંક ખાતું 1 – બાકી (₹)', '<input name="ob1002" type="number" step="any" value="0">')}${fl('બેંક ખાતું 2 – નામ', '<input name="n1003" placeholder="દા.ત. HDFC બેંક">')}${fl('બેંક ખાતું 2 – બાકી (₹)', '<input name="ob1003" type="number" step="any" value="0">')}</div>
 <p class="sm mut">પ્રોડક્ટ્સનો શરૂઆતનો સ્ટોક અને ગ્રાહક/સપ્લાયરની શરૂઆતની બાકી, તેમને ઉમેરતી વખતે લખી શકાશે.</p>
 <button class="btn p" type="submit" style="width:100%;justify-content:center;min-height:46px">${ic('check')}સેટઅપ પૂર્ણ કરો</button><p class="sm bad" id="setupErr" style="min-height:1.2em"></p></form></div>`;
  icons();
  $('#setupForm').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), g = k => String(f.get(k) || '').trim(); const err = $('#setupErr'); err.textContent = '';
    if (g('a_pin') !== g('a_pin2') || g('s_pin') !== g('s_pin2')) { err.textContent = 'PIN અને “PIN ફરી” સરખા નથી'; return; }
    const fy = g('fy_start'); if (!/^\d{4}-\d{2}-\d{2}$/.test(fy)) { err.textContent = 'નાણાકીય વર્ષની તારીખ પસંદ કરો'; return; }
    const data = { company_name: g('company_name'), address: g('address'), mobile: g('mobile'), email: g('email'), upi_id: g('upi_id'), bank_details: g('bank_details'), fy_start: fy.slice(0, 8) + '01',
      admin: { display_name: g('a_name'), username: g('a_user'), pin: g('a_pin') }, staff: { display_name: g('s_name'), username: g('s_user'), pin: g('s_pin') },
      accounts: [{ account_id: '1001', opening_balance: g('ob1001') }, { account_id: '1002', name: g('n1002'), opening_balance: g('ob1002') }, { account_id: '1003', name: g('n1003'), opening_balance: g('ob1003') }] };
    busy(1); try { await api('initialize', data); STATUS = await api('status'); U.loginUser = data.admin.username.toLowerCase(); loginView(); toast('સેટઅપ પૂર્ણ – હવે એડમિન PIN થી લૉગિન કરો'); } catch (x) { err.textContent = x.message; } finally { busy(-1); } };
}

/* ================= EVENTS ================= */
const app = $('#app');
app.addEventListener('click', async e => {
  const t = e.target.closest('[data-go],[data-act],[data-tab],[data-click],[data-sort],[data-more],[data-period],[data-del],[data-lu]'); if (!t) return; const ds = t.dataset;
  try {
    if (ds.lu) { U.loginUser = ds.lu; document.querySelectorAll('.ut button').forEach(b => b.classList.toggle('on', b === t)); $('#pinIn').focus(); return; }
    if (ds.go) { if (ds.go === 'saleNew' || ds.go === 'purNew') F = null; go(ds.go, ds.arg); return; }
    if (ds.click) { const [v, a] = ds.click.split('|'); if (!v) return; if (v === 'editProd') { openProd(a); return; } if (v === 'rcptView') { rcptView(a); return; } go(v, a); return; }
    if (ds.tab) { const [k, v] = ds.tab.split('|'); U.tab[k] = v; render(); return; }
    if (ds.sort) { const [id, k] = ds.sort.split('|'); if (!k) return; const s = U.sort[id]; U.sort[id] = { k, d: s && s.k === k ? -s.d : 1 }; render(); return; }
    if (ds.more) { U.lim[ds.more] = (U.lim[ds.more] || 40) + 100; render(); return; }
    if (ds.period) { U.period = ds.period; if (ds.period === 'custom' && !U.from) { U.from = TODAY.slice(0, 8) + '01'; U.to = TODAY; } render(); return; }
    if (ds.del != null) { F.items.splice(+ds.del, 1); if (!F.items.length) F.items.push(blankItem()); render(); return; }
    const a = ds.act;
    if (a === 'saveApi') { const v = $('#apiIn').value.trim(); if (!/^https:\/\/script\.google\.com\//.test(v)) { toast('સાચું Apps Script URL પેસ્ટ કરો', 1); return; } LSset('vh_api', v); location.reload(); return; }
    if (a === 'logout') { try { await api('logout'); } catch (x) {} SESSION = null; LSset('vh_session', null); D = null; closeSb(); STATUS = null; boot(); return; }
    if (a === 'install') { if (INSTALL) { INSTALL.prompt(); INSTALL = null; } return; }
    if (a === 'more') { $('#sb').classList.add('open'); $('#scrim').classList.add('on'); return; }
    if (a === 'sync') { syncPanel(); return; }
    if (a === 'flush') { mclose(); await flush(true); return; }
    if (a === 'clearFailed') { LSset('vh_failed', []); mclose(); render(); return; }
    if (a === 'quick') { modal('નવી એન્ટ્રી', `<div class="sheet">${[['saleNew', 'નવું વેચાણ બિલ', 'receipt', 'go'], ['purNew', 'નવી ખરીદી', 'shopping-cart', 'go'], ['newRcpt', 'પેમેન્ટ મળ્યું', 'arrow-down-left', 'act'], ['newPay', 'સપ્લાયરને ચુકવણી', 'arrow-up-right', 'act'], ['newExp', 'ખર્ચ ઉમેરો', 'banknote', 'act'], ['newSRet', 'વેચાણ પરત', 'undo-2', 'act']].map(([k, l, i, ty]) => `<a data-${ty}="${k}">${ic(i)}${l}</a>`).join('')}</div>`, ''); return; }
    if (a === 'addItem') { F.items.push(blankItem()); render(); return; }
    if (a === 'clearForm') { const v = U.view === 'saleNew' ? 'sales' : 'pur'; F = null; go(v); return; }
    if (a === 'saleFor') { F = { kind: 'sale', date: TODAY, cust: ds.id, items: [blankItem()], recv: '', mode: 'રોકડ', acct: '', note: '' }; go('saleNew'); return; }
    if (a === 'saveSale') {
      if (t.disabled || BUSY) return; const f = F; if (!f.cust) { toast('કૃપા કરી ગ્રાહક પસંદ કરો', 1); return; }
      const items = f.items.filter(i => i.pid && +i.qty > 0).map(i => ({ product_id: i.pid, qty: +i.qty, rate: +i.rate || 0, discount_pct: +i.disc || 0 })); if (!items.length) { toast('ઓછામાં ઓછો એક માલ ઉમેરો', 1); return; }
      document.querySelectorAll('[data-act=saveSale]').forEach(b => b.disabled = true);
      try { const r = await mutate('sale', { date: f.date, customer_id: f.cust, items, received: +f.recv || 0, mode: f.mode, account_id: f.acct || acForMode(f.mode), notes: f.note }, 'બિલ – ' + C(f.cust).name); F = null; if (r) { toast('બિલ ' + r.doc_no + ' સેવ થયું – સ્ટોક અને ખાતાં અપડેટ થયાં'); go('inv', r.id); } else go('sales'); }
      finally { document.querySelectorAll('[data-act=saveSale]').forEach(b => b.disabled = false); } return;
    }
    if (a === 'savePur') {
      if (BUSY) return; const f = F; if (!f.sup) { toast('કૃપા કરી સપ્લાયર પસંદ કરો', 1); return; } if (!f.supInv.trim()) { toast('સપ્લાયર બિલ નંબર લખો', 1); return; }
      const items = f.items.filter(i => i.pid && +i.qty > 0).map(i => ({ product_id: i.pid, qty: +i.qty, rate: +i.rate || 0, discount_pct: +i.disc || 0, gst_rate: +i.gst || 0 })); if (!items.length) { toast('ઓછામાં ઓછો એક માલ ઉમેરો', 1); return; }
      const r = await mutate('purchase', { date: f.date, supplier_id: f.sup, supplier_invoice_no: f.supInv.trim(), supplier_invoice_date: f.supDate, items, freight: +f.freight || 0, paid: +f.paidNow || 0, mode: f.mode, account_id: f.acct || acForMode(f.mode), notes: f.note }, 'ખરીદી – ' + S(f.sup).name + ' ' + f.supInv);
      F = null; if (r) { toast('ખરીદી ' + r.doc_no + ' સેવ થઈ – સ્ટોક વધ્યો, સરેરાશ પડતર અપડેટ થઈ'); go('purView', r.id); } else go('pur'); return;
    }
    if (a === 'mclose') { mclose(); return; }
    if (a === 'msave') { if (!M.save || BUSY) return; t.disabled = true; try { const r = await M.save(); mclose(); if (r !== null) toast('સફળતાપૂર્વક સેવ થયું'); render(); } finally { t.disabled = false; } return; }
    if (a === 'newRcpt') { mclose(); if (!CU.length) { toast('પહેલા ગ્રાહક ઉમેરો', 1); return; } openRcpt(ds.id); return; }
    if (a === 'newPay') { mclose(); if (!SU.length) { toast('પહેલા સપ્લાયર ઉમેરો', 1); return; } openPay(ds.id); return; }
    if (a === 'newExp') { mclose(); openExp(); return; }
    if (a === 'newSRet') { mclose(); openRet('s'); return; } if (a === 'newPRet') { openRet('p'); return; }
    if (a === 'newParty') { openParty(ds.k); return; } if (a === 'editParty') { openParty(ds.k, ds.id); return; }
    if (a === 'editProd') { if (!isAdmin()) return; openProd(ds.id); return; } if (a === 'adj') { openAdj(); return; } if (a === 'trf') { openTrf(); return; } if (a === 'rcptView') { rcptView(ds.id); return; }
    if (a === 'dup') { U.tab.dup = !U.tab.dup; render(); return; }
    if (a === 'print') { doPrint(); return; }
    if (a === 'printModal') { document.body.classList.add('print-modal'); doPrint(); setTimeout(() => document.body.classList.remove('print-modal'), 800); return; }
    if (a === 'statement') { doPrint(); return; }
    if (a === 'xls') { exportCsv(); return; }
    if (a === 'cancelDoc') { const { t: ty, id, no } = ds; modal('રદ કરો – ' + no, `<div class="note w" style="margin-bottom:12px">${ic('triangle-alert')}<div>દસ્તાવેજ કાઢી નાખવામાં નહીં આવે. તેની સામે રિવર્સલ એન્ટ્રી બનશે${ty === 'SALE' ? ', સ્ટોક પાછો ઉમેરાશે અને મળેલ રકમ ગ્રાહકની એડવાન્સ/બીજા બિલ સામે જમા થશે' : ty === 'PURCHASE' ? ' અને સ્ટોક ઘટશે' : ''}. ઓડિટ લોગમાં નોંધ થશે.</div></div>${fl('રદ કરવાનું કારણ *', '<input name="reason">')}`, `<button class="btn" data-act="mclose">પાછા</button><button class="btn p" data-act="msave" style="background:var(--bad);border-color:var(--bad)">${ic('ban')}હા, રદ કરો</button>`,
      () => { if (!val('reason').trim()) throw new Error('કારણ લખવું ફરજિયાત છે'); return guardOnline(() => mutate('cancelDoc', { doc_type: ty, doc_id: id, reason: val('reason') }, 'રદ ' + no)); }); return; }
    if (a === 'corrReq') { const { t: ty, id, no } = ds; modal('સુધારા વિનંતી – ' + no, fl('શું ખોટું છે? *', '<textarea name="why" rows="3" style="border:1px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px"></textarea>'), null, () => { if (!val('why').trim()) throw new Error('વિગત લખો'); return guardOnline(() => api('requestCorrection', { doc_type: ty, doc_id: id, doc_no: no, description: val('why') }).then(() => reload(true))); }); return; }
    if (a === 'resolve') { const st = ds.s; modal(st === 'APPROVED' ? 'વિનંતી મંજૂર કરો' : 'વિનંતી નામંજૂર કરો', fl('નોંધ', '<input name="note">'), null, () => guardOnline(() => api('resolveCorrection', { request_id: ds.id, status: st, note: val('note') }).then(() => reload(true)))); return; }
    if (a === 'neg') { await guardOnline(() => api('updateSettings', { allow_negative_stock: allowNeg() ? 'FALSE' : 'TRUE' }).then(() => reload(true))); toast('સેટિંગ સેવ થયું'); return; }
    if (a === 'saveCo') { const f = new FormData($('#coForm')); const o = {}; ['company_name', 'mobile', 'email', 'address', 'state', 'upi_id', 'bank_details', 'invoice_footer'].forEach(k => o[k] = String(f.get(k) || '')); if (!o.company_name.trim()) { toast('કંપનીનું નામ લખો', 1); return; } await guardOnline(() => api('updateSettings', o).then(() => reload(true))); toast('કંપની વિગત સેવ થઈ'); return; }
    if (a === 'rmLogo') { await guardOnline(() => api('updateSettings', { logo_data: '' }).then(() => reload(true))); return; }
    if (a === 'addExpCat') { modal('નવો ખર્ચ પ્રકાર', fl('નામ *', '<input name="name">'), null, () => guardOnline(() => api('addExpenseCategory', { name: val('name') }).then(() => reload(true)))); return; }
    if (a === 'addAccount') { modal('નવું રોકડ / બેંક ખાતું', `<div class="fg c2">${fl('ખાતાનું નામ *', '<input name="name" placeholder="દા.ત. બેંક ઓફ બરોડા">', 'w2')}${fl('પ્રકાર', sel('kind', [['bank', 'બેંક'], ['cash', 'રોકડ']], 'bank'))}${fl('ખાતા નં. (છેલ્લા 4 અંક)', '<input name="accno" maxlength="8">')}${fl('શરૂઆતની બાકી (' + dd(FY0) + ')', '<input type="number" step="any" name="ob" value="0">')}</div>`, null, () => mutate('addAccount', { name: val('name'), kind: val('kind'), account_no_masked: val('accno'), opening_balance: val('ob') }, 'નવું ખાતું')); return; }
    if (a === 'changePin') { modal('મારો PIN બદલો', `<div class="fg c2">${fl('જૂનો PIN', '<input name="old" type="password" inputmode="numeric">')}<div></div>${fl('નવો PIN (4–8 અંક)', '<input name="n1" type="password" inputmode="numeric">')}${fl('નવો PIN ફરી', '<input name="n2" type="password" inputmode="numeric">')}</div>`, null, () => { if (val('n1') !== val('n2')) throw new Error('નવો PIN બંને વખત સરખો લખો'); return guardOnline(() => api('changePin', { old_pin: val('old'), new_pin: val('n1') })); }); return; }
    if (a === 'resetPin') { const u = USERS[ds.id]; modal('PIN બદલો – ' + u.name, `<div class="fg c2">${fl('નવો PIN (4–8 અંક)', '<input name="n1" type="password" inputmode="numeric">')}${fl('નવો PIN ફરી', '<input name="n2" type="password" inputmode="numeric">')}</div><p class="sm mut">${esc(u.name)} ને બધા ફોનમાંથી લૉગઆઉટ કરાશે.</p>`, null, () => { if (val('n1') !== val('n2')) throw new Error('નવો PIN બંને વખત સરખો લખો'); return guardOnline(() => api('resetPin', { user_id: ds.id, new_pin: val('n1') })); }); return; }
    if (a === 'backup') { const r = await guardOnline(() => api('backupNow')); await reload(true); toast('બેકઅપ બન્યો: ' + r.at); return; }
    if (a === 'repair') { const r = await guardOnline(() => api('repair')); await reload(true); toast('ડેટા ચકાસણી પૂર્ણ' + (r.removed ? ' – ' + r.removed + ' અધૂરી લાઇન દૂર કરી' : ' – બધું બરાબર છે')); return; }
  } catch (err) { toast(err.message || String(err), 1); }
});
app.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.q != null) { U.q[t.dataset.q] = t.value; U.lim = {}; const pos = t.selectionStart; render(); const n = $(`[data-q="${t.dataset.q}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } return; }
  if (t.dataset.f && F) { F[t.dataset.f] = t.value; if (t.tagName === 'SELECT') render(); else softRender(t); return; }
  if (t.dataset.it && F) { const [k, f] = t.dataset.it.split('|'); F.items[+k][f] = t.value; if (f === 'pid') { const p = PRALL.find(x => x.id === t.value); if (p) { if (F.kind === 'sale') F.items[+k].rate = p.sell || ''; else { F.items[+k].rate = p.buy || ''; F.items[+k].gst = p.gst; } } render(); } else softRender(t); }
});
function softRender(t) { const sel = t.dataset.it ? `[data-it="${t.dataset.it}"]` : `[data-f="${t.dataset.f}"]`; const pos = t.selectionStart; render(); const n = $(sel); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } }
app.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.from != null) { U.from = t.value; render(); } if (t.dataset.to != null) { U.to = t.value; render(); }
  if (t.dataset.rq) { U.q[t.dataset.rq] = t.value; render(); } if (t.dataset.tabsel) { U.tab[t.dataset.tabsel] = t.value; render(); }
  if (t.dataset.logo != null && t.files && t.files[0]) {
    const img = new Image(), rd = new FileReader();
    rd.onload = () => { img.onload = async () => { const c = document.createElement('canvas'), m = 180, s = Math.min(1, m / Math.max(img.width, img.height)); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); const data = c.toDataURL('image/jpeg', .85);
      try { await guardOnline(() => api('updateSettings', { logo_data: data }).then(() => reload(true))); toast('લોગો સેવ થયો'); } catch (er) { toast(er.message, 1); } }; img.src = rd.result; }; rd.readAsDataURL(t.files[0]);
  }
});
$('#scrim').onclick = closeSb; $('#mMenu').onclick = () => { $('#sb').classList.add('open'); $('#scrim').classList.add('on'); }; $('#mX').onclick = mclose;
$('#sync').onclick = () => syncPanel();
function syncPanel() {
  const q = QUEUE(), f = LSget('vh_failed', []);
  modal('સિંક સ્થિતિ', `<p class="sm">${navigator.onLine ? 'ઇન્ટરનેટ ચાલુ છે.' : 'ઇન્ટરનેટ બંધ છે – બાકી એન્ટ્રી ઇન્ટરનેટ આવતાં આપોઆપ મોકલાશે.'}${STALE ? ' દેખાતો ડેટા જૂનો છે.' : ''}</p>
 <h3>બાકી-સિંક (${q.length})</h3>${q.length ? q.map(i => `<div class="lc" style="cursor:default"><div><div class="t">${esc(i.label)}</div><div class="m">${esc(i.ts.slice(0, 16).replace('T', ' '))} · હજુ સર્વર પર સેવ નથી</div></div></div>`).join('') : '<div class="mut sm">કંઈ બાકી નથી</div>'}
 ${f.length ? `<h3 style="margin-top:14px" class="bad">સેવ ન થઈ શકી (${f.length})</h3>${f.map(i => `<div class="lc" style="cursor:default"><div><div class="t">${esc(i.label)}</div><div class="m bad">${esc(i.error)}</div></div></div>`).join('')}<p class="sm mut">આ એન્ટ્રી ફરીથી સાચી વિગત સાથે કરો.</p>` : ''}`,
    `${f.length ? '<button class="btn" data-act="clearFailed">નિષ્ફળ યાદી સાફ કરો</button>' : ''}<button class="btn p" data-act="flush">${ic('refresh-cw')}હવે સિંક કરો / તાજું કરો</button>`);
  M.save = null;
}
let INSTALL = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; const l = $('#instLink'); if (l) l.style.display = ''; });
window.addEventListener('online', () => { render(); flush(); });
window.addEventListener('offline', () => { render(); toast('ઇન્ટરનેટ બંધ – નવી એન્ટ્રી બાકી-સિંકમાં રહેશે', 1); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SESSION && navigator.onLine && BOOT && !BUSY && !$('#modal').classList.contains('on') && !F) reload(true).catch(() => {}); });
window.addEventListener('beforeunload', e => { if (QUEUE().length) { e.preventDefault(); e.returnValue = ''; } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

async function boot() {
  render();
  if (!API) return;
  try { STATUS = await api('status'); } catch (e) { if (SESSION && buildOffline()) { U.role = SESSION.user.role === 'ADMIN' ? 'admin' : 'staff'; render(); return; } $('#login').innerHTML = `<div class="lbox" style="text-align:center"><h2>સર્વર સાથે જોડાણ ન થયું</h2><p class="sm">${esc(e.message)}</p><button class="btn p" onclick="location.reload()">ફરી પ્રયાસ કરો</button></div>`; $('#login').style.display = 'grid'; return; }
  if (!STATUS.initialized) { SESSION = null; gate(); return; }
  if (SESSION) {
    U.role = SESSION.user.role === 'ADMIN' ? 'admin' : 'staff';
    const h = decodeURIComponent((location.hash || '').slice(1)); if (h) { const i = h.indexOf('-'); const v = i > 0 ? h.slice(0, i) : h; if (V[v]) { U.view = v; U.arg = i > 0 ? h.slice(i + 1) : null; } }
    try { busy(1); await reload(); flush(); } catch (e) { if (e.code === 'AUTH') { gate(); toast(e.message, 1); } else if (buildOffline()) render(); else { toast(e.message, 1); gate(); } } finally { busy(-1); }
  } else gate();
}
boot();
}
