/**
 * વેપાર હિસાબ – Google Apps Script backend (API + database)
 * Version 1.0.0
 *
 * Setup (once): run `setup` from the editor, approve permissions, then Deploy → Web app
 * (Execute as: Me, Who has access: Anyone). Paste the /exec URL into the frontend config.
 *
 * Every money/stock change goes through `run_()`: one script lock, one Transactions row,
 * a balanced journal, stock ledger moves, cache updates, audit row. Any error rolls the
 * written rows back while the lock is still held.
 */
var APP_VERSION = '1.0.0';
var TZ = 'Asia/Kolkata';

var SCHEMA = {
  Settings: ['key', 'value', 'updated_by', 'updated_at'],
  Users: ['user_id', 'username', 'display_name', 'role', 'pin_hash', 'pin_salt', 'active', 'failed_attempts', 'locked_until', 'created_at', 'last_login_at'],
  Sessions: ['token', 'user_id', 'created_at', 'expires_at', 'device', 'revoked'],
  Products: ['product_id', 'sku', 'name', 'category', 'hsn', 'unit', 'purchase_gst_rate', 'sale_gst_rate', 'purchase_price', 'selling_price', 'min_stock', 'opening_qty', 'opening_rate', 'current_qty', 'avg_cost', 'stock_value', 'last_cost', 'status', 'created_at', 'updated_at', 'version'],
  Customers: ['customer_id', 'name', 'mobile', 'address', 'city', 'state', 'gstin', 'opening_balance', 'credit_limit', 'balance', 'notes', 'status', 'created_by', 'created_at', 'version'],
  Suppliers: ['supplier_id', 'name', 'contact_person', 'mobile', 'address', 'city', 'state', 'gstin', 'opening_balance', 'credit_days', 'balance', 'notes', 'status', 'created_by', 'created_at', 'version'],
  Accounts: ['account_id', 'name', 'type', 'sub_type', 'is_cash_bank', 'bank_name', 'account_no_masked', 'opening_balance', 'balance', 'is_system', 'active'],
  Transactions: ['txn_id', 'txn_type', 'doc_no', 'doc_date', 'status', 'idempotency_key', 'created_by', 'created_at', 'posted_at', 'reverses_txn_id', 'reversed_by_txn_id', 'result_json'],
  NumberSeries: ['series_key', 'fy', 'doc_type', 'format', 'last_no', 'active'],
  Sales: ['sale_id', 'txn_id', 'invoice_no', 'invoice_date', 'doc_type', 'customer_id', 'customer_name_snap', 'customer_address_snap', 'gross_amount', 'discount_amount', 'taxable_amount', 'tax_amount', 'round_off', 'total_amount', 'amount_received', 'returns_credit', 'balance_due', 'payment_status', 'cogs_amount', 'status', 'cancel_reason', 'cancelled_by', 'cancelled_at', 'notes', 'created_by', 'created_at'],
  SalesItems: ['sale_item_id', 'sale_id', 'line_no', 'product_id', 'product_name_snap', 'unit', 'qty', 'rate', 'discount_pct', 'discount_amount', 'net_amount', 'tax_rate', 'cgst', 'sgst', 'igst', 'cost_rate', 'cost_amount'],
  Purchases: ['purchase_id', 'txn_id', 'purchase_no', 'entry_date', 'doc_type', 'supplier_id', 'supplier_invoice_no', 'supplier_invoice_date', 'supplier_gstin_snap', 'basic_amount', 'discount_amount', 'gst_on_bill', 'freight_other', 'round_off', 'total_amount', 'amount_paid', 'returns_debit', 'balance_due', 'payment_status', 'itc_eligible', 'reverse_charge', 'status', 'cancel_reason', 'notes', 'created_by', 'created_at'],
  PurchaseItems: ['purchase_item_id', 'purchase_id', 'line_no', 'product_id', 'qty', 'rate', 'discount_pct', 'basic_amount', 'gst_rate', 'gst_amount', 'freight_share', 'landed_amount', 'landed_rate', 'avg_cost_after'],
  Payments: ['payment_id', 'txn_id', 'voucher_no', 'direction', 'payment_date', 'party_type', 'party_id', 'amount', 'mode', 'cash_bank_account_id', 'reference_no', 'against_doc', 'notes', 'status', 'cancel_reason', 'created_by', 'created_at'],
  PaymentAllocations: ['allocation_id', 'payment_id', 'doc_type', 'doc_id', 'amount', 'created_at'],
  Expenses: ['expense_id', 'txn_id', 'expense_no', 'expense_date', 'category_id', 'description', 'amount', 'gst_amount', 'mode', 'cash_bank_account_id', 'reference_no', 'vendor_name', 'notes', 'status', 'cancel_reason', 'created_by', 'created_at'],
  ExpenseCategories: ['category_id', 'name', 'account_id', 'is_default', 'active'],
  SalesReturns: ['return_id', 'txn_id', 'return_no', 'return_date', 'sale_id', 'customer_id', 'goods_received', 'reason', 'gross_amount', 'round_off', 'total_credit', 'status', 'created_by', 'created_at'],
  SalesReturnItems: ['id', 'return_id', 'sale_item_id', 'product_id', 'qty', 'rate', 'amount', 'cost_rate', 'cost_amount'],
  PurchaseReturns: ['return_id', 'txn_id', 'return_no', 'return_date', 'purchase_id', 'supplier_id', 'reason', 'total_debit', 'round_off', 'supplier_note_ref', 'status', 'created_by', 'created_at'],
  PurchaseReturnItems: ['id', 'return_id', 'purchase_item_id', 'product_id', 'qty', 'landed_rate', 'amount'],
  StockAdjustments: ['adj_id', 'txn_id', 'adj_no', 'adj_date', 'product_id', 'qty_change', 'rate', 'value', 'reason', 'created_by', 'created_at'],
  Transfers: ['transfer_id', 'txn_id', 'transfer_no', 'transfer_date', 'from_account_id', 'to_account_id', 'amount', 'reference', 'notes', 'status', 'cancel_reason', 'created_by', 'created_at'],
  StockLedger: ['move_id', 'txn_id', 'move_date', 'product_id', 'move_type', 'source_doc_type', 'source_doc_id', 'source_line_id', 'qty_in', 'qty_out', 'rate', 'value_change', 'balance_qty', 'balance_value', 'avg_cost_after'],
  Journal: ['journal_id', 'txn_id', 'journal_date', 'source_doc_type', 'source_doc_id', 'doc_no', 'narration', 'total_debit', 'total_credit', 'is_reversal', 'reverses_journal_id'],
  JournalItems: ['item_id', 'journal_id', 'txn_id', 'journal_date', 'account_id', 'party_type', 'party_id', 'debit', 'credit', 'narration'],
  CorrectionRequests: ['request_id', 'doc_type', 'doc_id', 'doc_no', 'requested_by', 'requested_at', 'description', 'status', 'resolved_by', 'resolved_at', 'resolution_note'],
  AuditLog: ['log_id', 'ts', 'user_id', 'action', 'entity_type', 'entity_id', 'doc_no', 'before_json', 'after_json', 'reason', 'device']
};

var NUMS = {};
('purchase_gst_rate sale_gst_rate purchase_price selling_price min_stock opening_qty opening_rate current_qty avg_cost stock_value last_cost version ' +
 'opening_balance credit_limit balance credit_days failed_attempts last_no gross_amount discount_amount taxable_amount tax_amount round_off total_amount ' +
 'amount_received returns_credit balance_due cogs_amount line_no qty rate discount_pct net_amount tax_rate cgst sgst igst cost_rate cost_amount basic_amount ' +
 'gst_on_bill freight_other amount_paid returns_debit gst_rate gst_amount freight_share landed_amount landed_rate avg_cost_after amount total_credit total_debit ' +
 'qty_change value qty_in qty_out value_change balance_qty balance_value debit credit').split(' ').forEach(function (k) { NUMS[k] = 1; });
var BOOL_RE = /^(is_|active$|revoked$|goods_received$|itc_eligible$|reverse_charge$)/;
var TS_RE = /(_at$|^ts$|locked_until)/;

var DEFAULT_ACCOUNTS = [
  ['1001', 'રોકડ ખાતું', 'ASSET', 'CASH', true], ['1002', 'બેંક ખાતું 1', 'ASSET', 'BANK', true], ['1003', 'બેંક ખાતું 2', 'ASSET', 'BANK', true],
  ['1100', 'ગ્રાહકો પાસે લેણાં (દેવાદારો)', 'ASSET', 'RECEIVABLE', false], ['1200', 'સ્ટોક (માલ)', 'ASSET', 'INVENTORY', false],
  ['1300', 'ઇનપુટ GST (નોંધણી પછી)', 'ASSET', 'OTHER', false, false],
  ['2000', 'સપ્લાયરને દેવાં (લેણદારો)', 'LIABILITY', 'PAYABLE', false], ['2100', 'આઉટપુટ GST (નોંધણી પછી)', 'LIABILITY', 'OTHER', false, false],
  ['3000', 'મૂડી ખાતું', 'EQUITY', 'OTHER', false], ['3100', 'ઉપાડ ખાતું', 'EQUITY', 'OTHER', false],
  ['4000', 'વેચાણ ખાતું', 'INCOME', 'OTHER', false], ['4010', 'વેચાણ પરત ખાતું', 'INCOME', 'OTHER', false],
  ['5000', 'વેચેલ માલની પડતર', 'EXPENSE', 'COGS', false], ['5100', 'સ્ટોક ઘટ / નુકસાન', 'EXPENSE', 'OTHER', false],
  ['6990', 'રાઉન્ડ ઓફ', 'EXPENSE', 'OTHER', false]
];
var DEFAULT_EXPENSES = ['ઓફિસ / ગોડાઉન ભાડું', 'મુસાફરી ખર્ચ', 'ઇંધણ (પેટ્રોલ-ડીઝલ)', 'વાહન મરામત', 'ટેલિફોન અને ઇન્ટરનેટ', 'હમાલી (લોડિંગ-અનલોડિંગ)', 'ટ્રાન્સપોર્ટ ભાડું', 'પગાર', 'લાઇટ બિલ', 'ઓફિસ ખર્ચ', 'પરચૂરણ ખર્ચ'];
var SERIES = { INV: 'COMMERCIAL_INVOICE', PUR: 'PURCHASE', RCT: 'RECEIPT', PAY: 'PAYMENT', EXP: 'EXPENSE', SR: 'SALES_RETURN', PR: 'PURCHASE_RETURN', TRF: 'TRANSFER', ADJ: 'ADJUSTMENT', OPN: 'OPENING', CAN: 'CANCELLATION' };
var MODES = ['રોકડ', 'UPI', 'બેંક ટ્રાન્સફર', 'ચેક', 'અન્ય'];

/* ============================ HTTP ============================ */
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'vepar-hisab', version: APP_VERSION })).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: 'ખોટી વિનંતી' }); }
  try { return out_({ ok: true, data: route_(req) }); }
  catch (x) {
    if (!x.user) { try { console.error(x && x.stack || x); } catch (y) {} }
    return out_({ ok: false, error: x.user ? x.message : 'સર્વર ભૂલ: ' + (x && x.message || x), code: x.code || '' });
  }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function E(msg, code) { var e = new Error(msg); e.user = true; e.code = code || ''; throw e; }

