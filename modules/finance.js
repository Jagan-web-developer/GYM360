/**
 * GYM 360 — Billing & Accounts (Decimal-Safe P&L, Cashbook, GST Invoices) + Staff & Payroll
 */
import { addMoney, calcGstBreakdown, esc, exportCSV, exportExcel, fromPaise, money, printDocument, showToast, todayISO, toPaise } from '../assets/js/export-utils.js';
import { openFormDialog } from '../components/app-shell.js';
import { filterTenantRows, mutateSandbox } from './api.js';

export function renderFinance({ viewEl, db, session, branchFilter, refresh }) {
  const income = filterTenantRows(db.income, session, branchFilter);
  const expenses = filterTenantRows(db.expenses, session, branchFilter);
  const invoices = filterTenantRows(db.invoices, session, branchFilter);

  const totalIncomePaise = income.reduce((a, x) => a + toPaise(x.amount), 0);
  const totalExpPaise = expenses.reduce((a, x) => a + toPaise(x.amount), 0);
  const netProfit = fromPaise(totalIncomePaise - totalExpPaise);
  const cashInHand = fromPaise(income.filter((i) => i.mode === 'cash').reduce((a, x) => a + toPaise(x.amount), 0) - expenses.filter((e) => e.mode === 'cash').reduce((a, x) => a + toPaise(x.amount), 0));
  const pendingDues = fromPaise(invoices.filter((i) => i.status !== 'paid').reduce((a, i) => a + (toPaise(i.total) - toPaise(i.paid)), 0));

  viewEl.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><small>Total Income</small><strong>${money(fromPaise(totalIncomePaise))}</strong><small>${income.length} ledger entries</small></div>
      <div class="kpi-card"><small>Total Expenses</small><strong>${money(fromPaise(totalExpPaise))}</strong><small>${expenses.length} vouchers</small></div>
      <div class="kpi-card"><small>Net Profit (P&amp;L)</small><strong style="color:${netProfit >= 0 ? '#4ade80' : '#f87171'}">${money(netProfit)}</strong><small>Decimal-safe calculation</small></div>
      <div class="kpi-card"><small>Cashbook / Pending Dues</small><strong>${money(cashInHand)}</strong><small>Receivables: ${money(pendingDues)}</small></div>
    </div>

    <div class="panel-card">
      <div class="toolbar">
        <h3 style="margin:0">GST Invoices &amp; Collections</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-ghost" id="expPlCsv">Export CSV</button>
          <button class="btn-ghost" id="expPlXls">Export Excel</button>
          <button class="btn-ghost" id="expPlPdf">Print P&amp;L PDF</button>
          <button class="btn-primary" id="newInvBtn">+ Create Invoice</button>
        </div>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Invoice #</th><th>Customer</th><th>Type</th><th>Taxable</th><th>GST%</th><th>Total</th><th>Paid</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${invoices.map((i) => `
          <tr>
            <td><strong>${esc(i.number)}</strong><br><small class="muted">${esc(i.date)}</small></td>
            <td>${esc(i.customer)}</td>
            <td>${esc(i.type)}</td>
            <td>${money(i.taxable)}</td>
            <td>${i.gst}%</td>
            <td><strong>${money(i.total)}</strong></td>
            <td>${money(i.paid)}</td>
            <td><span class="badge ${i.status === 'paid' ? 'success' : i.status === 'partial' ? 'warning' : 'danger'}">${esc(i.status)}</span></td>
            <td>
              ${i.status !== 'paid' ? `<button class="btn-primary" data-collect="${esc(i.id)}" style="padding:5px 9px;font-size:12px">Collect Balance</button>` : ''}
              <button class="btn-ghost" data-inv-print="${esc(i.id)}">PDF</button>
            </td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>

    <div class="split-grid">
      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">Income Ledger</h3><button class="btn-ghost" id="addIncBtn">+ Record Income</button></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Mode</th><th>Amount</th></tr></thead>
          <tbody>${income.map((i) => `<tr><td>${esc(i.date)}</td><td><span class="badge">${esc(i.category)}</span></td><td>${esc(i.description)}</td><td>${esc(i.mode)}</td><td><strong>${money(i.amount)}</strong></td></tr>`).join('')}</tbody>
        </table></div>
      </div>

      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">Expense Ledger</h3><button class="btn-ghost" id="addExpBtn">+ Record Expense</button></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Mode</th><th>Amount</th></tr></thead>
          <tbody>${expenses.map((e) => `<tr><td>${esc(e.date)}</td><td><span class="badge warning">${esc(e.category)}</span></td><td>${esc(e.description)}</td><td>${esc(e.mode)}</td><td><strong>${money(e.amount)}</strong></td></tr>`).join('')}</tbody>
        </table></div>
      </div>
    </div>
  `;

  document.getElementById('newInvBtn').onclick = () => openFormDialog('Create GST Invoice', [
    { name: 'customer', label: 'Customer Name', required: true },
    { name: 'type', label: 'Category', type: 'select', options: ['membership', 'pt', 'product', 'service', 'locker'] },
    { name: 'taxable', label: 'Taxable Amount (₹)', type: 'number', step: '0.01', required: true },
    { name: 'gst', label: 'GST %', type: 'number', default: 18 },
    { name: 'paid', label: 'Amount Paid Now (₹)', type: 'number', step: '0.01', default: 0 }
  ], {}, (v) => {
    const bd = calcGstBreakdown(v.taxable, v.gst);
    const paid = Math.min(bd.total, Number(v.paid || 0));
    const status = paid >= bd.total ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    mutateSandbox((d) => {
      d.invoices.unshift({ id: 'inv-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', number: 'INV-' + Date.now().toString().slice(-6), customer: v.customer, type: v.type, taxable: bd.taxable, gst: Number(v.gst), total: bd.total, paid, status, date: todayISO() });
      if (paid > 0) d.income.unshift({ id: 'inc-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', category: v.type === 'pt' ? 'personal_training' : v.type, description: `Invoice payment (${v.customer})`, amount: paid, mode: 'upi', date: todayISO() });
    });
    showToast('Invoice created.', 'success');
    refresh();
  });

  document.getElementById('addIncBtn').onclick = () => openFormDialog('Record Income', [
    { name: 'category', label: 'Category', type: 'select', options: ['membership', 'personal_training', 'product_sales', 'steam_bath', 'service', 'locker_rental', 'other'] },
    { name: 'description', label: 'Description', required: true },
    { name: 'amount', label: 'Amount (₹)', type: 'number', step: '0.01', required: true },
    { name: 'mode', label: 'Mode', type: 'select', options: ['upi', 'cash', 'bank', 'razorpay'] }
  ], {}, (v) => {
    mutateSandbox((d) => d.income.unshift({ id: 'inc-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', ...v, amount: Number(v.amount), date: todayISO() }));
    refresh();
  });

  document.getElementById('addExpBtn').onclick = () => openFormDialog('Record Expense', [
    { name: 'category', label: 'Category', type: 'select', options: ['rent', 'electricity', 'water', 'salary', 'equipment_purchase', 'equipment_maintenance', 'product_purchase', 'marketing', 'cleaning', 'internet', 'other'] },
    { name: 'description', label: 'Description', required: true },
    { name: 'amount', label: 'Amount (₹)', type: 'number', step: '0.01', required: true },
    { name: 'mode', label: 'Mode', type: 'select', options: ['bank', 'cash', 'upi'] }
  ], {}, (v) => {
    mutateSandbox((d) => d.expenses.unshift({ id: 'exp-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', ...v, amount: Number(v.amount), date: todayISO() }));
    refresh();
  });

  viewEl.querySelectorAll('[data-collect]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => {
      const inv = d.invoices.find((x) => x.id === b.dataset.collect);
      if (!inv) return;
      const due = fromPaise(toPaise(inv.total) - toPaise(inv.paid));
      inv.paid = inv.total; inv.status = 'paid';
      d.income.unshift({ id: 'inc-' + Date.now(), gym_id: inv.gym_id, branch_id: inv.branch_id, category: inv.type === 'product' ? 'product_sales' : 'membership', description: `Balance collected (${inv.number})`, amount: due, mode: 'upi', date: todayISO() });
    });
    showToast('Invoice settled.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-inv-print]').forEach((b) => b.onclick = () => {
    const i = invoices.find((x) => x.id === b.dataset.invPrint);
    if (!i) return;
    const bd = calcGstBreakdown(i.taxable, i.gst);
    printDocument(i.number, `<h1>GYM 360 GST Tax Invoice</h1><p class="meta">Invoice: ${esc(i.number)} · Customer: ${esc(i.customer)} · Date: ${esc(i.date)}</p><table><tr><th>Taxable Value</th><td>${money(bd.taxable)}</td></tr><tr><th>CGST (${i.gst / 2}%)</th><td>${money(bd.cgst)}</td></tr><tr><th>SGST (${i.gst / 2}%)</th><td>${money(bd.sgst)}</td></tr><tr><th>Total</th><td><strong>${money(i.total)}</strong></td></tr><tr><th>Paid</th><td>${money(i.paid)} (${esc(i.status)})</td></tr></table>`);
  });

  const plRows = [
    ...income.map((i) => ['Income', i.date, i.category, i.description, i.mode, Number(i.amount)]),
    ...expenses.map((e) => ['Expense', e.date, e.category, e.description, e.mode, -Number(e.amount)])
  ];
  document.getElementById('expPlCsv').onclick = () => exportCSV('gym360-pnl', ['Type', 'Date', 'Category', 'Description', 'Mode', 'Amount'], plRows);
  document.getElementById('expPlXls').onclick = () => exportExcel('gym360-pnl', 'ProfitAndLoss', ['Type', 'Date', 'Category', 'Description', 'Mode', 'Amount'], plRows);
  document.getElementById('expPlPdf').onclick = () => printDocument('GYM 360 Profit & Loss', `<h1>Profit &amp; Loss Statement</h1><p class="meta">Total Income: ${money(fromPaise(totalIncomePaise))} · Total Expenses: ${money(fromPaise(totalExpPaise))} · Net Profit: ${money(netProfit)}</p><table><thead><tr><th>Type</th><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead><tbody>${plRows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${esc(r[3])}</td><td>${money(r[5])}</td></tr>`).join('')}</tbody></table>`);
}

