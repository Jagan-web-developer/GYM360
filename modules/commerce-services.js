/**
 * GYM 360 — E-Commerce & POS, Inventory & Suppliers, Dynamic Services & Booking Calendar, Equipment & Lockers
 */
import { esc, exportCSV, generateBarcodeSvg, money, printDocument, showToast, todayISO } from '../assets/js/export-utils.js';
import { openFormDialog } from '../components/app-shell.js';
import { bookServiceSlot, filterTenantRows, mutateSandbox, placeProductOrder } from './api.js';

export function renderCommercePOS({ viewEl, db, session, branchFilter, refresh }) {
  const products = filterTenantRows(db.products, session, branchFilter);
  const orders = filterTenantRows(db.orders, session, branchFilter);

  viewEl.innerHTML = `
    <div class="split-grid">
      <div class="panel-card">
        <div class="toolbar">
          <h3 style="margin:0">Products Catalog (Food &amp; Equipment)</h3>
          <button class="btn-primary" id="addProdBtn">+ Add Product</button>
        </div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>SKU / Barcode</th><th>Product</th><th>Category</th><th>Price (GST%)</th><th>Stock</th><th>POS Action</th></tr></thead>
          <tbody>${products.map((p) => `
            <tr>
              <td><strong>${esc(p.sku)}</strong><br>${generateBarcodeSvg(p.barcode || p.sku, 120, 30)}</td>
              <td><strong>${esc(p.name)}</strong><br><small class="muted">${esc(p.variant || '')}</small></td>
              <td><span class="badge">${esc(p.category)}</span></td>
              <td>${money(p.price)} (${p.gst}%)</td>
              <td><span class="badge ${p.stock <= (p.min_stock || 5) ? 'danger' : 'success'}">${p.stock}</span></td>
              <td><button class="btn-primary" data-pos-sell="${esc(p.id)}" ${p.stock < 1 ? 'disabled' : ''} style="padding:6px 10px;font-size:12px">POS Sell</button></td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>

      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">Orders &amp; Fulfillment</h3><button class="btn-ghost" id="expOrdCsv">Export CSV</button></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Order #</th><th>Customer</th><th>Channel</th><th>Total</th><th>Status</th><th>Receipt</th></tr></thead>
          <tbody>${orders.map((o) => `
            <tr>
              <td><strong>${esc(o.order_number)}</strong><br><small class="muted">${esc(o.date)}</small></td>
              <td>${esc(o.customer)}</td>
              <td>${esc(o.channel)} · ${esc(o.fulfillment)}</td>
              <td><strong>${money(o.total)}</strong><br><small class="muted">GST ${money(o.gst)}</small></td>
              <td><span class="badge success">${esc(o.order_status)}</span></td>
              <td><button class="btn-ghost" data-print-ord="${esc(o.id)}">Invoice</button></td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>
    </div>
  `;

  document.getElementById('addProdBtn').onclick = () => openFormDialog('Create Product', [
    { name: 'name', label: 'Product Name', required: true },
    { name: 'category', label: 'Category', type: 'select', options: ['Food', 'Equipment'] },
    { name: 'sku', label: 'SKU', required: true },
    { name: 'barcode', label: 'Barcode', default: '890100000999' },
    { name: 'variant', label: 'Variant (e.g. 1kg Chocolate)' },
    { name: 'price', label: 'Selling Price (₹)', type: 'number', required: true },
    { name: 'cost', label: 'Cost Price (₹)', type: 'number', default: 100 },
    { name: 'gst', label: 'GST %', type: 'number', default: 18 },
    { name: 'stock', label: 'Opening Stock', type: 'number', default: 10 }
  ], {}, (v) => {
    mutateSandbox((d) => d.products.unshift({
      id: 'pr-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1',
      ...v, price: Number(v.price), cost: Number(v.cost), gst: Number(v.gst), stock: Number(v.stock), min_stock: 5, batch: 'B-NEW', expiry: ''
    }));
    showToast('Product created & synced to Customer Shop.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-pos-sell]').forEach((b) => b.onclick = () => {
    const prod = products.find((p) => p.id === b.dataset.posSell);
    if (!prod) return;
    openFormDialog(`POS Checkout — ${prod.name}`, [
      { name: 'customerName', label: 'Customer Name', required: true, default: 'Walk-in Customer' },
      { name: 'qty', label: `Quantity (Max ${prod.stock})`, type: 'number', min: 1, default: 1, required: true },
      { name: 'paymentMethod', label: 'Payment Mode', type: 'select', options: ['upi', 'cash', 'card'] },
      { name: 'couponCode', label: 'Coupon Code (optional)' }
    ], {}, async (v) => {
      try {
        await placeProductOrder({
          gymId: session.gym_id || 'gym-1', branchId: branchFilter || 'br-1',
          customerName: v.customerName, channel: 'pos', fulfillment: 'pickup',
          paymentMethod: v.paymentMethod, couponCode: v.couponCode,
          items: [{ product_id: prod.id, qty: Number(v.qty) }]
        });
        showToast('POS sale recorded! Inventory & Accounts updated.', 'success');
        refresh();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  viewEl.querySelectorAll('[data-print-ord]').forEach((b) => b.onclick = () => {
    const o = orders.find((x) => x.id === b.dataset.printOrd);
    if (!o) return;
    printDocument(`Invoice ${o.order_number}`, `<h1>GYM 360 Tax Invoice</h1><p class="meta">Order: ${esc(o.order_number)} · Customer: ${esc(o.customer)} · Date: ${esc(o.date)}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead><tbody>${(o.items || []).map((i) => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${money(i.price)}</td></tr>`).join('')}</tbody></table><h3>Subtotal: ${money(o.subtotal)} · GST: ${money(o.gst)} · Total: ${money(o.total)}</h3>`);
  });

  document.getElementById('expOrdCsv').onclick = () => exportCSV('orders', ['Order #', 'Customer', 'Channel', 'Subtotal', 'GST', 'Total', 'Status'], orders.map((o) => [o.order_number, o.customer, o.channel, o.subtotal, o.gst, o.total, o.order_status]));
}

export function renderInventory({ viewEl, db, session, branchFilter, refresh }) {
  const products = filterTenantRows(db.products, session, branchFilter);
  const suppliers = filterTenantRows(db.suppliers, session, '');
  const pos = filterTenantRows(db.purchase_orders, session, '');
  const valuation = products.reduce((a, p) => a + Number(p.cost || p.price * 0.6) * Number(p.stock || 0), 0);
  const lowStock = products.filter((p) => Number(p.stock) <= Number(p.min_stock || 5));

  viewEl.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><small>Inventory Valuation (Cost)</small><strong>${money(valuation)}</strong><small>${products.length} active SKUs</small></div>
      <div class="kpi-card"><small>Low Stock Alerts</small><strong style="color:${lowStock.length ? '#fbbf24' : 'inherit'}">${lowStock.length}</strong><small>${lowStock.map((x) => x.name).join(', ') || 'All healthy'}</small></div>
      <div class="kpi-card"><small>Suppliers</small><strong>${suppliers.length}</strong><small>Active vendors</small></div>
      <div class="kpi-card"><small>Purchase Orders</small><strong>${pos.length}</strong><small>Procurement tracking</small></div>
    </div>

    <div class="panel-card">
      <div class="toolbar">
        <h3 style="margin:0">Stock Ledger, Batch &amp; Expiry Monitoring</h3>
        <div style="display:flex;gap:8px">
          <button class="btn-ghost" id="addSupBtn">+ Supplier</button>
          <button class="btn-primary" id="stockInBtn">+ Stock-In / Adjust</button>
        </div>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>SKU</th><th>Product</th><th>Current / Min</th><th>Batch</th><th>Expiry</th><th>Status</th></tr></thead>
        <tbody>${products.map((p) => `
          <tr>
            <td>${esc(p.sku)}</td>
            <td><strong>${esc(p.name)}</strong></td>
            <td><strong>${p.stock}</strong> / ${p.min_stock || 5}</td>
            <td>${esc(p.batch || '—')}</td>
            <td>${esc(p.expiry || 'N/A')}</td>
            <td>${p.stock <= (p.min_stock || 5) ? '<span class="badge danger">Low Stock</span>' : '<span class="badge success">In Stock</span>'}</td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>

    <div class="panel-card">
      <h3 style="margin-top:0">Suppliers &amp; Purchase Orders</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Supplier</th><th>Contact</th><th>GSTIN</th><th>Terms</th></tr></thead>
        <tbody>${suppliers.map((s) => `<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.contact)} · ${esc(s.phone)}</td><td>${esc(s.gstin)}</td><td>${esc(s.terms)}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;

  document.getElementById('addSupBtn').onclick = () => openFormDialog('Register Supplier', [
    { name: 'name', label: 'Supplier Name', required: true },
    { name: 'contact', label: 'Contact Person', required: true },
    { name: 'phone', label: 'Phone', required: true },
    { name: 'gstin', label: 'GSTIN' },
    { name: 'terms', label: 'Payment Terms', default: 'Net 30' }
  ], {}, (v) => {
    mutateSandbox((d) => d.suppliers.push({ id: 'sup-' + Date.now(), gym_id: session.gym_id || 'gym-1', ...v }));
    showToast('Supplier registered.', 'success');
    refresh();
  });

  document.getElementById('stockInBtn').onclick = () => openFormDialog('Stock-In / Adjustment', [
    { name: 'product_id', label: 'Product', type: 'select', options: products.map((p) => ({ value: p.id, label: `${p.name} (Cur: ${p.stock})` })) },
    { name: 'delta', label: 'Quantity Change (+ for Stock-in, - for Damaged/Out)', type: 'number', default: 10, required: true },
    { name: 'batch', label: 'Batch Number' },
    { name: 'expiry', label: 'Expiry Date (optional)', type: 'date' }
  ], {}, (v) => {
    const delta = Number(v.delta);
    mutateSandbox((d) => {
      const p = d.products.find((x) => x.id === v.product_id);
      if (!p) return;
      if (p.stock + delta < 0) { showToast('Blocked: negative stock is not allowed.', 'error'); return; }
      p.stock += delta;
      if (v.batch) p.batch = v.batch;
      if (v.expiry) p.expiry = v.expiry;
    });
    showToast('Inventory updated.', 'success');
    refresh();
  });
}

export function renderServicesAndBookings({ viewEl, db, session, branchFilter, refresh, mode = 'both' }) {
  const services = filterTenantRows(db.services, session, branchFilter);
  const bookings = filterTenantRows(db.bookings, session, branchFilter);

  viewEl.innerHTML = `
    ${mode !== 'bookings' ? `
      <div class="panel-card">
        <div class="toolbar">
          <div>
            <h3 style="margin:0">Dynamic Service &amp; Add-On Builder</h3>
            <small class="muted">Active services created here automatically publish to the Customer Website.</small>
          </div>
          <button class="btn-primary" id="addSrvBtn">+ Create Service</button>
        </div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Service</th><th>Category</th><th>Price</th><th>Duration</th><th>Max Cap</th><th>Add-on</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${services.map((s) => `
            <tr>
              <td><strong>${esc(s.name)}</strong></td>
              <td>${esc(s.category)}</td>
              <td>${money(s.price)}</td>
              <td>${s.duration} min</td>
              <td>${s.capacity}</td>
              <td>${s.addon ? 'Yes' : 'No'}</td>
              <td><span class="badge ${s.status === 'active' ? 'success' : 'warning'}">${esc(s.status)}</span></td>
              <td><button class="btn-ghost" data-tog-srv="${esc(s.id)}">${s.status === 'active' ? 'Disable' : 'Activate'}</button></td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>` : ''}

    <div class="panel-card">
      <div class="toolbar">
        <h3 style="margin:0">Centralized Booking Calendar</h3>
        <button class="btn-primary" id="newBkBtn">+ New Booking</button>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Date &amp; Slot</th><th>Service / Class</th><th>Customer</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${bookings.map((b) => `
          <tr>
            <td><strong>${esc(b.date)}</strong> · ${esc(b.slot_time)}</td>
            <td>${esc(b.service_name)}</td>
            <td>${esc(b.customer_name)}<br><small class="muted">${esc(b.customer_email)}</small></td>
            <td>${money(b.amount)}</td>
            <td><span class="badge ${b.status === 'confirmed' ? 'success' : b.status === 'waitlisted' ? 'warning' : 'danger'}">${esc(b.status)}</span></td>
            <td>
              <button class="btn-ghost" data-bk-done="${esc(b.id)}">Complete</button>
              <button class="btn-danger" data-bk-cancel="${esc(b.id)}">Cancel</button>
            </td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;

  document.getElementById('addSrvBtn')?.addEventListener('click', () => openFormDialog('Build Dynamic Service', [
    { name: 'name', label: 'Service Name', required: true },
    { name: 'category', label: 'Category', default: 'Recovery' },
    { name: 'price', label: 'Single Session Price (₹)', type: 'number', required: true },
    { name: 'duration', label: 'Duration (Minutes)', type: 'number', default: 45 },
    { name: 'capacity', label: 'Max Capacity / Slot', type: 'number', default: 8 },
    { name: 'addon', label: 'Available as Membership Add-on', type: 'checkbox', default: true }
  ], {}, (v) => {
    mutateSandbox((d) => d.services.unshift({
      id: 'srv-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1',
      ...v, price: Number(v.price), duration: Number(v.duration), capacity: Number(v.capacity), status: 'active'
    }));
    showToast(`Service '${v.name}' published to Customer Website!`, 'success');
    refresh();
  }));

  document.getElementById('newBkBtn')?.addEventListener('click', () => openFormDialog('Book Service / Class Slot', [
    { name: 'serviceId', label: 'Service', type: 'select', options: services.filter((s) => s.status === 'active').map((s) => ({ value: s.id, label: `${s.name} (${money(s.price)})` })) },
    { name: 'customerName', label: 'Customer Name', required: true },
    { name: 'customerEmail', label: 'Email', type: 'email' },
    { name: 'date', label: 'Date', type: 'date', default: todayISO(), required: true },
    { name: 'slotTime', label: 'Slot Time', type: 'select', options: ['06:30', '08:00', '17:30', '19:00'] }
  ], {}, async (v) => {
    try {
      const res = await bookServiceSlot({ gymId: session.gym_id || 'gym-1', branchId: branchFilter || 'br-1', ...v });
      showToast(`Slot ${res.booking?.status || 'confirmed'}!`, 'success');
      refresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }));

  viewEl.querySelectorAll('[data-tog-srv]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => { const s = d.services.find((x) => x.id === b.dataset.togSrv); if (s) s.status = s.status === 'active' ? 'inactive' : 'active'; });
    refresh();
  });
  viewEl.querySelectorAll('[data-bk-done]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => { const bk = d.bookings.find((x) => x.id === b.dataset.bkDone); if (bk) bk.status = 'completed'; });
    refresh();
  });
  viewEl.querySelectorAll('[data-bk-cancel]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => { const bk = d.bookings.find((x) => x.id === b.dataset.bkCancel); if (bk) bk.status = 'cancelled'; });
    refresh();
  });
}

export function renderEquipment({ viewEl, db, session, branchFilter, refresh }) {
  const equipment = filterTenantRows(db.equipment, session, branchFilter);
  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Gym Equipment, Warranty, AMC &amp; Maintenance</h3><button class="btn-primary" id="addEqBtn">+ Register Equipment</button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Equipment</th><th>Serial #</th><th>Cost</th><th>Warranty / AMC</th><th>Next Service</th><th>Condition</th><th>Action</th></tr></thead>
        <tbody>${equipment.map((e) => `
          <tr>
            <td><strong>${esc(e.name)}</strong><br><small class="muted">${esc(e.category)}</small></td>
            <td>${esc(e.serial)}</td>
            <td>${money(e.cost)}</td>
            <td>War: ${esc(e.warranty_expiry)}<br><small class="muted">AMC: ${esc(e.amc_vendor)}</small></td>
            <td>${esc(e.next_service)}<br><small class="muted">Downtime: ${e.downtime_hrs}h</small></td>
            <td><span class="badge ${e.condition === 'excellent' || e.condition === 'good' ? 'success' : 'warning'}">${esc(e.condition)}</span></td>
            <td><button class="btn-ghost" data-srv-eq="${esc(e.id)}">Log Service</button></td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;
  document.getElementById('addEqBtn').onclick = () => openFormDialog('Register Gym Equipment', [
    { name: 'name', label: 'Equipment Name', required: true },
    { name: 'category', label: 'Category', type: 'select', options: ['Strength', 'Cardio', 'Functional', 'Recovery'] },
    { name: 'serial', label: 'Serial Number', required: true },
    { name: 'cost', label: 'Purchase Cost (₹)', type: 'number', default: 50000 },
    { name: 'amc_vendor', label: 'AMC Vendor', default: 'FitTech Service' },
    { name: 'next_service', label: 'Next Service Date', type: 'date', default: todayISO() }
  ], {}, (v) => {
    mutateSandbox((d) => d.equipment.unshift({ id: 'eq-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', ...v, warranty_expiry: '2028-01-01', condition: 'excellent', downtime_hrs: 0 }));
    showToast('Equipment registered.', 'success');
    refresh();
  });
  viewEl.querySelectorAll('[data-srv-eq]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => { const e = d.equipment.find((x) => x.id === b.dataset.srvEq); if (e) { e.condition = 'good'; e.next_service = '2027-03-01'; } });
    showToast('Maintenance completed & next service date updated.', 'success');
    refresh();
  });
}

export function renderLockers({ viewEl, db, session, branchFilter, refresh }) {
  const lockers = filterTenantRows(db.lockers, session, branchFilter);
  const members = filterTenantRows(db.members, session, branchFilter);
  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Locker Management &amp; Allocation</h3><button class="btn-primary" id="addLkBtn">+ Register Locker</button></div>
      <div class="kpi-grid">${lockers.map((l) => `
        <div class="kpi-card">
          <div style="display:flex;justify-content:space-between"><strong>Locker ${esc(l.number)}</strong><span class="badge ${l.status === 'available' ? 'success' : l.status === 'occupied' ? 'info' : 'warning'}">${esc(l.status)}</span></div>
          <p class="muted" style="margin:8px 0">${money(l.rate)}/mo · ${l.member_name ? esc(l.member_name) : 'Unassigned'}</p>
          ${l.status === 'available'
            ? `<button class="btn-primary" data-alloc-lk="${esc(l.id)}" style="width:100%;justify-content:center">Allocate Member</button>`
            : l.status === 'occupied'
              ? `<button class="btn-ghost" data-rel-lk="${esc(l.id)}" style="width:100%;justify-content:center">Release Locker</button>`
              : ''}
        </div>`).join('')}
      </div>
    </div>
  `;
  document.getElementById('addLkBtn').onclick = () => openFormDialog('Add Locker', [
    { name: 'number', label: 'Locker Number', required: true },
    { name: 'rate', label: 'Monthly Rental (₹)', type: 'number', default: 250 }
  ], {}, (v) => {
    mutateSandbox((d) => d.lockers.push({ id: 'lk-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', number: v.number, rate: Number(v.rate), status: 'available', member_name: '', expires_on: '' }));
    refresh();
  });
  viewEl.querySelectorAll('[data-alloc-lk]').forEach((b) => b.onclick = () => openFormDialog('Allocate Locker', [
    { name: 'member_name', label: 'Member', type: 'select', options: members.map((m) => m.full_name) },
    { name: 'expires_on', label: 'Expiry Date', type: 'date', default: '2027-01-05' }
  ], {}, (v) => {
    mutateSandbox((d) => {
      const l = d.lockers.find((x) => x.id === b.dataset.allocLk);
      if (!l) return;
      l.status = 'occupied'; l.member_name = v.member_name; l.expires_on = v.expires_on;
      d.income.unshift({ id: 'inc-' + Date.now(), gym_id: l.gym_id, branch_id: l.branch_id, category: 'locker_rental', description: `Locker ${l.number} — ${v.member_name}`, amount: l.rate, mode: 'upi', date: todayISO() });
    });
    showToast('Locker allocated & rental income logged.', 'success');
    refresh();
  }));
  viewEl.querySelectorAll('[data-rel-lk]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => { const l = d.lockers.find((x) => x.id === b.dataset.relLk); if (l) { l.status = 'available'; l.member_name = ''; l.expires_on = ''; } });
    refresh();
  });
}
