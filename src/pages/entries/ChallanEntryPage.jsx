import { useEffect, useMemo, useState } from 'react';
import * as storage from '../../api/apiClient';
import { DataTable } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { logAudit } from '../../utils/audit';
import { formatDate } from '../../utils/format';
import { refreshPurchaseOrderStatus } from '../../utils/purchaseOrders';
import { createStockMovement } from '../../utils/stockMovements';
import { MOVEMENT_TYPES, REFERENCE_TYPES } from '../../utils/constants';

const emptyForm = {
  challan_number: '',
  purchase_order_id: '',
  date: new Date().toISOString().slice(0, 10),
  line_items: [],
};

export default function ChallanEntryPage() {
  const { user } = useAuth();
  const [challans, setChallans] = useState([]);
  const [challanLines, setChallanLines] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [poLineItems, setPoLineItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [items, setItems] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    async function load() {
      const [challanList, challanLineList, poList, poLineList, vendorList, itemList] = await Promise.all([
        storage.list('challans'),
        storage.list('challan_line_items'),
        storage.list('pos'),
        storage.list('po_line_items'),
        storage.list('vendors'),
        storage.list('items'),
      ]);
      setChallans(challanList);
      setChallanLines(challanLineList);
      setPurchaseOrders(poList);
      setPoLineItems(poLineList);
      setVendors(vendorList);
      setItems(itemList);
    }
    load();
  }, []);

  const challanView = useMemo(() => {
    return challans.map((challan) => {
      const po = purchaseOrders.find((order) => order.id === challan.purchase_order_id);
      const vendor = vendors.find((supplier) => supplier.id === challan.vendor_id);
      const lines = challanLines
        .filter((line) => line.challan_id === challan.id)
        .map((line) => ({
          ...line,
          item: items.find((item) => item.id === line.item_id),
        }));
      return {
        ...challan,
        po_number: po?.po_number ?? '—',
        vendor_name: vendor?.name ?? '—',
        lines,
      };
    });
  }, [challans, purchaseOrders, vendors, challanLines, items]);

  const outstandingLines = useMemo(() => {
    const map = new Map();
    for (const line of poLineItems) {
      const remaining = Number(line.quantity_ordered) - Number(line.quantity_received || 0);
      if (remaining > 0) {
        const item = items.find((candidate) => candidate.id === line.item_id);
        map.set(line.purchase_order_id, [
          ...(map.get(line.purchase_order_id) ?? []),
          {
            ...line,
            remaining,
            item_name: item?.name ?? '',
          },
        ]);
      }
    }
    return map;
  }, [poLineItems, items]);

  const openModal = (purchaseOrderId) => {
    const selectedPoId = purchaseOrderId ?? purchaseOrders[0]?.id ?? '';
    const lines = outstandingLines.get(selectedPoId) ?? [];
    setForm({
      challan_number: `CH-${new Date().getFullYear()}-${String(challans.length + 1).padStart(3, '0')}`,
      purchase_order_id: selectedPoId,
      date: new Date().toISOString().slice(0, 10),
      line_items: lines.map((line) => ({
        po_line_item_id: line.id,
        item_id: line.item_id,
        item_name: line.item_name,
        remaining: line.remaining,
        quantity_received: 0,
      })),
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(emptyForm);
  };

  const handlePoChange = (event) => {
    const purchaseOrderId = Number(event.target.value);
    const lines = outstandingLines.get(purchaseOrderId) ?? [];
    setForm((prev) => ({
      ...prev,
      purchase_order_id: purchaseOrderId,
      line_items: lines.map((line) => ({
        po_line_item_id: line.id,
        item_id: line.item_id,
        item_name: line.item_name,
        remaining: line.remaining,
        quantity_received: 0,
      })),
    }));
  };

  const handleQuantityChange = (index, value) => {
    setForm((prev) => {
      const line_items = prev.line_items.map((line, idx) =>
        idx === index ? { ...line, quantity_received: Number(value) } : line
      );
      return { ...prev, line_items };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.purchase_order_id) {
      window.alert('Select a purchase order.');
      return;
    }
    const receivedLines = form.line_items.filter((line) => Number(line.quantity_received) > 0);
    if (!receivedLines.length) {
      window.alert('Enter received quantity for at least one item.');
      return;
    }
    for (const line of receivedLines) {
      if (line.quantity_received > line.remaining) {
        window.alert('Received quantity cannot exceed pending quantity.');
        return;
      }
    }
    const targetPo = purchaseOrders.find((po) => po.id === form.purchase_order_id);
    const challanPayload = {
      challan_number: form.challan_number,
      purchase_order_id: form.purchase_order_id,
      vendor_id: targetPo?.vendor_id,
      date: form.date,
      created_by: user?.id ?? null,
    };
    const challan = await storage.create('challans', challanPayload);
    for (const line of receivedLines) {
      await storage.create('challan_line_items', {
        challan_id: challan.id,
        po_line_item_id: line.po_line_item_id,
        item_id: line.item_id,
        quantity_received: line.quantity_received,
      });
      const poLine = poLineItems.find((candidate) => candidate.id === line.po_line_item_id);
      await storage.update('po_line_items', line.po_line_item_id, {
        ...poLine,
        quantity_received: Number(poLine.quantity_received || 0) + Number(line.quantity_received),
      });
      await createStockMovement({
        item_id: line.item_id,
        movement_type: MOVEMENT_TYPES.IN,
        reference_type: REFERENCE_TYPES.CHALLAN,
        reference_id: challan.id,
        quantity: line.quantity_received,
      });
    }
    await refreshPurchaseOrderStatus(form.purchase_order_id);
    await logAudit({
      user,
      action: 'create',
      module: 'challans',
      targetId: challan.id,
      details: `Captured challan ${form.challan_number} for PO ${targetPo?.po_number}`,
    });
    const [challanList, challanLineList, poLineList] = await Promise.all([
      storage.list('challans'),
      storage.list('challan_line_items'),
      storage.list('po_line_items'),
    ]);
    setChallans(challanList);
    setChallanLines(challanLineList);
    setPoLineItems(poLineList);
    closeModal();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Challan Entry</h2>
          <p className="muted">Record goods receipt against purchase orders.</p>
        </div>
        <button className="primary-btn" onClick={() => openModal()}>
          New Challan
        </button>
      </div>
      <DataTable
        columns={[
          { key: 'challan_number', header: 'Challan No.' },
          { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
          { key: 'po_number', header: 'PO' },
          { key: 'vendor_name', header: 'Vendor' },
          {
            key: 'lines',
            header: 'Items',
            render: (row) => (
              <ul className="inline-list">
                {row.lines.map((line) => (
                  <li key={line.id}>
                    {line.item?.name ?? 'Unknown'} ({line.quantity_received})
                  </li>
                ))}
              </ul>
            ),
          },
        ]}
        data={challanView}
      />

      <Modal
        title="New Challan"
        isOpen={isModalOpen}
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="outline-btn" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" form="challan-form">
              Save Challan
            </button>
          </>
        }
      >
        <form id="challan-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="form-grid two-column">
            <div>
              <label className="form-label" htmlFor="challan-number">
                Challan Number
              </label>
              <input
                id="challan-number"
                className="input-field"
                value={form.challan_number}
                onChange={(event) => setForm((prev) => ({ ...prev, challan_number: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="challan-date">
                Date
              </label>
              <input
                id="challan-date"
                type="date"
                className="input-field"
                value={form.date}
                onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
                required
              />
            </div>
            <div className="full-width">
              <label className="form-label" htmlFor="challan-po">
                Purchase Order
              </label>
              <select
                id="challan-po"
                className="input-field"
                value={form.purchase_order_id}
                onChange={handlePoChange}
              >
                <option value="">Select purchase order</option>
                {purchaseOrders.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.po_number}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <h3>Pending Lines</h3>
            {form.line_items.length === 0 && <p className="muted">All items received for this PO.</p>}
            <div className="line-items">
              {form.line_items.map((line, index) => (
                <div className="line-item-row" key={line.po_line_item_id}>
                  <div>
                    <p className="form-label">Item</p>
                    <p>{line.item_name}</p>
                  </div>
                  <div>
                    <p className="form-label">Pending Qty</p>
                    <p>{line.remaining}</p>
                  </div>
                  <div>
                    <label className="form-label" htmlFor={`line-qty-${index}`}>
                      Receive
                    </label>
                    <input
                      id={`line-qty-${index}`}
                      type="number"
                      min="0"
                      max={line.remaining}
                      className="input-field"
                      value={line.quantity_received}
                      onChange={(event) => handleQuantityChange(index, event.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}