export function renderStaffAndPayroll({ viewEl, db, session, branchFilter, refresh }) {
  const staff = filterTenantRows(db.staff, session, branchFilter);
  const payroll = filterTenantRows(db.payroll, session, '');

  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Staff Directory, Shifts &amp; Salaries</h3><button class="btn-primary" id="addStaffBtn">+ Add Employee</button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Code</th><th>Employee</th><th>Role / Dept</th><th>Shift</th><th>Base Salary</th><th>OT Rate</th><th>Status</th></tr></thead>
        <tbody>${staff.map((s) => `
          <tr>
            <td><strong>${esc(s.employee_code)}</strong></td>
            <td><strong>${esc(s.full_name)}</strong><br><small class="muted">${esc(s.phone)}</small></td>
            <td>${esc(s.role_title)} (${esc(s.department)})</td>
            <td>${esc(s.shift)}</td>
            <td>${money(s.base_salary)}</td>
            <td>${money(s.overtime_rate)}/hr</td>
            <td><span class="badge success">${esc(s.status)}</span></td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>

    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Monthly Payroll, Overtime, Commissions &amp; Payslips</h3><button class="btn-primary" id="genPayBtn">+ Generate Payroll</button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Employee</th><th>Month</th><th>Base</th><th>Overtime</th><th>Commission</th><th>Incentive</th><th>Advance</th><th>Net Pay</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${payroll.map((p) => {
          const net = addMoney(addMoney(p.base, p.overtime_pay), addMoney(p.commission, p.incentive)) - Number(p.advance || 0);
          return `<tr>
            <td><strong>${esc(p.staff_name)}</strong></td>
            <td>${esc(p.month)}</td>
            <td>${money(p.base)}</td>
            <td>${p.overtime_hrs}h (${money(p.overtime_pay)})</td>
            <td>${money(p.commission)}</td>
            <td>${money(p.incentive)}</td>
            <td>-${money(p.advance)}</td>
            <td><strong>${money(net)}</strong></td>
            <td><span class="badge ${p.status === 'paid' ? 'success' : 'warning'}">${esc(p.status)}</span></td>
            <td>
              ${p.status !== 'paid' ? `<button class="btn-primary" data-pay-emp="${esc(p.id)}" style="padding:5px 9px;font-size:12px">Mark Paid</button>` : ''}
              <button class="btn-ghost" data-slip="${esc(p.id)}">Payslip</button>
            </td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
    </div>
  `;

  document.getElementById('addStaffBtn').onclick = () => openFormDialog('Register Employee', [
    { name: 'full_name', label: 'Full Name', required: true },
    { name: 'role_title', label: 'Role Title', required: true },
    { name: 'department', label: 'Department', default: 'Operations' },
    { name: 'phone', label: 'Phone', required: true },
    { name: 'shift', label: 'Shift', default: 'Morning (6AM-2PM)' },
    { name: 'base_salary', label: 'Base Salary (₹)', type: 'number', default: 22000 },
    { name: 'overtime_rate', label: 'Overtime Rate (₹/hr)', type: 'number', default: 200 }
  ], {}, (v) => {
    mutateSandbox((d) => d.staff.push({ id: 'st-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', employee_code: 'EMP-' + String(d.staff.length + 1).padStart(3, '0'), ...v, base_salary: Number(v.base_salary), overtime_rate: Number(v.overtime_rate), status: 'active' }));
    refresh();
  });

  document.getElementById('genPayBtn').onclick = () => openFormDialog('Generate Staff Payroll', [
    { name: 'staff_id', label: 'Employee', type: 'select', options: staff.map((s) => ({ value: s.id, label: `${s.full_name} (${money(s.base_salary)})` })) },
    { name: 'month', label: 'Pay Month', default: '2026-12' },
    { name: 'overtime_hrs', label: 'Overtime Hours', type: 'number', default: 0 },
    { name: 'commission', label: 'Trainer Commission (₹)', type: 'number', default: 0 },
    { name: 'incentive', label: 'Incentive (₹)', type: 'number', default: 0 },
    { name: 'advance', label: 'Advance Deduction (₹)', type: 'number', default: 0 }
  ], {}, (v) => {
    mutateSandbox((d) => {
      const s = d.staff.find((x) => x.id === v.staff_id);
      if (!s) return;
      d.payroll.unshift({
        id: 'pay-' + Date.now(), gym_id: s.gym_id, staff_id: s.id, staff_name: s.full_name, month: v.month,
        base: s.base_salary, overtime_hrs: Number(v.overtime_hrs), overtime_pay: Number(v.overtime_hrs) * s.overtime_rate,
        commission: Number(v.commission), incentive: Number(v.incentive), advance: Number(v.advance), status: 'approved'
      });
    });
    showToast('Payroll generated.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-pay-emp]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => {
      const p = d.payroll.find((x) => x.id === b.dataset.payEmp);
      if (!p) return;
      const net = Number(p.base) + Number(p.overtime_pay) + Number(p.commission) + Number(p.incentive) - Number(p.advance);
      p.status = 'paid';
      d.expenses.unshift({ id: 'exp-' + Date.now(), gym_id: p.gym_id, branch_id: 'br-1', category: 'salary', description: `Salary ${p.staff_name} (${p.month})`, amount: net, mode: 'bank', date: todayISO() });
    });
    showToast('Salary paid & expense recorded in Accounts.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-slip]').forEach((b) => b.onclick = () => {
    const p = payroll.find((x) => x.id === b.dataset.slip);
    if (!p) return;
    const net = Number(p.base) + Number(p.overtime_pay) + Number(p.commission) + Number(p.incentive) - Number(p.advance);
    printDocument(`Payslip ${p.staff_name}`, `<h1>GYM 360 Employee Payslip</h1><p class="meta">Employee: ${esc(p.staff_name)} · Month: ${esc(p.month)}</p><table><tr><th>Base Salary</th><td>${money(p.base)}</td></tr><tr><th>Overtime (${p.overtime_hrs}h)</th><td>${money(p.overtime_pay)}</td></tr><tr><th>Commission</th><td>${money(p.commission)}</td></tr><tr><th>Incentive</th><td>${money(p.incentive)}</td></tr><tr><th>Advance Deduction</th><td>-${money(p.advance)}</td></tr><tr><th>Net Pay</th><td><strong>${money(net)}</strong></td></tr></table>`);
  });
}