var PUBLIC = { status: 1, login: 1, initialize: 1 };
var ADMIN = { addProduct: 1, updateProduct: 1, adjustStock: 1, cancelDoc: 1, resolveCorrection: 1, updateSettings: 1, addAccount: 1, addExpenseCategory: 1, resetPin: 1, backupNow: 1, repair: 1, updateParty: 1 };
var POSTING = { sale: 1, purchase: 1, receipt: 1, payment: 1, expense: 1, transfer: 1, salesReturn: 1, purchaseReturn: 1, adjustStock: 1, cancelDoc: 1, addCustomer: 1, addSupplier: 1, addProduct: 1, addAccount: 1 };

function route_(req) {
  var a = req.action, d = req.data || {};
  if (a === 'status') return status_();
  if (a === 'login') return login_(d);
  if (a === 'initialize') return withLock_(function () { return initialize_(d); });
  var u = auth_(req.token);
  if (ADMIN[a] && u.role !== 'ADMIN') E('આ કામ ફક્ત એડમિન કરી શકે છે', 'FORBIDDEN');
  switch (a) {
    case 'bootstrap': return bootstrap_(u);
    case 'logout': return logout_(req.token);
    case 'changePin': return withLock_(function () { return changePin_(u, d); });
    case 'resetPin': return withLock_(function () { return resetPin_(u, d); });
    case 'updateSettings': return withLock_(function () { return updateSettings_(u, d); });
    case 'updateProduct': return withLock_(function () { return updateProduct_(u, d); });
    case 'updateParty': return withLock_(function () { return updateParty_(u, d); });
    case 'addExpenseCategory': return withLock_(function () { return addExpenseCategory_(u, d); });
    case 'requestCorrection': return withLock_(function () { return requestCorrection_(u, d); });
    case 'resolveCorrection': return withLock_(function () { return resolveCorrection_(u, d); });
    case 'backupNow': return backupNow();
    case 'repair': return withLock_(function () { return repair_(u); });
  }
  if (POSTING[a]) return run_(a, u, req.key, d);
  E('અજાણી ક્રિયા: ' + a);
}

/* ============================ DATA LAYER ============================ */
var _ss = null, _T = {}, _TX = null, _settings = null;
function SS_() {
  if (_ss) return _ss;
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('SHEET_ID');
  _ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!_ss) { _ss = SpreadsheetApp.create('વેપાર હિસાબ – ડેટાબેઝ'); props.setProperty('SHEET_ID', _ss.getId()); }
  return _ss;
}
function norm_(v, k, n) {
  if (NUMS[k] && n !== 'Settings') { var x = Number(v); return isFinite(x) ? x : 0; }
  if (BOOL_RE.test(k)) return v === true || v === 'TRUE' || v === 'true' || v === 1;
  if (v instanceof Date) return Utilities.formatDate(v, TZ, TS_RE.test(k) ? "yyyy-MM-dd'T'HH:mm:ss" : 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v);
}
function tbl_(n) {
  if (_T[n]) return _T[n];
  var sh = SS_().getSheetByName(n);
  if (!sh) E('ડેટાબેઝ શીટ મળી નથી: ' + n + ' (setup ચલાવો)');
  var h = SCHEMA[n], last = sh.getLastRow();
  var vals = last > 1 ? sh.getRange(2, 1, last - 1, h.length).getValues() : [];
  var rows = [];
  for (var i = 0; i < vals.length; i++) {
    var o = { _r: i + 2 };
    for (var j = 0; j < h.length; j++) o[h[j]] = norm_(vals[i][j], h[j], n);
    rows.push(o);
  }
  _T[n] = { sh: sh, h: h, rows: rows };
  return _T[n];
}
function rows_(n) { return tbl_(n).rows; }
function find_(n, k, v) { var r = rows_(n); for (var i = 0; i < r.length; i++) if (r[i][k] === v) return r[i]; return null; }
function cell_(v) { return v === undefined || v === null ? '' : (typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v); }
function append_(n, objs) {
  if (!objs.length) return;
  var t = tbl_(n), start = t.sh.getLastRow() + 1;
  var data = objs.map(function (o) { return t.h.map(function (k) { return cell_(o[k]); }); });
  t.sh.getRange(start, 1, data.length, t.h.length).setValues(data);
  objs.forEach(function (o, i) { var c = { _r: start + i }; t.h.forEach(function (k) { c[k] = norm_(o[k] === undefined ? '' : o[k], k, n); }); t.rows.push(c); });
  if (_TX) _TX.log.push({ t: 'app', n: n, start: start, count: data.length });
}
function update_(n, row, patch) {
  var t = tbl_(n), old = t.h.map(function (k) { return cell_(row[k]); });
  for (var k in patch) row[k] = norm_(patch[k], k, n);
  t.sh.getRange(row._r, 1, 1, t.h.length).setValues([t.h.map(function (k) { return cell_(row[k]); })]);
  if (_TX) _TX.log.push({ t: 'upd', n: n, r: row._r, old: old, row: row });
}
function rollback_() {
  if (!_TX) return;
  for (var i = _TX.log.length - 1; i >= 0; i--) {
    var L = _TX.log[i];
    try {
      var sh = SS_().getSheetByName(L.n);
      if (L.t === 'app') sh.deleteRows(L.start, L.count);
      else sh.getRange(L.r, 1, 1, L.old.length).setValues([L.old]);
    } catch (x) { console.error('rollback failed', L, x); }
  }
  _T = {}; _settings = null;
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) E('બીજો યુઝર હમણાં સેવ કરી રહ્યો છે – થોડી સેકન્ડ પછી ફરી પ્રયાસ કરો', 'BUSY');
  try { _T = {}; _settings = null; return fn(); } finally { lock.releaseLock(); }
}

/* ============================ HELPERS ============================ */
function r2(x) { return Math.round((Number(x) + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100; }
function uid_(p) { return p + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function now_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function setting_(k) {
  if (!_settings) { _settings = {}; rows_('Settings').forEach(function (r) { _settings[r.key] = r.value; }); }
  return _settings[k] === undefined ? '' : _settings[k];
}
function setSetting_(k, v, u) {
  var r = find_('Settings', 'key', k);
  if (r) update_('Settings', r, { value: v, updated_by: u, updated_at: now_() });
  else append_('Settings', [{ key: k, value: v, updated_by: u, updated_at: now_() }]);
  if (_settings) _settings[k] = String(v);
}
function fyOf_(date) {
  var fs = setting_('fy_start') || '2026-04-01', sm = Number(fs.slice(5, 7)) || 4;
  var y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)), st = m >= sm ? y : y - 1;
  return String(st).slice(2) + '-' + String(st + 1).slice(2);
}
function nextNo_(key, date) {
  var fy = fyOf_(date), r = null, all = rows_('NumberSeries');
  for (var i = 0; i < all.length; i++) if (all[i].series_key === key && all[i].fy === fy) r = all[i];
  if (!r) { append_('NumberSeries', [{ series_key: key, fy: fy, doc_type: SERIES[key] || key, format: key + '/{FY}/{0000}', last_no: 0, active: true }]); r = all[all.length - 1]; }
  var n = r.last_no + 1;
  update_('NumberSeries', r, { last_no: n });
  return key + '/' + fy + '/' + ('0000' + n).slice(-Math.max(4, String(n).length));
}
function chkDate_(d, u) {
  var t = today_();
  if (!d) return t;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) E('તારીખ ખોટી છે');
  if (d > t) E('ભવિષ્યની તારીખ ચાલશે નહીં');
  var fs = setting_('fy_start');
  if (fs && d < fs) E('તારીખ ચાલુ નાણાકીય વર્ષ (' + fs + ') પહેલાંની ન હોઈ શકે');
  if (u.role !== 'ADMIN') {
    var lim = Utilities.formatDate(new Date(Date.now() - 3 * 864e5), TZ, 'yyyy-MM-dd');
    if (d < lim) E('સ્ટાફ ફક્ત છેલ્લા 3 દિવસની તારીખે એન્ટ્રી કરી શકે. જૂની તારીખ માટે એડમિનનો સંપર્ક કરો');
  }
  return d;
}
function num_(v, label, allowZero) {
  var n = Number(v);
  if (!isFinite(n) || n < 0 || (!allowZero && n === 0)) E(label + ' સાચી લખો');
  return n;
}
function txt_(v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 300); }
function prod_(pid) { var p = find_('Products', 'product_id', pid); if (!p || p.status !== 'ACTIVE') E('માલ મળ્યો નથી'); return p; }
function cust_(id) { var c = find_('Customers', 'customer_id', id); if (!c || c.status !== 'ACTIVE') E('કૃપા કરી ગ્રાહક પસંદ કરો'); return c; }
function supp_(id) { var s = find_('Suppliers', 'supplier_id', id); if (!s || s.status !== 'ACTIVE') E('કૃપા કરી સપ્લાયર પસંદ કરો'); return s; }
function acct_(id) { var a = find_('Accounts', 'account_id', id); if (!a || !a.active) E('ખાતું મળ્યું નથી: ' + id); return a; }
function cashAcct_(id) { var a = acct_(id); if (!a.is_cash_bank) E('રોકડ અથવા બેંક ખાતું પસંદ કરો'); return a; }
function mode_(m) { return MODES.indexOf(m) >= 0 ? m : 'અન્ય'; }
function avg_(p) { return p.current_qty > 0 ? p.stock_value / p.current_qty : (p.last_cost || p.purchase_price || 0); }
function audit_(u, action, etype, eid, docNo, reason, after) {
  append_('AuditLog', [{ log_id: uid_('L'), ts: now_(), user_id: u.user_id, action: action, entity_type: etype, entity_id: eid, doc_no: docNo || '', after_json: after ? JSON.stringify(after).slice(0, 4000) : '', reason: reason || '' }]);
}

