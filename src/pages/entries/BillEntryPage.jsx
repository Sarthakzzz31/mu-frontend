import { useEffect, useMemo, useState } from 'react';
import * as storage from '../../api/apiClient';
import { DataTable } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate } from '../../utils/format';
import { computeBillTotals } from '../../utils/billing';
import { logAudit } from '../../utils/audit';
import { refreshPurchaseOrderStatus } from '../../utils/purchaseOrders';

const emptyForm = {
  bill_number: '',
  vendor_id: '',
  date: new Date().toISOString().slice(0, 10),
  challan_ids: [],
  cgst_percent: 9,
  sgst_percent: 9,
  paid_flag: false,
  shared_with_accounts: false,
  lines: [],
};

export default function BillEntryPage() {
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [billChallans, setBillChallans] = useState([]);
  const [challans, setChallans] = useState([]);
  const [challanLines, setChallanLines] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [items, setItems] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    async function load() {
      const [billList, billChallanList, challanList, challanLineList, vendorList, itemList, poList] = await Promise.all([
        storage.list('bills'),
        storage.list('bill_challans'),
        storage.list('challans'),
        storage.list('challan_line_items'),
        storage.list('vendors'),
        storage.list('items'),
        storage.list('pos'),
      ]);
      setBills(billList);
      setBillChallans(billChallanList);
      setChallans(challanList);
      setChallanLines(challanLineList);
      setVendors(vendorList);
      setItems(itemList);
      setPurchaseOrders(poList);
    }
    load();
  }, []);

  const billsView = useMemo(() => {
    return bills.map((bill) => {
      const vendor = vendors.find((candidate) => candidate.id === bill.vendor_id);
      const relatedChallanIds = billChallans.filter((link) => link.bill_id === bill.id).map((link) => link.challan_id);
      return {
        ...bill,
        vendor_name: vendor?.name ?? '—',
        challan_numbers: challans.filter((ch) => relatedChallanIds.includes(ch.id)).map((ch) => ch.challan_number),
      };
    });
  }, [bills, vendors, billChallans, challans]);

  const availableChallans = useMemo(() => {
    return challans.filter((challan) => {
      if (!form.vendor_id) return true;
      return challan.vendor_id === Number(form.vendor_id);
    });
  }, [challans, form.vendor_id]);

  const isAdmin = user?.role === 'admin';

  const openModal = (bill) => {
    if (bill) {
      const linkIds = billChallans.filter((link) => link.bill_id === bill.id).map((link) => link.challan_id);
      setForm({
        bill_number: bill.bill_number,
        vendor_id: bill.vendor_id,
        date: bill.date,
        challan_ids: linkIds,
        cgst_percent: bill.cgst_percent,
        sgst_percent: bill.sgst_percent,
        paid_flag: Boolean(bill.paid_flag),
        shared_with_accounts: Boolean(bill.shared_with_accounts),
        lines: bill.lines ?? [],
      });
      setEditingId(bill.id);
    } else {
      setForm({
        ...emptyForm,
        bill_number: `BILL-${new Date().getFullYear()}-${String(bills.length + 1).padStart(3, '0')}`,
        vendor_id: vendors[0]?.id ?? '',
      });
      setEditingId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(emptyForm);
    setEditingId(null);
  };

  const recomputeLinesFromChallans = (selectedIds, vendorId) => {
    const linesMap = new Map();
    for (const challanId of selectedIds) {
      const challan = challans.find((candidate) => candidate.id === challanId);
      if (!challan) continue;
      if (vendorId && challan.vendor_id !== Number(vendorId)) {
        continue;
      }
      const lines = challanLines.filter((line) => line.challan_id === challanId);
      for (const line of lines) {
        const key = line.item_id;
        const existing = linesMap.get(key) ?? { item_id: line.item_id, item_name: items.find((item) => item.id === line.item_id)?.name ?? '', quantity: 0, unit_price: 0 };
        existing.quantity += Number(line.quantity_received || 0);
        linesMap.set(key, existing);
      }
    }
    return Array.from(linesMap.values());
  };

  const handleVendorChange = (event) => {
    const vendorId = Number(event.target.value);
    const selectedChallans = (form.challan_ids ?? []).filter((challanId) => {
      const challan = challans.find((candidate) => candidate.id === challanId);
      return challan?.vendor_id === vendorId;
    });
    setForm((prev) => ({
      ...prev,
      vendor_id: vendorId,
      challan_ids: selectedChallans,
      lines: recomputeLinesFromChallans(selectedChallans, vendorId),
    }));
  };

  const handleChallanToggle = (challanId) => {
    setForm((prev) => {
      const exists = prev.challan_ids.includes(challanId);
      const challengenext = exists ? prev.challan_ids.filter((id) => id !== challanId) : [...prev.challan_ids, challanId];
      return {
        ...prev,
        challan_ids: challengenext,
        lines: recomputeLinesFromChallans(challengenext, prev.vendor_id),
      };
    });
  };

  const handleLinePriceChange = (index, value) => {
    setForm((prev) => {
      const lines = prev.lines.map((line, idx) => (idx === index ? { ...line, unit_price: Number(value) } : line));
      return { ...prev, lines };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.vendor_id) {
      window.alert('Vendor is required.');
      return;
    }
    if (!form.challan_ids.length) {
      window.alert('Select at least one challan.');
      return;
    }
    const challansVendorMismatch = form.challan_ids.some((challanId) => {
      const challan = challans.find((candidate) => candidate.id === challanId);
      return challan && challan.vendor_id !== Number(form.vendor_id);
    });
    if (challansVendorMismatch) {
      window.alert('Selected challans must belong to the chosen vendor.');
      return;
    }
    const { subtotal, cgst_amount, sgst_amount, total } = computeBillTotals(form.lines, form.cgst_percent, form.sgst_percent);
    const payload = {
      bill_number: form.bill_number,
      vendor_id: Number(form.vendor_id),
      date: form.date,
      subtotal,
      cgst_percent: Number(form.cgst_percent),
      sgst_percent: Number(form.sgst_percent),
      cgst_amount,
      sgst_amount,
      total,
      paid_flag: Boolean(form.paid_flag),
      shared_with_accounts: Boolean(form.shared_with_accounts),
      lines: form.lines,
      created_by: user?.id ?? null,
    };

    if (editingId) {
      const existing = bills.find((bill) => bill.id === editingId);
      if (existing.shared_with_accounts && !isAdmin) {
        window.alert('This bill is locked by accounts.');
        return;
      }
      await storage.update('bills', editingId, payload);
      const existingLinks = billChallans.filter((link) => link.bill_id === editingId);
      const toKeep = [];
      for (const challanId of form.challan_ids) {
        const existingLink = existingLinks.find((link) => link.challan_id === challanId);
        if (!existingLink) {
          await storage.create('bill_challans', { bill_id: editingId, challan_id: challanId });
        } else {
          toKeep.push(existingLink.challan_id);
        }
      }
      for (const link of existingLinks) {
        if (!form.challan_ids.includes(link.challan_id)) {
          await storage.remove('bill_challans', link.id ?? `${link.bill_id}-${link.challan_id}`);
        }
      }
      await logAudit({
        user,
        action: 'update',
        module: 'bills',
        targetId: editingId,
        details: `Updated bill ${payload.bill_number}`,
      });
    } else {
      const created = await storage.create('bills', payload);
      for (const challanId of form.challan_ids) {
        await storage.create('bill_challans', { bill_id: created.id, challan_id: challanId });
      }
      await logAudit({
        user,
        action: 'create',
        module: 'bills',
        targetId: created.id,
        details: `Created bill ${payload.bill_number}`,
      });
    }

    const [billList, billChallanList] = await Promise.all([storage.list('bills'), storage.list('bill_challans')]);
    setBills(billList);
    setBillChallans(billChallanList);
    closeModal();
  };

  const handlePaidToggle = async (bill) => {
    const updated = await storage.update('bills', bill.id, { paid_flag: !bill.paid_flag });
    await logAudit({
      user,
      action: 'update',
      module: 'bills',
      targetId: bill.id,
      details: `Toggled paid flag for bill ${updated.bill_number}`,
    });
    const list = await storage.list('bills');
    setBills(list);
  };

  const handleShareWithAccounts = async (bill) => {
    if (!isAdmin) {
      window.alert('Only admins can share bills with accounts.');
      return;
    }
    const toggled = !bill.shared_with_accounts;
    await storage.update('bills', bill.id, { shared_with_accounts: toggled });
    const relatedChallanIds = billChallans.filter((link) => link.bill_id === bill.id).map((link) => link.challan_id);
    const relatedChallans = challans.filter((challan) => relatedChallanIds.includes(challan.id));
    for (const challan of relatedChallans) {
      await storage.update('challans', challan.id, { ...challan, locked: toggled });
      await refreshPurchaseOrderStatus(challan.purchase_order_id);
      const po = purchaseOrders.find((order) => order.id === challan.purchase_order_id);
      if (po) {
        await storage.update('pos', po.id, { ...po, status: toggled ? 'locked' : po.status === 'locked' ? 'completed' : po.status });
      }
    }
    await logAudit({
      user,
      action: 'update',
      module: 'bills',
      targetId: bill.id,
      details: `${toggled ? 'Shared' : 'Unshared'} bill ${bill.bill_number} with accounts`,
    });
    const billList = await storage.list('bills');
    setBills(billList);
  };

  const totals = computeBillTotals(form.lines, form.cgst_percent, form.sgst_percent);

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Bill Entry</h2>
          <p className="muted">Compile invoices for goods received.</p>
        </div>
        <button className="primary-btn" onClick={() => openModal()}>
          New Bill
        </button>
      </div>

      <DataTable
        columns={[
          { key: 'bill_number', header: 'Bill No.' },
          { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
          { key: 'vendor_name', header: 'Vendor' },
          {
            key: 'challan_numbers',
            header: 'Challans',
            render: (row) => <span>{row.challan_numbers.join(', ')}</span>,
          },
          { key: 'total', header: 'Total', render: (row) => formatCurrency(row.total) },
          {
            key: 'paid_flag',
            header: 'Paid',
            render: (row) => <span className={`chip ${row.paid_flag ? 'chip-success' : 'chip-warning'}`}>{row.paid_flag ? 'Yes' : 'No'}</span>,
          },
          {
            key: 'shared_with_accounts',
            header: 'Shared',
            render: (row) => <span className={`chip ${row.shared_with_accounts ? 'chip-info' : 'chip-warning'}`}>{row.shared_with_accounts ? 'Yes' : 'No'}</span>,
          },
        ]}
        data={billsView}
        renderActions={(row) => (
          <div className="actions-group">
            <button className="outline-btn" onClick={() => handlePaidToggle(row)}>
              {row.paid_flag ? 'Mark Pending' : 'Mark Paid'}
            </button>
            <button className="outline-btn" onClick={() => openModal(row)} disabled={!isAdmin}>
              Edit
            </button>
            <button className="outline-btn" onClick={() => handleShareWithAccounts(row)} disabled={!isAdmin}>
              {row.shared_with_accounts ? 'Unshare' : 'Share'}
            </button>
          </div>
        )}
      />

      <Modal
        title={editingId ? 'Edit Bill' : 'New Bill'}
        isOpen={isModalOpen}
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="outline-btn" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" form="bill-form">
              Save Bill
            </button>
          </>
        }
      >
        <form id="bill-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="form-grid two-column">
            <div>
              <label className="form-label" htmlFor="bill-number">
                Bill Number
              </label>
              <input
                id="bill-number"
                className="input-field"
                value={form.bill_number}
                onChange={(event) => setForm((prev) => ({ ...prev, bill_number: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="bill-date">
                Bill Date
              </label>
              <input
                id="bill-date"
                type="date"
                className="input-field"
                value={form.date}
                onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="bill-vendor">
                Vendor
              </label>
              <select
                id="bill-vendor"
                className="input-field"
                value={form.vendor_id}
                onChange={handleVendorChange}
                required
              >
                <option value="">Select vendor</option>
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="bill-paid">
                Paid
              </label>
              <select
                id="bill-paid"
                className="input-field"
                value={form.paid_flag ? 'yes' : 'no'}
                onChange={(event) => setForm((prev) => ({ ...prev, paid_flag: event.target.value === 'yes' }))}
              >
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>
            {isAdmin && (
              <div>
                <label className="form-label" htmlFor="bill-shared">
                  Shared with Accounts
                </label>
                <select
                  id="bill-shared"
                  className="input-field"
                  value={form.shared_with_accounts ? 'yes' : 'no'}
                  onChange={(event) => setForm((prev) => ({ ...prev, shared_with_accounts: event.target.value === 'yes' }))}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
            )}
          </div>

          <div className="card">
            <h3>Link Challans</h3>
            <div className="challan-list">
              {availableChallans.map((challan) => {
                const checked = form.challan_ids.includes(challan.id);
                return (
                  <label key={challan.id} className="challan-option">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleChallanToggle(challan.id)}
                    />
                    <span>
                      {challan.challan_number} — {formatDate(challan.date)}
                    </span>
                  </label>
                );
              })}
              {availableChallans.length === 0 && <p className="muted">No challans available for this vendor.</p>}
            </div>
          </div>

          <div className="card">
            <h3>Bill Lines</h3>
            <div className="line-items">
              {form.lines.map((line, index) => (
                <div className="line-item-row" key={line.item_id}>
                  <div>
                    <p className="form-label">Item</p>
                    <p>{line.item_name}</p>
                  </div>
                  <div>
                    <p className="form-label">Quantity</p>
                    <p>{line.quantity}</p>
                  </div>
                  <div>
                    <label className="form-label" htmlFor={`unit-price-${index}`}>
                      Unit Price
                    </label>
                    <input
                      id={`unit-price-${index}`}
                      type="number"
                      min="0"
                      className="input-field"
                      value={line.unit_price ?? 0}
                      onChange={(event) => handleLinePriceChange(index, event.target.value)}
                    />
                  </div>
                </div>
              ))}
              {form.lines.length === 0 && <p className="muted">Select challans to populate bill lines.</p>}
            </div>
          </div>

          <div className="form-grid two-column">
            <div>
              <label className="form-label" htmlFor="cgst">
                CGST %
              </label>
              <input
                id="cgst"
                type="number"
                min="0"
                max="100"
                className="input-field"
                value={form.cgst_percent}
                onChange={(event) => setForm((prev) => ({ ...prev, cgst_percent: Number(event.target.value) }))}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="sgst">
                SGST %
              </label>
              <input
                id="sgst"
                type="number"
                min="0"
                max="100"
                className="input-field"
                value={form.sgst_percent}
                onChange={(event) => setForm((prev) => ({ ...prev, sgst_percent: Number(event.target.value) }))}
              />
            </div>
          </div>

          <div className="card totals-card">
            <p>Subtotal: {formatCurrency(totals.subtotal)}</p>
            <p>CGST: {formatCurrency(totals.cgst_amount)}</p>
            <p>SGST: {formatCurrency(totals.sgst_amount)}</p>
            <strong>Total: {formatCurrency(totals.total)}</strong>
          </div>
        </form>
      </Modal>
    </div>
  );
}