/* ============================ POSTING ENGINE ============================ */
function run_(action, u, key, d) {
  return withLock_(function () {
    if (key) {
      var prev = rows_('Transactions').filter(function (t) { return t.idempotency_key === String(key); });
      for (var i = 0; i < prev.length; i++) if (prev[i].status === 'POSTED') { var r = JSON.parse(prev[i].result_json || '{}'); r.duplicate = true; return r; }
    }
    _TX = { id: uid_('T'), log: [], u: u, type: action };
    try {
      append_('Transactions', [{ txn_id: _TX.id, txn_type: action, status: 'PENDING', idempotency_key: key || '', created_by: u.user_id, created_at: now_() }]);
      var res = ACTIONS[action](d, u);
      var t = find_('Transactions', 'txn_id', _TX.id);
      update_('Transactions', t, { status: 'POSTED', posted_at: now_(), doc_no: res.doc_no || '', doc_date: res.date || '', result_json: JSON.stringify(res) });
      SpreadsheetApp.flush();
      _TX = null;
      return res;
    } catch (x) { rollback_(); _TX = null; throw x; }
  });
}
function journal_(date, srcType, srcId, docNo, narr, lines, revOf) {
  lines = lines.filter(function (l) { return r2(l.dr || 0) !== 0 || r2(l.cr || 0) !== 0; }).map(function (l) {
    var dr = r2(l.dr || 0), cr = r2(l.cr || 0);
    if (dr < 0) { cr = r2(cr - dr); dr = 0; } if (cr < 0) { dr = r2(dr - cr); cr = 0; }
    return { a: l.a, dr: dr, cr: cr, pt: l.pt || '', p: l.p || '' };
  });
  var td = 0, tc = 0; lines.forEach(function (l) { td += l.dr; tc += l.cr; }); td = r2(td); tc = r2(tc);
  if (Math.abs(td - tc) > 0.001) E('જર્નલ સંતુલિત નથી (' + docNo + '): ઉધાર ' + td + ' ≠ જમા ' + tc);
  if (!lines.length) return null;
  var jid = uid_('J');
  append_('Journal', [{ journal_id: jid, txn_id: _TX.id, journal_date: date, source_doc_type: srcType, source_doc_id: srcId, doc_no: docNo, narration: narr, total_debit: td, total_credit: tc, is_reversal: !!revOf, reverses_journal_id: revOf || '' }]);
  append_('JournalItems', lines.map(function (l) { return { item_id: uid_('JI'), journal_id: jid, txn_id: _TX.id, journal_date: date, account_id: l.a, party_type: l.pt, party_id: l.p, debit: l.dr, credit: l.cr, narration: narr }; }));
  lines.forEach(function (l) {
    var a = acct_(l.a); update_('Accounts', a, { balance: r2(a.balance + l.dr - l.cr) });
    if (l.pt === 'C') { var c = find_('Customers', 'customer_id', l.p); update_('Customers', c, { balance: r2(c.balance + l.dr - l.cr) }); }
    if (l.pt === 'S') { var s = find_('Suppliers', 'supplier_id', l.p); update_('Suppliers', s, { balance: r2(s.balance + l.cr - l.dr) }); }
  });
  return jid;
}
function roundLine_(diff) { return diff > 0 ? { a: '6990', cr: diff } : { a: '6990', dr: -diff }; }
function move_(date, p, type, srcType, srcId, lineId, qin, qout, dv) {
  var q = r2(p.current_qty + qin - qout), v = r2(p.stock_value + dv);
  if (Math.abs(q) < 1e-9) { q = 0; v = 0; }
  var patch = { current_qty: q, stock_value: v, updated_at: now_() };
  if (q > 0) patch.avg_cost = r2(v / q);
  update_('Products', p, patch);
  append_('StockLedger', [{ move_id: uid_('M'), txn_id: _TX.id, move_date: date, product_id: p.product_id, move_type: type, source_doc_type: srcType, source_doc_id: srcId, source_line_id: lineId, qty_in: qin, qty_out: qout, rate: (qin || qout) ? r2(Math.abs(dv) / (qin || qout)) : 0, value_change: r2(dv), balance_qty: q, balance_value: v, avg_cost_after: q > 0 ? r2(v / q) : r2(avg_(p)) }]);
}
function payStatus_(total, due) { return due <= 0.005 ? 'PAID' : (due < total - 0.005 ? 'PARTIAL' : 'UNPAID'); }
function allocate_(pt, partyId, amount, againstId, paymentId) {
  var left = r2(amount), n = pt === 'C' ? 'Sales' : 'Purchases', idk = pt === 'C' ? 'sale_id' : 'purchase_id', pk = pt === 'C' ? 'customer_id' : 'supplier_id', paidK = pt === 'C' ? 'amount_received' : 'amount_paid';
  var docs = rows_(n).filter(function (r) { return r[pk] === partyId && r.status === 'ACTIVE' && r.balance_due > 0.005 && isPosted_(r.txn_id); });
  docs.sort(function (a, b) { var x = (b[idk] === againstId) - (a[idk] === againstId); if (x) return x; var da = a.invoice_date || a.entry_date, db = b.invoice_date || b.entry_date; return da < db ? -1 : da > db ? 1 : 0; });
  var allocs = [];
  for (var i = 0; i < docs.length && left > 0.005; i++) {
    var r = docs[i], x = r2(Math.min(left, r.balance_due)), due = r2(r.balance_due - x), p = {};
    p[paidK] = r2(r[paidK] + x); p.balance_due = due; p.payment_status = payStatus_(r.total_amount, due);
    update_(n, r, p); left = r2(left - x);
    allocs.push({ allocation_id: uid_('A'), payment_id: paymentId, doc_type: pt === 'C' ? 'SALE' : 'PURCHASE', doc_id: r[idk], amount: x, created_at: now_() });
  }
  append_('PaymentAllocations', allocs);
}
var _posted = null;
function isPosted_(txn) { if (!_TX || txn === _TX.id) return true; var t = find_('Transactions', 'txn_id', txn); return !t || t.status === 'POSTED'; }

var ACTIONS = {};
ACTIONS.sale = function (d, u) {
  var c = cust_(d.customer_id), date = chkDate_(d.date, u);
  var items = (d.items || []).filter(function (i) { return i.product_id && Number(i.qty) > 0; });
  if (!items.length) E('ઓછામાં ઓછો એક માલ ઉમેરો');
  if (items.length > 60) E('એક બિલમાં વધુમાં વધુ 60 લાઇન');
  var allowNeg = setting_('allow_negative_stock') === 'TRUE', need = {};
  items.forEach(function (i) { need[i.product_id] = (need[i.product_id] || 0) + Number(i.qty); });
  for (var k in need) { var pp = prod_(k); if (!allowNeg && need[k] > pp.current_qty + 1e-9) E(pp.name + ' નો સ્ટોક પૂરતો નથી (ઉપલબ્ધ: ' + pp.current_qty + ' ' + pp.unit + ')', 'STOCK'); }
  var gross = 0, disc = 0;
  items = items.map(function (i, n) {
    var p = prod_(i.product_id), q = num_(i.qty, 'જથ્થો'), rate = num_(i.rate, 'ભાવ', true), dp = Number(i.discount_pct) || 0;
    if (dp < 0 || dp > 100) E('વળતર % 0 થી 100 વચ્ચે હોવું જોઈએ');
    var g = r2(q * rate), da = r2(g * dp / 100); gross += g; disc += da;
    return { p: p, line_no: n + 1, qty: q, rate: rate, discount_pct: dp, discount_amount: da, net_amount: r2(g - da) };
  });
  gross = r2(gross); disc = r2(disc);
  var net = r2(gross - disc), total = Math.round(net), ro = r2(total - net), recv = r2(Number(d.received) || 0);
  if (recv < 0) E('મળેલ રકમ સાચી લખો');
  if (c.credit_limit > 0 && r2(c.balance + total - recv) > c.credit_limit && u.role !== 'ADMIN') E('આ બિલથી ' + c.name + ' ની ક્રેડિટ મર્યાદા (₹' + c.credit_limit + ') વટાવાય છે. આ બિલ ફક્ત એડમિન સેવ કરી શકે', 'CREDIT');
  var no = nextNo_('INV', date), sid = uid_('S');
  append_('Sales', [{ sale_id: sid, txn_id: _TX.id, invoice_no: no, invoice_date: date, doc_type: 'COMMERCIAL_INVOICE', customer_id: c.customer_id, customer_name_snap: c.name, customer_address_snap: [c.address, c.city].filter(String).join(', '), gross_amount: gross, discount_amount: disc, taxable_amount: net, tax_amount: 0, round_off: ro, total_amount: total, amount_received: 0, returns_credit: 0, balance_due: total, payment_status: 'UNPAID', cogs_amount: 0, status: 'ACTIVE', notes: txt_(d.notes), created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'SALE', sid, no, 'વેચાણ બિલ ' + no + ' – ' + c.name, [{ a: '1100', dr: total, pt: 'C', p: c.customer_id }, { a: '4000', cr: net }, roundLine_(ro)]);
  var cogs = 0, rows = [];
  items.forEach(function (i) {
    var p = i.p, cost = (p.current_qty > 0 && i.qty >= p.current_qty - 1e-9) ? p.stock_value : r2(i.qty * avg_(p)), lid = uid_('SI');
    move_(date, p, 'SALE', 'SALE', sid, lid, 0, i.qty, -cost); cogs = r2(cogs + cost);
    rows.push({ sale_item_id: lid, sale_id: sid, line_no: i.line_no, product_id: p.product_id, product_name_snap: p.name, unit: p.unit, qty: i.qty, rate: i.rate, discount_pct: i.discount_pct, discount_amount: i.discount_amount, net_amount: i.net_amount, tax_rate: 0, cgst: 0, sgst: 0, igst: 0, cost_rate: r2(cost / i.qty), cost_amount: cost });
  });
  append_('SalesItems', rows);
  journal_(date, 'SALE', sid, no, 'વેચેલ માલની પડતર – ' + no, [{ a: '5000', dr: cogs }, { a: '1200', cr: cogs }]);
  update_('Sales', find_('Sales', 'sale_id', sid), { cogs_amount: cogs });
  if (recv > 0) receiptCore_({ date: date, customer_id: c.customer_id, amount: recv, mode: d.mode, account_id: d.account_id, against: sid, reference: '', notes: 'બિલ સાથે મળેલ' }, u, true);
  audit_(u, 'બિલ બનાવ્યું', 'SALE', sid, no, '', { customer: c.name, total: total, received: recv });
  return { doc_no: no, id: sid, date: date, total: total };
};
function receiptCore_(d, u, silent) {
  var c = cust_(d.customer_id), date = chkDate_(d.date, u), amt = r2(num_(d.amount, 'રકમ'));
  var md = mode_(d.mode), acc = cashAcct_(d.account_id || (md === 'રોકડ' ? '1001' : '1002'));
  var no = nextNo_('RCT', date), pid = uid_('P');
  append_('Payments', [{ payment_id: pid, txn_id: _TX.id, voucher_no: no, direction: 'IN', payment_date: date, party_type: 'CUSTOMER', party_id: c.customer_id, amount: amt, mode: md, cash_bank_account_id: acc.account_id, reference_no: txt_(d.reference, 80), against_doc: d.against || '', notes: txt_(d.notes), status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'RECEIPT', pid, no, 'પેમેન્ટ મળ્યું – ' + c.name + ' (' + md + ')', [{ a: acc.account_id, dr: amt }, { a: '1100', cr: amt, pt: 'C', p: c.customer_id }]);
  allocate_('C', c.customer_id, amt, d.against || '', pid);
  if (!silent) audit_(u, 'પેમેન્ટ મળ્યું નોંધ્યું', 'RECEIPT', pid, no, '', { customer: c.name, amount: amt });
  return { doc_no: no, id: pid, date: date };
}
ACTIONS.receipt = function (d, u) { return receiptCore_(d, u, false); };
function paymentCore_(d, u, silent) {
  var s = supp_(d.supplier_id), date = chkDate_(d.date, u), amt = r2(num_(d.amount, 'રકમ'));
  var md = mode_(d.mode), acc = cashAcct_(d.account_id || (md === 'રોકડ' ? '1001' : '1002'));
  if (acc.balance < amt - 0.005) E(acc.name + ' માં પૂરતું બેલેન્સ નથી (₹' + acc.balance + ')', 'FUNDS');
  var no = nextNo_('PAY', date), pid = uid_('P');
  append_('Payments', [{ payment_id: pid, txn_id: _TX.id, voucher_no: no, direction: 'OUT', payment_date: date, party_type: 'SUPPLIER', party_id: s.supplier_id, amount: amt, mode: md, cash_bank_account_id: acc.account_id, reference_no: txt_(d.reference, 80), against_doc: d.against || '', notes: txt_(d.notes), status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'PAYMENT', pid, no, 'સપ્લાયરને ચુકવણી – ' + s.name + ' (' + md + ')', [{ a: '2000', dr: amt, pt: 'S', p: s.supplier_id }, { a: acc.account_id, cr: amt }]);
  allocate_('S', s.supplier_id, amt, d.against || '', pid);
  if (!silent) audit_(u, 'સપ્લાયરને ચુકવણી', 'PAYMENT', pid, no, '', { supplier: s.name, amount: amt });
  return { doc_no: no, id: pid, date: date };
}
ACTIONS.payment = function (d, u) { return paymentCore_(d, u, false); };
ACTIONS.purchase = function (d, u) {
  var s = supp_(d.supplier_id), date = chkDate_(d.date, u), inv = txt_(d.supplier_invoice_no, 60);
  if (!inv) E('સપ્લાયર બિલ નંબર લખો');
  var fy = fyOf_(date);
  rows_('Purchases').forEach(function (p) { if (p.supplier_id === s.supplier_id && p.status === 'ACTIVE' && p.supplier_invoice_no.toLowerCase() === inv.toLowerCase() && fyOf_(p.entry_date) === fy && isPosted_(p.txn_id)) E('આ સપ્લાયરનું બિલ નં. ' + inv + ' પહેલેથી નોંધાયેલ છે (' + p.purchase_no + ')', 'DUPLICATE'); });
  var items = (d.items || []).filter(function (i) { return i.product_id && Number(i.qty) > 0; });
  if (!items.length) E('ઓછામાં ઓછો એક માલ ઉમેરો');
  var freight = r2(Number(d.freight) || 0); if (freight < 0) E('ભાડું સાચું લખો');
  var basic = 0, gst = 0, discT = 0;
  items = items.map(function (i, n) {
    var p = prod_(i.product_id), q = num_(i.qty, 'જથ્થો'), rate = num_(i.rate, 'ભાવ', true), dp = Number(i.discount_pct) || 0, g = Number(i.gst_rate) || 0;
    if (dp < 0 || dp > 100 || g < 0 || g > 40) E('વળતર કે GST % ખોટા છે');
    var gr = r2(q * rate), b = r2(gr * (1 - dp / 100)), ga = r2(b * g / 100);
    basic += b; gst += ga; discT += r2(gr - b);
    return { p: p, line_no: n + 1, qty: q, rate: rate, discount_pct: dp, basic: b, gst_rate: g, gst: ga };
  });
  basic = r2(basic); gst = r2(gst);
  var raw = r2(basic + gst + freight), total = Math.round(raw), ro = r2(total - raw), invVal = 0;
  items.forEach(function (i) { i.fs = basic ? r2(freight * i.basic / basic) : r2(freight / items.length); i.landed = r2(i.basic + i.gst + i.fs); invVal = r2(invVal + i.landed); });
  var fix = r2(raw - invVal); if (fix) { items[0].landed = r2(items[0].landed + fix); items[0].fs = r2(items[0].fs + fix); }
  var no = nextNo_('PUR', date), pid = uid_('PU');
  append_('Purchases', [{ purchase_id: pid, txn_id: _TX.id, purchase_no: no, entry_date: date, doc_type: 'PURCHASE', supplier_id: s.supplier_id, supplier_invoice_no: inv, supplier_invoice_date: d.supplier_invoice_date || date, supplier_gstin_snap: s.gstin, basic_amount: basic, discount_amount: r2(discT), gst_on_bill: gst, freight_other: freight, round_off: ro, total_amount: total, amount_paid: 0, returns_debit: 0, balance_due: total, payment_status: 'UNPAID', itc_eligible: false, reverse_charge: false, status: 'ACTIVE', notes: txt_(d.notes), created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'PURCHASE', pid, no, 'ખરીદી ' + no + ' – ' + s.name + ' બિલ ' + inv, [{ a: '1200', dr: raw }, { a: '2000', cr: total, pt: 'S', p: s.supplier_id }, roundLine_(-ro)]);
  var rows = [];
  items.forEach(function (i) {
    var lid = uid_('PI');
    move_(date, i.p, 'PURCHASE', 'PURCHASE', pid, lid, i.qty, 0, i.landed);
    update_('Products', i.p, { last_cost: r2(i.landed / i.qty), purchase_price: i.rate });
    rows.push({ purchase_item_id: lid, purchase_id: pid, line_no: i.line_no, product_id: i.p.product_id, qty: i.qty, rate: i.rate, discount_pct: i.discount_pct, basic_amount: i.basic, gst_rate: i.gst_rate, gst_amount: i.gst, freight_share: i.fs, landed_amount: i.landed, landed_rate: r2(i.landed / i.qty), avg_cost_after: r2(avg_(i.p)) });
  });
  append_('PurchaseItems', rows);
  var paid = r2(Number(d.paid) || 0);
  if (paid > 0) paymentCore_({ date: date, supplier_id: s.supplier_id, amount: paid, mode: d.mode, account_id: d.account_id, against: pid, reference: '', notes: 'બિલ સાથે ચૂકવેલ' }, u, true);
  audit_(u, 'ખરીદી નોંધી', 'PURCHASE', pid, no, '', { supplier: s.name, bill: inv, total: total, paid: paid });
  return { doc_no: no, id: pid, date: date, total: total };
};
ACTIONS.expense = function (d, u) {
  var cat = find_('ExpenseCategories', 'category_id', d.category_id); if (!cat || !cat.active) E('ખર્ચનો પ્રકાર પસંદ કરો');
  var date = chkDate_(d.date, u), amt = r2(num_(d.amount, 'રકમ')), g = r2(Number(d.gst_amount) || 0);
  if (g < 0 || g > amt) E('GST રકમ ખોટી છે');
  var md = mode_(d.mode), acc = cashAcct_(d.account_id || (md === 'રોકડ' ? '1001' : '1002'));
  if (acc.balance < amt - 0.005) E(acc.name + ' માં પૂરતું બેલેન્સ નથી (₹' + acc.balance + ')', 'FUNDS');
  var no = nextNo_('EXP', date), id = uid_('E'), desc = txt_(d.description, 200) || cat.name;
  append_('Expenses', [{ expense_id: id, txn_id: _TX.id, expense_no: no, expense_date: date, category_id: cat.category_id, description: desc, amount: amt, gst_amount: g, mode: md, cash_bank_account_id: acc.account_id, reference_no: txt_(d.reference, 80), vendor_name: txt_(d.vendor_name, 120), notes: txt_(d.notes), status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'EXPENSE', id, no, cat.name + ' – ' + desc, [{ a: cat.account_id, dr: amt }, { a: acc.account_id, cr: amt }]);
  audit_(u, 'ખર્ચ નોંધ્યો', 'EXPENSE', id, no, '', { category: cat.name, amount: amt });
  return { doc_no: no, id: id, date: date };
};
ACTIONS.transfer = function (d, u) {
  var f = cashAcct_(d.from_account_id), t = cashAcct_(d.to_account_id), date = chkDate_(d.date, u), amt = r2(num_(d.amount, 'રકમ'));
  if (f.account_id === t.account_id) E('બંને ખાતાં અલગ હોવાં જોઈએ');
  if (f.balance < amt - 0.005) E(f.name + ' માં પૂરતું બેલેન્સ નથી (₹' + f.balance + ')', 'FUNDS');
  var no = nextNo_('TRF', date), id = uid_('TR'), note = txt_(d.notes, 200);
  append_('Transfers', [{ transfer_id: id, txn_id: _TX.id, transfer_no: no, transfer_date: date, from_account_id: f.account_id, to_account_id: t.account_id, amount: amt, reference: txt_(d.reference, 80), notes: note, status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'TRANSFER', id, no, f.name + ' → ' + t.name + (note ? ' · ' + note : ''), [{ a: t.account_id, dr: amt }, { a: f.account_id, cr: amt }]);
  audit_(u, 'ખાતા વચ્ચે ટ્રાન્સફર', 'TRANSFER', id, no, '', { amount: amt });
  return { doc_no: no, id: id, date: date };
};
function returnedQty_(itemsTbl, retTbl, key, lineId, retKey) {
  var act = {}; rows_(retTbl).forEach(function (r) { if (r.status === 'ACTIVE' && isPosted_(r.txn_id)) act[r.return_id] = 1; });
  return rows_(itemsTbl).filter(function (i) { return i[key] === lineId && act[i.return_id]; }).reduce(function (a, i) { return a + i.qty; }, 0);
}
ACTIONS.salesReturn = function (d, u) {
  var s = find_('Sales', 'sale_id', d.sale_id); if (!s || s.status !== 'ACTIVE' || s.doc_type !== 'COMMERCIAL_INVOICE') E('માન્ય બિલ પસંદ કરો');
  var date = chkDate_(d.date, u), reason = txt_(d.reason, 200); if (!reason) E('કારણ લખવું ફરજિયાત છે');
  if (date < s.invoice_date) E('પરતની તારીખ બિલની તારીખ પહેલાંની ન હોઈ શકે');
  var lines = rows_('SalesItems').filter(function (i) { return i.sale_id === s.sale_id; }), val = 0, cost = 0, its = [];
  (d.items || []).forEach(function (x) {
    var q = Number(x.qty) || 0; if (q <= 0) return;
    var si = lines.filter(function (l) { return l.sale_item_id === x.sale_item_id; })[0]; if (!si) E('બિલની લાઇન મળી નથી');
    var done = returnedQty_('SalesReturnItems', 'SalesReturns', 'sale_item_id', si.sale_item_id);
    if (q > si.qty - done + 1e-9) E(si.product_name_snap + ': પરત જથ્થો વેચાણ કરતાં વધુ છે (બાકી ' + r2(si.qty - done) + ')');
    var rate = r2(si.net_amount / si.qty), amt = r2(q * rate), c = r2(q * si.cost_rate); val += amt; cost += c;
    its.push({ si: si, qty: q, rate: rate, amt: amt, c: c });
  });
  if (!its.length) E('પરત જથ્થો લખો');
  val = r2(val); cost = r2(cost);
  var total = Math.round(val), ro = r2(total - val), rec = d.goods_received !== false, no = nextNo_('SR', date), rid = uid_('SR');
  append_('SalesReturns', [{ return_id: rid, txn_id: _TX.id, return_no: no, return_date: date, sale_id: s.sale_id, customer_id: s.customer_id, goods_received: rec, reason: reason, gross_amount: val, round_off: ro, total_credit: total, status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'SALES_RETURN', rid, no, 'વેચાણ પરત – ' + s.invoice_no + ' (' + reason + ')', [{ a: '4010', dr: val }, { a: '1100', cr: total, pt: 'C', p: s.customer_id }, ro > 0 ? { a: '6990', dr: ro } : { a: '6990', cr: -ro }]);
  var rows = [];
  its.forEach(function (i) {
    var id = uid_('SRI');
    if (rec) move_(date, prod_(i.si.product_id), 'SALES_RETURN', 'SALES_RETURN', rid, id, i.qty, 0, i.c);
    rows.push({ id: id, return_id: rid, sale_item_id: i.si.sale_item_id, product_id: i.si.product_id, qty: i.qty, rate: i.rate, amount: i.amt, cost_rate: i.si.cost_rate, cost_amount: i.c });
  });
  append_('SalesReturnItems', rows);
  if (rec) journal_(date, 'SALES_RETURN', rid, no, 'પરત માલ મૂળ પડતર ભાવે સ્ટોકમાં – ' + no, [{ a: '1200', dr: cost }, { a: '5000', cr: cost }]);
  var credit = r2(Math.min(total, s.balance_due)), due = r2(s.balance_due - credit);
  update_('Sales', s, { returns_credit: r2(s.returns_credit + credit), balance_due: due, payment_status: payStatus_(s.total_amount, due) });
  if (total - credit > 0.005) allocate_('C', s.customer_id, r2(total - credit), '', rid);
  audit_(u, 'વેચાણ પરત નોંધ્યું', 'SALES_RETURN', rid, no, reason, { invoice: s.invoice_no, credit: total });
  return { doc_no: no, id: rid, date: date };
};
ACTIONS.purchaseReturn = function (d, u) {
  var p = find_('Purchases', 'purchase_id', d.purchase_id); if (!p || p.status !== 'ACTIVE' || p.doc_type !== 'PURCHASE') E('માન્ય ખરીદી પસંદ કરો');
  var date = chkDate_(d.date, u), reason = txt_(d.reason, 200); if (!reason) E('કારણ લખવું ફરજિયાત છે');
  if (date < p.entry_date) E('પરતની તારીખ ખરીદીની તારીખ પહેલાંની ન હોઈ શકે');
  var lines = rows_('PurchaseItems').filter(function (i) { return i.purchase_id === p.purchase_id; }), val = 0, its = [];
  (d.items || []).forEach(function (x) {
    var q = Number(x.qty) || 0; if (q <= 0) return;
    var pi = lines.filter(function (l) { return l.purchase_item_id === x.purchase_item_id; })[0]; if (!pi) E('ખરીદીની લાઇન મળી નથી');
    var pr = prod_(pi.product_id), done = returnedQty_('PurchaseReturnItems', 'PurchaseReturns', 'purchase_item_id', pi.purchase_item_id);
    if (q > pi.qty - done + 1e-9) E(pr.name + ': પરત જથ્થો ખરીદી કરતાં વધુ છે');
    if (q > pr.current_qty + 1e-9) E(pr.name + ': સ્ટોકમાં એટલો માલ નથી');
    var lr = pi.landed_amount / pi.qty, amt = r2(q * lr); val += amt; its.push({ pi: pi, p: pr, qty: q, lr: lr, amt: amt });
  });
  if (!its.length) E('પરત જથ્થો લખો');
  val = r2(val);
  var total = Math.round(val), ro = r2(total - val), no = nextNo_('PR', date), rid = uid_('PRT');
  append_('PurchaseReturns', [{ return_id: rid, txn_id: _TX.id, return_no: no, return_date: date, purchase_id: p.purchase_id, supplier_id: p.supplier_id, reason: reason, total_debit: total, round_off: ro, supplier_note_ref: txt_(d.supplier_note_ref, 80), status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'PURCHASE_RETURN', rid, no, 'ખરીદી પરત – ' + p.purchase_no + ' (' + reason + ')', [{ a: '2000', dr: total, pt: 'S', p: p.supplier_id }, { a: '1200', cr: val }, ro > 0 ? { a: '6990', cr: ro } : { a: '6990', dr: -ro }]);
  var rows = [];
  its.forEach(function (i) {
    var id = uid_('PRI');
    var v = (i.qty >= i.p.current_qty - 1e-9) ? i.p.stock_value : i.amt;
    if (Math.abs(v - i.amt) > 0.005) { journal_(date, 'PURCHASE_RETURN', rid, no, 'પરત પછી બાકી સ્ટોક મૂલ્ય ગોઠવણ', v > i.amt ? [{ a: '5100', dr: r2(v - i.amt) }, { a: '1200', cr: r2(v - i.amt) }] : [{ a: '1200', dr: r2(i.amt - v) }, { a: '5100', cr: r2(i.amt - v) }]); }
    move_(date, i.p, 'PURCHASE_RETURN', 'PURCHASE_RETURN', rid, id, 0, i.qty, -v);
    rows.push({ id: id, return_id: rid, purchase_item_id: i.pi.purchase_item_id, product_id: i.pi.product_id, qty: i.qty, landed_rate: r2(i.lr), amount: i.amt });
  });
  append_('PurchaseReturnItems', rows);
  var debit = r2(Math.min(total, p.balance_due)), due = r2(p.balance_due - debit);
  update_('Purchases', p, { returns_debit: r2(p.returns_debit + debit), balance_due: due, payment_status: payStatus_(p.total_amount, due) });
  if (total - debit > 0.005) allocate_('S', p.supplier_id, r2(total - debit), '', rid);
  audit_(u, 'ખરીદી પરત નોંધ્યું', 'PURCHASE_RETURN', rid, no, reason, { purchase: p.purchase_no, debit: total });
  return { doc_no: no, id: rid, date: date };
};
ACTIONS.adjustStock = function (d, u) {
  var p = prod_(d.product_id), date = chkDate_(d.date, u), q = Number(d.qty_change), reason = txt_(d.reason, 200);
  if (!isFinite(q) || q === 0) E('જથ્થો લખો (ઘટ માટે − ચિહ્ન)');
  if (!reason) E('કારણ લખવું ફરજિયાત છે');
  if (q < 0 && -q > p.current_qty + 1e-9) E('સ્ટોક કરતાં વધુ ઘટ ન કરી શકાય');
  var v = (q < 0 && -q >= p.current_qty - 1e-9) ? p.stock_value : r2(Math.abs(q) * avg_(p));
  var no = nextNo_('ADJ', date), id = uid_('AD');
  append_('StockAdjustments', [{ adj_id: id, txn_id: _TX.id, adj_no: no, adj_date: date, product_id: p.product_id, qty_change: q, rate: r2(v / Math.abs(q)), value: v, reason: reason, created_by: u.user_id, created_at: now_() }]);
  journal_(date, 'ADJUSTMENT', id, no, p.name + ' – ' + reason, q < 0 ? [{ a: '5100', dr: v }, { a: '1200', cr: v }] : [{ a: '1200', dr: v }, { a: '5100', cr: v }]);
  move_(date, p, 'ADJUSTMENT', 'ADJUSTMENT', id, id, q > 0 ? q : 0, q < 0 ? -q : 0, q < 0 ? -v : v);
  audit_(u, 'સ્ટોક ગોઠવણ', 'ADJUSTMENT', id, no, reason, { product: p.name, qty: q });
  return { doc_no: no, id: id, date: date };
};
function opening_(u, date, narr, lines, refId) {
  var no = nextNo_('OPN', date);
  journal_(date, 'OPENING', refId, no, narr, lines);
  return no;
}
ACTIONS.addCustomer = function (d, u) {
  var name = txt_(d.name, 120), mob = String(d.mobile || '').replace(/\D/g, '');
  if (!name) E('નામ લખવું ફરજિયાત છે');
  if (mob && mob.length !== 10) E('10 અંકનો મોબાઇલ નંબર લખો');
  if (rows_('Customers').some(function (c) { return c.name.trim() === name && c.status === 'ACTIVE'; })) E('આ નામનો ગ્રાહક પહેલેથી છે');
  var id = 'C' + ('0000' + (rows_('Customers').length + 1)).slice(-4), ob = r2(Number(d.opening_balance) || 0), fs = setting_('fy_start');
  append_('Customers', [{ customer_id: id, name: name, mobile: mob, address: txt_(d.address, 200), city: txt_(d.city, 60), state: txt_(d.state, 40) || 'ગુજરાત', gstin: txt_(d.gstin, 15).toUpperCase(), opening_balance: ob, credit_limit: r2(Number(d.credit_limit) || 0), balance: 0, notes: txt_(d.notes), status: 'ACTIVE', created_by: u.user_id, created_at: now_(), version: 1 }]);
  if (ob) {
    if (u.role !== 'ADMIN') E('શરૂઆતની બાકી ફક્ત એડમિન લખી શકે');
    var sid = uid_('S');
    append_('Sales', [{ sale_id: sid, txn_id: _TX.id, invoice_no: 'શરૂઆતની બાકી', invoice_date: fs, doc_type: 'OPENING', customer_id: id, customer_name_snap: name, gross_amount: ob, taxable_amount: ob, total_amount: Math.max(ob, 0), amount_received: 0, returns_credit: 0, balance_due: Math.max(ob, 0), payment_status: ob > 0 ? 'UNPAID' : 'PAID', status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
    opening_(u, fs, 'શરૂઆતની બાકી – ' + name, [{ a: '1100', dr: ob, pt: 'C', p: id }, { a: '3000', cr: ob }], sid);
  }
  audit_(u, 'નવો ગ્રાહક ઉમેર્યો', 'CUSTOMER', id, id, '', { name: name, opening: ob });
  return { id: id, doc_no: id };
};
ACTIONS.addSupplier = function (d, u) {
  var name = txt_(d.name, 120), mob = String(d.mobile || '').replace(/\D/g, '');
  if (!name) E('નામ લખવું ફરજિયાત છે');
  if (mob && mob.length !== 10) E('10 અંકનો મોબાઇલ નંબર લખો');
  if (rows_('Suppliers').some(function (c) { return c.name.trim() === name && c.status === 'ACTIVE'; })) E('આ નામનો સપ્લાયર પહેલેથી છે');
  var id = 'S' + ('0000' + (rows_('Suppliers').length + 1)).slice(-4), ob = r2(Number(d.opening_balance) || 0), fs = setting_('fy_start');
  append_('Suppliers', [{ supplier_id: id, name: name, contact_person: txt_(d.contact_person, 80), mobile: mob, address: txt_(d.address, 200), city: txt_(d.city, 60), state: txt_(d.state, 40) || 'ગુજરાત', gstin: txt_(d.gstin, 15).toUpperCase(), opening_balance: ob, credit_days: Number(d.credit_days) || 0, balance: 0, notes: txt_(d.notes), status: 'ACTIVE', created_by: u.user_id, created_at: now_(), version: 1 }]);
  if (ob) {
    if (u.role !== 'ADMIN') E('શરૂઆતની બાકી ફક્ત એડમિન લખી શકે');
    var pid = uid_('PU');
    append_('Purchases', [{ purchase_id: pid, txn_id: _TX.id, purchase_no: 'શરૂઆતની બાકી', entry_date: fs, doc_type: 'OPENING', supplier_id: id, supplier_invoice_no: 'શરૂઆતની બાકી', basic_amount: ob, total_amount: Math.max(ob, 0), amount_paid: 0, returns_debit: 0, balance_due: Math.max(ob, 0), payment_status: ob > 0 ? 'UNPAID' : 'PAID', status: 'ACTIVE', created_by: u.user_id, created_at: now_() }]);
    opening_(u, fs, 'શરૂઆતની બાકી – ' + name, [{ a: '3000', dr: ob }, { a: '2000', cr: ob, pt: 'S', p: id }], pid);
  }
  audit_(u, 'નવો સપ્લાયર ઉમેર્યો', 'SUPPLIER', id, id, '', { name: name, opening: ob });
  return { id: id, doc_no: id };
};
ACTIONS.addProduct = function (d, u) {
  var name = txt_(d.name, 120); if (!name) E('પ્રોડક્ટનું નામ લખો');
  var sku = txt_(d.sku, 40);
  if (rows_('Products').some(function (p) { return p.status === 'ACTIVE' && (p.name === name || (sku && p.sku === sku)); })) E('આ નામ અથવા કોડની પ્રોડક્ટ પહેલેથી છે');
  var id = 'P' + ('0000' + (rows_('Products').length + 1)).slice(-4), oq = Number(d.opening_qty) || 0, orate = Number(d.opening_rate) || 0, fs = setting_('fy_start');
  if (oq < 0 || orate < 0) E('શરૂઆતનો સ્ટોક સાચો લખો');
  append_('Products', [{ product_id: id, sku: sku, name: name, category: txt_(d.category, 60), hsn: txt_(d.hsn, 12), unit: txt_(d.unit, 20) || 'નંગ', purchase_gst_rate: Number(d.purchase_gst_rate) || 0, sale_gst_rate: 0, purchase_price: Number(d.purchase_price) || 0, selling_price: Number(d.selling_price) || 0, min_stock: Number(d.min_stock) || 0, opening_qty: oq, opening_rate: orate, current_qty: 0, avg_cost: orate, stock_value: 0, last_cost: orate || Number(d.purchase_price) || 0, status: 'ACTIVE', created_at: now_(), updated_at: now_(), version: 1 }]);
  if (oq > 0) {
    var v = r2(oq * orate), p = find_('Products', 'product_id', id);
    var no = opening_(u, fs, 'શરૂઆતનો સ્ટોક – ' + name, [{ a: '1200', dr: v }, { a: '3000', cr: v }], id);
    move_(fs, p, 'OPENING', 'OPENING', id, id, oq, 0, v);
  }
  audit_(u, 'પ્રોડક્ટ ઉમેરી', 'PRODUCT', id, id, '', { name: name, opening_qty: oq, opening_rate: orate });
  return { id: id, doc_no: id };
};
ACTIONS.addAccount = function (d, u) {
  var name = txt_(d.name, 80); if (!name) E('ખાતાનું નામ લખો');
  var ex = rows_('Accounts').filter(function (a) { return /^10\d\d$/.test(a.account_id); }).map(function (a) { return Number(a.account_id); });
  var id = String(Math.max.apply(null, ex.concat([1003])) + 1); if (Number(id) > 1099) E('વધુ ખાતાં ઉમેરી શકાય નહીં');
  var ob = r2(Number(d.opening_balance) || 0);
  append_('Accounts', [{ account_id: id, name: name, type: 'ASSET', sub_type: d.kind === 'cash' ? 'CASH' : 'BANK', is_cash_bank: true, bank_name: txt_(d.bank_name, 80), account_no_masked: txt_(d.account_no_masked, 20), opening_balance: ob, balance: 0, is_system: false, active: true }]);
  if (ob) opening_(u, setting_('fy_start'), 'શરૂઆતની બાકી – ' + name, ob > 0 ? [{ a: id, dr: ob }, { a: '3000', cr: ob }] : [{ a: '3000', dr: -ob }, { a: id, cr: -ob }], id);
  audit_(u, 'નવું રોકડ/બેંક ખાતું', 'ACCOUNT', id, id, '', { name: name, opening: ob });
  return { id: id, doc_no: id };
};
ACTIONS.cancelDoc = function (d, u) {
  var reason = txt_(d.reason, 200); if (!reason) E('રદ કરવાનું કારણ લખવું ફરજિયાત છે');
  var map = { SALE: ['Sales', 'sale_id', 'invoice_no'], PURCHASE: ['Purchases', 'purchase_id', 'purchase_no'], RECEIPT: ['Payments', 'payment_id', 'voucher_no'], PAYMENT: ['Payments', 'payment_id', 'voucher_no'], EXPENSE: ['Expenses', 'expense_id', 'expense_no'], TRANSFER: ['Transfers', 'transfer_id', 'transfer_no'] };
  var m = map[d.doc_type]; if (!m) E('આ પ્રકારનો દસ્તાવેજ રદ થઈ શકતો નથી');
  var doc = find_(m[0], m[1], d.doc_id); if (!doc || doc.status !== 'ACTIVE' || !isPosted_(doc.txn_id)) E('દસ્તાવેજ મળ્યો નથી અથવા પહેલેથી રદ છે');
  if (doc.doc_type === 'OPENING') E('શરૂઆતની બાકી રદ થઈ શકતી નથી');
  if (d.doc_type === 'SALE' && rows_('SalesReturns').some(function (r) { return r.sale_id === doc.sale_id && r.status === 'ACTIVE'; })) E('આ બિલ સામે પરત નોંધાયેલ છે – પહેલા પરત માલ જુઓ');
  if (d.doc_type === 'PURCHASE' && rows_('PurchaseReturns').some(function (r) { return r.purchase_id === doc.purchase_id && r.status === 'ACTIVE'; })) E('આ ખરીદી સામે પરત નોંધાયેલ છે');
  var no = doc[m[2]], id = doc[m[1]];
  // stock first (purchase cancel needs stock on hand)
  var moves = rows_('StockLedger').filter(function (s) { return s.source_doc_id === id && s.move_type !== 'REVERSAL'; });
  moves.forEach(function (mv) {
    var p = find_('Products', 'product_id', mv.product_id);
    if (mv.qty_in > 0 && p.current_qty + 1e-9 < mv.qty_in) E(p.name + ': આ ખરીદીનો માલ વેચાઈ ગયો છે, તેથી રદ થઈ શકતી નથી – ખરીદી પરત વાપરો');
  });
  var js = rows_('Journal').filter(function (j) { return j.source_doc_id === id && !j.is_reversal && isPosted_(j.txn_id); });
  js.forEach(function (j) {
    var items = rows_('JournalItems').filter(function (i) { return i.journal_id === j.journal_id; });
    var lines = items.map(function (i) { return { a: i.account_id, dr: i.credit, cr: i.debit, pt: i.party_type, p: i.party_id }; });
    journal_(j.journal_date, j.source_doc_type, id, no, 'રદ: ' + j.narration + ' · કારણ: ' + reason, lines, j.journal_id);
  });
  var fix = 0;
  moves.forEach(function (mv) {
    var p = find_('Products', 'product_id', mv.product_id), dv = -mv.value_change;
    if (mv.qty_in > 0 && mv.qty_in >= p.current_qty - 1e-9 && Math.abs(p.stock_value + dv) > 0.005) { fix = r2(fix + p.stock_value + dv); dv = -p.stock_value; }
    move_(mv.move_date, p, 'REVERSAL', mv.source_doc_type, id, mv.source_line_id, mv.qty_out, mv.qty_in, dv);
  });
  if (Math.abs(fix) > 0.005) journal_(today_(), 'ADJUSTMENT', id, no, 'રદ પછી સ્ટોક મૂલ્ય ગોઠવણ', fix > 0 ? [{ a: '5100', dr: fix }, { a: '1200', cr: fix }] : [{ a: '1200', dr: -fix }, { a: '5100', cr: -fix }]);
  var allocs = rows_('PaymentAllocations');
  if (d.doc_type === 'SALE' || d.doc_type === 'PURCHASE') {
    var per = {};
    allocs.filter(function (a) { return a.doc_id === id; }).forEach(function (a) { per[a.payment_id] = r2((per[a.payment_id] || 0) + a.amount); });
    var neg = [];
    Object.keys(per).forEach(function (pid) { if (per[pid] > 0.005) neg.push({ allocation_id: uid_('A'), payment_id: pid, doc_type: d.doc_type, doc_id: id, amount: -per[pid], created_at: now_() }); });
    append_('PaymentAllocations', neg);
    var patch = { status: 'CANCELLED', cancel_reason: reason, balance_due: 0 };
    if (d.doc_type === 'SALE') { patch.cancelled_by = u.user_id; patch.cancelled_at = now_(); patch.amount_received = 0; } else patch.amount_paid = 0;
    update_(m[0], doc, patch);
    var pt = d.doc_type === 'SALE' ? 'C' : 'S', party = d.doc_type === 'SALE' ? doc.customer_id : doc.supplier_id;
    Object.keys(per).forEach(function (pid) { if (per[pid] > 0.005) allocate_(pt, party, per[pid], '', pid); });
  } else if (d.doc_type === 'RECEIPT' || d.doc_type === 'PAYMENT') {
    var per2 = {};
    allocs.filter(function (a) { return a.payment_id === id; }).forEach(function (a) { per2[a.doc_id] = r2((per2[a.doc_id] || 0) + a.amount); });
    var neg2 = [], isC = doc.direction === 'IN', n = isC ? 'Sales' : 'Purchases', ik = isC ? 'sale_id' : 'purchase_id', pk = isC ? 'amount_received' : 'amount_paid';
    Object.keys(per2).forEach(function (docId) {
      var x = per2[docId]; if (x <= 0.005) return;
      neg2.push({ allocation_id: uid_('A'), payment_id: id, doc_type: isC ? 'SALE' : 'PURCHASE', doc_id: docId, amount: -x, created_at: now_() });
      var r = find_(n, ik, docId);
      if (r && r.status === 'ACTIVE') { var p2 = {}; p2[pk] = r2(r[pk] - x); p2.balance_due = r2(r.balance_due + x); p2.payment_status = payStatus_(r.total_amount, p2.balance_due); update_(n, r, p2); }
    });
    append_('PaymentAllocations', neg2);
    update_('Payments', doc, { status: 'CANCELLED', cancel_reason: reason });
  } else update_(m[0], doc, { status: 'CANCELLED', cancel_reason: reason });
  audit_(u, 'દસ્તાવેજ રદ કર્યો (રિવર્સલ એન્ટ્રી)', d.doc_type, id, no, reason, null);
  return { doc_no: no, id: id, date: today_() };
};

/* ============================ AUTH ============================ */
function hash_(pin, salt) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pin + ':vepar', Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}
function status_() {
  var ss = SS_();
  var init = !!ss.getSheetByName('Users') && rows_('Users').length > 0;
  return { initialized: init, version: APP_VERSION, today: today_(), company: init ? setting_('company_name') : '', users: init ? rows_('Users').filter(function (x) { return x.active; }).map(function (x) { return { username: x.username, display_name: x.display_name, role: x.role }; }) : [] };
}
function checkPin_(p) { p = String(p || ''); if (!/^\d{4,8}$/.test(p)) E('PIN 4 થી 8 અંકનો હોવો જોઈએ'); return p; }
function login_(d) {
  return withLock_(function () {
    var u = find_('Users', 'username', String(d.username || '').trim().toLowerCase());
    if (!u || !u.active) E('યુઝર મળ્યો નથી');
    if (u.locked_until && u.locked_until > now_()) E('ઘણા ખોટા પ્રયાસ – 15 મિનિટ પછી પ્રયાસ કરો');
    if (hash_(String(d.pin || ''), u.pin_salt) !== u.pin_hash) {
      var f = u.failed_attempts + 1, patch = { failed_attempts: f };
      if (f >= 5) { patch.locked_until = Utilities.formatDate(new Date(Date.now() + 15 * 60000), TZ, "yyyy-MM-dd'T'HH:mm:ss"); patch.failed_attempts = 0; }
      update_('Users', u, patch);
      audit_(u, 'ખોટો PIN', 'USER', u.user_id, '', '', null);
      E('PIN ખોટો છે');
    }
    var tok = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
    update_('Users', u, { failed_attempts: 0, locked_until: '', last_login_at: now_() });
    append_('Sessions', [{ token: tok, user_id: u.user_id, created_at: now_(), expires_at: Utilities.formatDate(new Date(Date.now() + 30 * 864e5), TZ, "yyyy-MM-dd'T'HH:mm:ss"), device: txt_(d.device, 120), revoked: false }]);
    audit_(u, 'લૉગિન', 'USER', u.user_id, '', '', null);
    return { token: tok, user: { user_id: u.user_id, username: u.username, display_name: u.display_name, role: u.role } };
  });
}
function auth_(tok) {
  if (!tok) E('ફરી લૉગિન કરો', 'AUTH');
  var cache = CacheService.getScriptCache(), hit = cache.get('s_' + tok);
  if (hit) return JSON.parse(hit);
  var s = find_('Sessions', 'token', String(tok));
  if (!s || s.revoked || s.expires_at < now_()) E('સત્ર પૂરું થયું – ફરી લૉગિન કરો', 'AUTH');
  var u = find_('Users', 'user_id', s.user_id); if (!u || !u.active) E('યુઝર નિષ્ક્રિય છે', 'AUTH');
  var o = { user_id: u.user_id, username: u.username, display_name: u.display_name, role: u.role };
  cache.put('s_' + tok, JSON.stringify(o), 600);
  return o;
}
function logout_(tok) {
  return withLock_(function () { var s = find_('Sessions', 'token', String(tok)); if (s) update_('Sessions', s, { revoked: true }); CacheService.getScriptCache().remove('s_' + tok); return { ok: true }; });
}
function changePin_(u, d) {
  var r = find_('Users', 'user_id', u.user_id);
  if (hash_(String(d.old_pin || ''), r.pin_salt) !== r.pin_hash) E('જૂનો PIN ખોટો છે');
  var salt = Utilities.getUuid(); update_('Users', r, { pin_salt: salt, pin_hash: hash_(checkPin_(d.new_pin), salt) });
  audit_(u, 'PIN બદલ્યો', 'USER', u.user_id, '', '', null); return { ok: true };
}
function resetPin_(u, d) {
  var r = find_('Users', 'user_id', d.user_id); if (!r) E('યુઝર મળ્યો નથી');
  var salt = Utilities.getUuid(); update_('Users', r, { pin_salt: salt, pin_hash: hash_(checkPin_(d.new_pin), salt), failed_attempts: 0, locked_until: '' });
  rows_('Sessions').forEach(function (s) { if (s.user_id === r.user_id && !s.revoked) { update_('Sessions', s, { revoked: true }); CacheService.getScriptCache().remove('s_' + s.token); } });
  audit_(u, 'PIN રીસેટ કર્યો', 'USER', r.user_id, '', r.display_name, null); return { ok: true };
}

/* ============================ SETUP ============================ */
function setup() {
  var ss = SS_();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  ensureSchema_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'nightlyBackup') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('nightlyBackup').timeBased().everyDays(1).atHour(23).inTimezone(TZ).create();
  return 'સેટઅપ પૂર્ણ: ' + Object.keys(SCHEMA).length + ' શીટ તૈયાર – ' + ss.getUrl();
}
function ensureSchema_() {
  var ss = SS_();
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(SCHEMA).forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (!sh) sh = ss.insertSheet(n);
    var h = SCHEMA[n];
    if (sh.getMaxColumns() < h.length) sh.insertColumnsAfter(sh.getMaxColumns(), h.length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#11234a').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), h.length).setNumberFormat('@');
    if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) {
      var prot = sh.protect().setDescription('ફક્ત એપ દ્વારા ફેરફાર');
      try { prot.removeEditors(prot.getEditors()); if (prot.canDomainEdit()) prot.setDomainEdit(false); } catch (x) {}
    }
  });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('શીટ1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  _T = {};
  if (!rows_('Accounts').length) append_('Accounts', DEFAULT_ACCOUNTS.map(function (a) { return { account_id: a[0], name: a[1], type: a[2], sub_type: a[3], is_cash_bank: a[4], opening_balance: 0, balance: 0, is_system: true, active: a[5] !== false }; }));
  if (!rows_('ExpenseCategories').length) {
    append_('ExpenseCategories', DEFAULT_EXPENSES.map(function (n, i) { return { category_id: 'EC' + ('0' + (i + 1)).slice(-2), name: n, account_id: String(6001 + i), is_default: true, active: true }; }));
    append_('Accounts', DEFAULT_EXPENSES.map(function (n, i) { return { account_id: String(6001 + i), name: n, type: 'EXPENSE', sub_type: 'OTHER', is_cash_bank: false, opening_balance: 0, balance: 0, is_system: true, active: true }; }));
  }
  var defaults = { gst_status: 'UNREGISTERED', gstin: '', gst_reg_date: '', allow_negative_stock: 'FALSE', invoice_footer: 'માલ તપાસીને લેવો. ભૂલચૂક લેવીદેવી.', state: 'ગુજરાત' };
  Object.keys(defaults).forEach(function (k) { if (!find_('Settings', 'key', k)) append_('Settings', [{ key: k, value: defaults[k], updated_by: 'setup', updated_at: now_() }]); });
}
function initialize_(d) {
  ensureSchema_();
  if (rows_('Users').length) E('એપ પહેલેથી શરૂ થઈ ગઈ છે');
  var cn = txt_(d.company_name, 120); if (!cn) E('કંપનીનું નામ લખો');
  var fs = String(d.fy_start || ''); if (!/^\d{4}-\d{2}-01$/.test(fs)) E('નાણાકીય વર્ષની શરૂઆતની તારીખ પસંદ કરો');
  var A = d.admin || {}, S = d.staff || {};
  var au = String(A.username || '').trim().toLowerCase(), su = String(S.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._]{3,20}$/.test(au) || !/^[a-z0-9._]{3,20}$/.test(su) || au === su) E('યુઝરનેમ 3–20 અક્ષર (a-z, 0-9) અને બંને અલગ હોવાં જોઈએ');
  if (!txt_(A.display_name) || !txt_(S.display_name)) E('બંને યુઝરનું નામ લખો');
  checkPin_(A.pin); checkPin_(S.pin);
  var sa = Utilities.getUuid(), ss2 = Utilities.getUuid();
  append_('Users', [
    { user_id: 'U1', username: au, display_name: txt_(A.display_name, 60), role: 'ADMIN', pin_hash: hash_(A.pin, sa), pin_salt: sa, active: true, failed_attempts: 0, created_at: now_() },
    { user_id: 'U2', username: su, display_name: txt_(S.display_name, 60), role: 'STAFF', pin_hash: hash_(S.pin, ss2), pin_salt: ss2, active: true, failed_attempts: 0, created_at: now_() }]);
  var u = { user_id: 'U1', role: 'ADMIN', display_name: A.display_name };
  ['company_name', 'address', 'mobile', 'email', 'upi_id', 'bank_details'].forEach(function (k) { setSetting_(k, txt_(d[k], 300), 'U1'); });
  setSetting_('fy_start', fs, 'U1');
  (d.accounts || []).forEach(function (a) {
    var r = find_('Accounts', 'account_id', a.account_id); if (!r || !r.is_cash_bank) return;
    var patch = {}; if (txt_(a.name)) patch.name = txt_(a.name, 80); if (a.bank_name !== undefined) patch.bank_name = txt_(a.bank_name, 80);
    if (Object.keys(patch).length) update_('Accounts', r, patch);
  });
  audit_(u, 'એપ શરૂ કરી (પ્રથમ સેટઅપ)', 'SETTINGS', 'INIT', '', '', { company: cn });
  var openings = (d.accounts || []).filter(function (a) { return Number(a.opening_balance) > 0; });
  if (openings.length) {
    _TX = { id: uid_('T'), log: [], u: u, type: 'opening' };
    try {
      append_('Transactions', [{ txn_id: _TX.id, txn_type: 'opening', status: 'PENDING', created_by: 'U1', created_at: now_() }]);
      openings.forEach(function (a) {
        var r = find_('Accounts', 'account_id', a.account_id), v = r2(Number(a.opening_balance));
        update_('Accounts', r, { opening_balance: v });
        opening_(u, fs, 'શરૂઆતની બાકી – ' + r.name, [{ a: r.account_id, dr: v }, { a: '3000', cr: v }], r.account_id);
      });
      update_('Transactions', find_('Transactions', 'txn_id', _TX.id), { status: 'POSTED', posted_at: now_() });
      _TX = null;
    } catch (x) { rollback_(); _TX = null; throw x; }
  }
  return { ok: true };
}

/* ============================ SETTINGS & MASTERS ============================ */
var SETTING_KEYS = ['company_name', 'address', 'mobile', 'email', 'state', 'upi_id', 'bank_details', 'invoice_footer', 'logo_data', 'allow_negative_stock'];
function updateSettings_(u, d) {
  var ch = {};
  Object.keys(d || {}).forEach(function (k) {
    if (SETTING_KEYS.indexOf(k) < 0) E('આ સેટિંગ બદલી શકાતું નથી: ' + k);
    var v = k === 'logo_data' ? String(d[k] || '') : txt_(d[k], 300);
    if (k === 'logo_data' && v.length > 45000) E('લોગો ખૂબ મોટો છે – નાની ઇમેજ પસંદ કરો');
    if (k === 'allow_negative_stock') v = v === 'TRUE' ? 'TRUE' : 'FALSE';
    setSetting_(k, v, u.user_id); ch[k] = k === 'logo_data' ? '(લોગો)' : v;
  });
  audit_(u, 'સેટિંગ બદલ્યું', 'SETTINGS', '', '', '', ch);
  return { ok: true };
}
function updateProduct_(u, d) {
  var p = prod_(d.product_id), patch = {};
  ['sku', 'name', 'category', 'hsn', 'unit'].forEach(function (k) { if (d[k] !== undefined) patch[k] = txt_(d[k], 120); });
  ['purchase_gst_rate', 'purchase_price', 'selling_price', 'min_stock'].forEach(function (k) { if (d[k] !== undefined) { var n = Number(d[k]); if (!isFinite(n) || n < 0) E('કિંમત સાચી લખો'); patch[k] = n; } });
  if (d.status === 'INACTIVE' || d.status === 'ACTIVE') patch.status = d.status;
  if (patch.name === '') E('નામ ખાલી ન હોઈ શકે');
  patch.updated_at = now_(); patch.version = p.version + 1;
  var before = {}; Object.keys(patch).forEach(function (k) { before[k] = p[k]; });
  update_('Products', p, patch);
  append_('AuditLog', [{ log_id: uid_('L'), ts: now_(), user_id: u.user_id, action: 'પ્રોડક્ટ સુધારી', entity_type: 'PRODUCT', entity_id: p.product_id, doc_no: p.product_id, before_json: JSON.stringify(before), after_json: JSON.stringify(patch) }]);
  return { ok: true };
}
function updateParty_(u, d) {
  var isC = d.kind === 'C', n = isC ? 'Customers' : 'Suppliers', r = find_(n, isC ? 'customer_id' : 'supplier_id', d.id); if (!r) E('મળ્યું નથી');
  var patch = {};
  ['name', 'mobile', 'address', 'city', 'state', 'gstin', 'notes', 'contact_person'].forEach(function (k) { if (d[k] !== undefined && SCHEMA[n].indexOf(k) >= 0) patch[k] = txt_(d[k], 200); });
  if (isC && d.credit_limit !== undefined) patch.credit_limit = Number(d.credit_limit) || 0;
  if (!isC && d.credit_days !== undefined) patch.credit_days = Number(d.credit_days) || 0;
  if (patch.name === '') E('નામ ખાલી ન હોઈ શકે');
  patch.version = r.version + 1;
  update_(n, r, patch);
  audit_(u, isC ? 'ગ્રાહક વિગત સુધારી' : 'સપ્લાયર વિગત સુધારી', n, d.id, d.id, '', patch);
  return { ok: true };
}
function addExpenseCategory_(u, d) {
  var name = txt_(d.name, 60); if (!name) E('પ્રકારનું નામ લખો');
  if (rows_('ExpenseCategories').some(function (c) { return c.name === name; })) E('આ પ્રકાર પહેલેથી છે');
  var used = rows_('Accounts').map(function (a) { return Number(a.account_id); }).filter(function (n) { return n >= 6001 && n < 6990; });
  var acc = String(Math.max.apply(null, used.concat([6000])) + 1), id = 'EC' + ('0' + (rows_('ExpenseCategories').length + 1)).slice(-2);
  append_('Accounts', [{ account_id: acc, name: name, type: 'EXPENSE', sub_type: 'OTHER', is_cash_bank: false, opening_balance: 0, balance: 0, is_system: false, active: true }]);
  append_('ExpenseCategories', [{ category_id: id, name: name, account_id: acc, is_default: false, active: true }]);
  audit_(u, 'નવો ખર્ચ પ્રકાર', 'EXPENSE_CATEGORY', id, '', '', { name: name });
  return { id: id };
}
function requestCorrection_(u, d) {
  var desc = txt_(d.description, 500); if (!desc) E('શું ખોટું છે તે લખો');
  var id = uid_('CR');
  append_('CorrectionRequests', [{ request_id: id, doc_type: txt_(d.doc_type, 20), doc_id: txt_(d.doc_id, 40), doc_no: txt_(d.doc_no, 40), requested_by: u.user_id, requested_at: now_(), description: desc, status: 'OPEN' }]);
  audit_(u, 'સુધારા વિનંતી મોકલી', d.doc_type, d.doc_id, d.doc_no, desc, null);
  return { id: id };
}
function resolveCorrection_(u, d) {
  var r = find_('CorrectionRequests', 'request_id', d.request_id); if (!r || r.status !== 'OPEN') E('વિનંતી મળી નથી');
  var st = d.status === 'APPROVED' ? 'APPROVED' : 'REJECTED';
  update_('CorrectionRequests', r, { status: st, resolved_by: u.user_id, resolved_at: now_(), resolution_note: txt_(d.note, 300) });
  audit_(u, st === 'APPROVED' ? 'સુધારા વિનંતી મંજૂર' : 'સુધારા વિનંતી નામંજૂર', r.doc_type, r.doc_id, r.doc_no, d.note, null);
  return { ok: true };
}

/* ============================ READ ============================ */
function bootstrap_(u) {
  var posted = {}, pendingOld = false, cut = Utilities.formatDate(new Date(Date.now() - 5 * 60000), TZ, "yyyy-MM-dd'T'HH:mm:ss");
  rows_('Transactions').forEach(function (t) { if (t.status === 'POSTED') posted[t.txn_id] = 1; else if (t.status === 'PENDING' && t.created_at < cut) pendingOld = true; });
  if (pendingOld) { withLock_(function () { repair_(u); }); _T = {}; return bootstrap_(u); }
  // Compact columnar format: {c:[columns], r:[[values]]} – the frontend expands it.
  function P(n, cols) {
    var rs = rows_(n).filter(function (r) { return !r.txn_id || posted[r.txn_id] || n === 'Transactions'; });
    return { c: cols, r: rs.map(function (r) { return cols.map(function (k) { return r[k]; }); }) };
  }
  function ALL(n) { var h = SCHEMA[n]; return { c: h, r: rows_(n).map(function (r) { return h.map(function (k) { return r[k]; }); }) }; }
  var s = {}; rows_('Settings').forEach(function (r) { s[r.key] = r.value; });
  var cur = fyOf_(today_()), series = {};
  rows_('NumberSeries').forEach(function (r) { if (r.fy === cur) series[r.series_key] = r.last_no; });
  var sales = P('Sales', ['sale_id', 'invoice_no', 'invoice_date', 'doc_type', 'customer_id', 'customer_name_snap', 'customer_address_snap', 'gross_amount', 'discount_amount', 'round_off', 'total_amount', 'amount_received', 'returns_credit', 'balance_due', 'cogs_amount', 'status', 'cancel_reason', 'cancelled_by', 'cancelled_at', 'notes', 'created_by']);
  var purchases = P('Purchases', ['purchase_id', 'purchase_no', 'entry_date', 'doc_type', 'supplier_id', 'supplier_invoice_no', 'supplier_invoice_date', 'supplier_gstin_snap', 'basic_amount', 'gst_on_bill', 'freight_other', 'round_off', 'total_amount', 'amount_paid', 'returns_debit', 'balance_due', 'status', 'cancel_reason', 'notes', 'created_by']);
  var okSale = {}, okPur = {}, okSR = {}, okPR = {};
  sales.r.forEach(function (r) { okSale[r[0]] = 1; }); purchases.r.forEach(function (r) { okPur[r[0]] = 1; });
  var sret = P('SalesReturns', ['return_id', 'return_no', 'return_date', 'sale_id', 'customer_id', 'goods_received', 'reason', 'gross_amount', 'total_credit', 'status']);
  var pret = P('PurchaseReturns', ['return_id', 'return_no', 'return_date', 'purchase_id', 'supplier_id', 'reason', 'total_debit', 'status']);
  sret.r.forEach(function (r) { okSR[r[0]] = 1; }); pret.r.forEach(function (r) { okPR[r[0]] = 1; });
  function CH(n, cols, key, ok) { var rs = rows_(n).filter(function (r) { return ok[r[key]]; }); return { c: cols, r: rs.map(function (r) { return cols.map(function (k) { return r[k]; }); }) }; }
  var d = {
    version: APP_VERSION, today: today_(), fy: cur, me: u, settings: s, series: series,
    users: rows_('Users').map(function (x) { return { user_id: x.user_id, username: x.username, display_name: x.display_name, role: x.role, active: x.active, last_login_at: x.last_login_at }; }),
    accounts: ALL('Accounts'), products: ALL('Products'), customers: ALL('Customers'), suppliers: ALL('Suppliers'), expenseCategories: ALL('ExpenseCategories'),
    sales: sales, salesItems: CH('SalesItems', ['sale_item_id', 'sale_id', 'product_id', 'product_name_snap', 'unit', 'qty', 'rate', 'discount_pct', 'discount_amount', 'net_amount', 'cost_rate'], 'sale_id', okSale),
    purchases: purchases, purchaseItems: CH('PurchaseItems', ['purchase_item_id', 'purchase_id', 'product_id', 'qty', 'rate', 'discount_pct', 'basic_amount', 'gst_rate', 'gst_amount', 'freight_share', 'landed_amount', 'avg_cost_after'], 'purchase_id', okPur),
    payments: P('Payments', ['payment_id', 'voucher_no', 'direction', 'payment_date', 'party_id', 'amount', 'mode', 'cash_bank_account_id', 'reference_no', 'against_doc', 'notes', 'status', 'cancel_reason']),
    expenses: P('Expenses', ['expense_id', 'expense_no', 'expense_date', 'category_id', 'description', 'amount', 'gst_amount', 'mode', 'cash_bank_account_id', 'reference_no', 'vendor_name', 'status', 'cancel_reason']),
    transfers: P('Transfers', ['transfer_id', 'transfer_no', 'transfer_date', 'from_account_id', 'to_account_id', 'amount', 'reference', 'notes', 'status']),
    salesReturns: sret, salesReturnItems: CH('SalesReturnItems', ['return_id', 'sale_item_id', 'product_id', 'qty', 'rate', 'amount', 'cost_rate'], 'return_id', okSR),
    purchaseReturns: pret, purchaseReturnItems: CH('PurchaseReturnItems', ['return_id', 'purchase_item_id', 'product_id', 'qty', 'landed_rate', 'amount'], 'return_id', okPR),
    adjustments: P('StockAdjustments', ['adj_id', 'adj_no', 'adj_date', 'product_id', 'qty_change', 'rate', 'value', 'reason']),
    stock: P('StockLedger', ['move_date', 'product_id', 'move_type', 'source_doc_id', 'qty_in', 'qty_out', 'value_change', 'balance_qty', 'balance_value']),
    journal: P('Journal', ['journal_id', 'journal_date', 'source_doc_type', 'source_doc_id', 'doc_no', 'narration', 'is_reversal']),
    journalItems: P('JournalItems', ['journal_id', 'account_id', 'party_type', 'party_id', 'debit', 'credit']),
    corrections: ALL('CorrectionRequests')
  };
  if (u.role === 'ADMIN') d.audit = rows_('AuditLog').slice(-1500).map(function (a) { return { ts: a.ts, user_id: a.user_id, action: a.action, entity_type: a.entity_type, doc_no: a.doc_no, reason: a.reason, after_json: a.after_json }; });
  return d;
}

/* ============================ MAINTENANCE ============================ */
function repair_(u) {
  // Remove rows of transactions that never reached POSTED, then rebuild all caches from posted entries.
  var tx = rows_('Transactions'), bad = {};
  tx.forEach(function (t) { if (t.status !== 'POSTED') bad[t.txn_id] = 1; });
  var removed = 0;
  Object.keys(SCHEMA).forEach(function (n) {
    if (SCHEMA[n].indexOf('txn_id') < 0 || n === 'Transactions') return;
    var t = tbl_(n);
    for (var i = t.rows.length - 1; i >= 0; i--) if (t.rows[i].txn_id && bad[t.rows[i].txn_id]) { t.sh.deleteRow(t.rows[i]._r); removed++; }
  });
  tx.forEach(function (t) { if (t.status === 'PENDING') update_('Transactions', t, { status: 'FAILED' }); });
  _T = {};
  var acc = {}, cu = {}, su = {};
  rows_('JournalItems').forEach(function (i) {
    acc[i.account_id] = r2((acc[i.account_id] || 0) + i.debit - i.credit);
    if (i.party_type === 'C') cu[i.party_id] = r2((cu[i.party_id] || 0) + i.debit - i.credit);
    if (i.party_type === 'S') su[i.party_id] = r2((su[i.party_id] || 0) + i.credit - i.debit);
  });
  rows_('Accounts').forEach(function (a) { if (a.balance !== (acc[a.account_id] || 0)) update_('Accounts', a, { balance: acc[a.account_id] || 0 }); });
  rows_('Customers').forEach(function (c) { if (c.balance !== (cu[c.customer_id] || 0)) update_('Customers', c, { balance: cu[c.customer_id] || 0 }); });
  rows_('Suppliers').forEach(function (s) { if (s.balance !== (su[s.supplier_id] || 0)) update_('Suppliers', s, { balance: su[s.supplier_id] || 0 }); });
  var pq = {};
  rows_('StockLedger').forEach(function (m) { var x = pq[m.product_id] || (pq[m.product_id] = { q: 0, v: 0 }); x.q = r2(x.q + m.qty_in - m.qty_out); x.v = r2(x.v + m.value_change); });
  rows_('Products').forEach(function (p) { var x = pq[p.product_id] || { q: 0, v: 0 }; if (p.current_qty !== x.q || p.stock_value !== x.v) update_('Products', p, { current_qty: x.q, stock_value: x.v, avg_cost: x.q > 0 ? r2(x.v / x.q) : p.avg_cost }); });
  audit_(u, 'ડેટા ચકાસણી / સમારકામ', 'SYSTEM', '', '', '', { removed_rows: removed });
  return { ok: true, removed: removed };
}
function backupNow() {
  var ss = SS_(), file = DriveApp.getFileById(ss.getId()), name = 'વેપાર હિસાબ બેકઅપ';
  var it = DriveApp.getFoldersByName(name), folder = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  var stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH-mm');
  file.makeCopy(ss.getName() + ' – ' + stamp, folder);
  var files = [], f = folder.getFiles(); while (f.hasNext()) files.push(f.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(30).forEach(function (x) { x.setTrashed(true); });
  try { _T = {}; setSetting_('last_backup_at', now_(), 'system'); } catch (x) {}
  return { ok: true, at: stamp, folder_url: folder.getUrl() };
}
function nightlyBackup() { withLock_(function () { return backupNow(); }); }
