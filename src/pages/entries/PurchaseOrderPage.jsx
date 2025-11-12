import { useEffect, useMemo, useState } from 'react';
import * as storage from '../../api/apiClient';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../context/AuthContext';
import { determinePurchaseOrderStatus, refreshPurchaseOrderStatus } from '../../utils/purchaseOrders';
import { logAudit } from '../../utils/audit';
import { formatDate } from '../../utils/format';
import { generatePONumber } from '../../utils/codeGenerator';

const emptyLine = { item_id: '', quantity_ordered: 0 };

export default function PurchaseOrderPage() {
  const { user } = useAuth();
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [poLineItems, setPoLineItems] = useState([]);
  const [items, setItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ po_number: '', vendor_id: '', date: '', status: 'pending', lines: [emptyLine] });
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    async function load() {
      const [poList, lineList, itemList, vendorList] = await Promise.all([
        storage.list('pos'),
        storage.list('po_line_items'),
        storage.list('items'),
        storage.list('vendors'),
      ]);
      setPurchaseOrders(poList);
      setPoLineItems(lineList);
      setItems(itemList);
      setVendors(vendorList);
    }
    load();
  }, []);

  const joined = useMemo(() => {
    return purchaseOrders.map((po) => {
      const vendor = vendors.find((vendor) => vendor.id === po.vendor_id);
      const lines = poLineItems.filter((line) => line.purchase_order_id === po.id).map((line) => ({
        ...line,
        item: items.find((item) => item.id === line.item_id),
      }));
      const computedStatus = determinePurchaseOrderStatus(lines);
      if (po.status !== computedStatus) {
        refreshPurchaseOrderStatus(po.id);
      }
      return {
        ...po,
        vendor_name: vendor?.name ?? '—',
        lines,
      };
    });
  }, [purchaseOrders, vendors, poLineItems, items]);

  const handleOpen = async (po) => {
    if (po) {
      setForm({
        po_number: po.po_number,
        vendor_id: po.vendor_id,
        date: po.date,
        status: po.status ?? determinePurchaseOrderStatus(po.lines),
        lines: po.lines.map((line) => ({
          id: line.id,
          item_id: line.item_id,
          quantity_ordered: line.quantity_ordered,
          quantity_received: line.quantity_received,
        })),
      });
      setEditingId(po.id);
    } else {
      const poNumber = await generatePONumber(purchaseOrders);
      setForm({ 
        po_number: poNumber, 
        vendor_id: vendors[0]?.id ?? '', 
        date: new Date().toISOString().slice(0, 10), 
        status: 'pending', 
        lines: [{ ...emptyLine }] 
      });
      setEditingId(null);
    }
    setIsModalOpen(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setForm({ po_number: '', vendor_id: '', date: '', status: 'pending', lines: [emptyLine] });
    setEditingId(null);
  };

  const handleLineChange = (index, key, value) => {
    setForm((prev) => {
      const lines = prev.lines.map((line, idx) => (idx === index ? { ...line, [key]: value } : line));
      return { ...prev, lines };
    });
  };

  const addLine = () => {
    setForm((prev) => ({ ...prev, lines: [...prev.lines, { ...emptyLine }] }));
  };

  const removeLine = (index) => {
    setForm((prev) => ({ ...prev, lines: prev.lines.filter((_, idx) => idx !== index) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const filteredLines = form.lines
      .filter((line) => line.item_id)
      .map((line) => ({
        ...line,
        item_id: Number(line.item_id),
        quantity_ordered: Number(line.quantity_ordered),
        quantity_received: Number(line.quantity_received || 0),
      }));
    if (!filteredLines.length) {
      window.alert('Add at least one line item.');
      return;
    }
    const payload = {
      po_number: form.po_number,
      vendor_id: Number(form.vendor_id),
      date: form.date,
      status: form.status ?? 'pending',
      created_by: user?.id ?? null,
    };
    if (editingId) {
      await storage.update('pos', editingId, payload);
      const existingLines = poLineItems.filter((line) => line.purchase_order_id === editingId);
      const toKeep = [];
      for (const line of filteredLines) {
        if (line.id) {
          const existing = existingLines.find((candidate) => candidate.id === line.id);
          if (existing) {
            if (Number(existing.quantity_received) > Number(line.quantity_ordered)) {
              window.alert('Ordered quantity cannot be less than already received.');
              return;
            }
            await storage.update('po_line_items', line.id, {
              purchase_order_id: editingId,
              item_id: line.item_id,
              quantity_ordered: line.quantity_ordered,
              quantity_received: existing.quantity_received,
            });
            toKeep.push(line.id);
          }
        } else {
          const created = await storage.create('po_line_items', {
            purchase_order_id: editingId,
            item_id: line.item_id,
            quantity_ordered: line.quantity_ordered,
            quantity_received: 0,
          });
          toKeep.push(created.id);
        }
      }
      for (const existing of existingLines) {
        if (!toKeep.includes(existing.id)) {
          await storage.remove('po_line_items', existing.id);
        }
      }
      await refreshPurchaseOrderStatus(editingId);
      await logAudit({ user, action: 'update', module: 'purchase_orders', targetId: editingId, details: `Updated PO ${payload.po_number}` });
    } else {
      const created = await storage.create('pos', payload);
      for (const line of filteredLines) {
        await storage.create('po_line_items', {
          purchase_order_id: created.id,
          item_id: line.item_id,
          quantity_ordered: line.quantity_ordered,
          quantity_received: 0,
        });
      }
      await refreshPurchaseOrderStatus(created.id);
      await logAudit({ user, action: 'create', module: 'purchase_orders', targetId: created.id, details: `Created PO ${payload.po_number}` });
    }
    const [poList, lineList] = await Promise.all([storage.list('pos'), storage.list('po_line_items')]);
    setPurchaseOrders(poList);
    setPoLineItems(lineList);
    handleClose();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Purchase Orders</h2>
          <p className="muted">Draft and track stationery procurement requests.</p>
        </div>
        <button className="primary-btn" onClick={() => handleOpen()}>
          New Purchase Order
        </button>
      </div>

      <DataTable
        columns={[
          { key: 'po_number', header: 'PO Number' },
          { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
          { key: 'vendor_name', header: 'Vendor' },
          {
            key: 'status',
            header: 'Status',
            render: (row) => <span className={`chip ${row.status === 'completed' ? 'chip-success' : 'chip-info'}`}>{row.status}</span>,
          },
          {
            key: 'lines',
            header: 'Lines',
            render: (row) => (
              <ul className="inline-list">
                {row.lines.map((line) => (
                  <li key={line.id}>
                    {line.item?.name ?? 'Unknown'} ({line.quantity_received}/{line.quantity_ordered})
                  </li>
                ))}
              </ul>
            ),
          },
        ]}
        data={joined}
        renderActions={(row) => (
          <div className="actions-group">
            <button className="outline-btn" onClick={() => handleOpen(row)} disabled={row.status === 'locked'}>
              Edit
            </button>
          </div>
        )}
      />

      <Modal
        title={editingId ? 'Edit Purchase Order' : 'New Purchase Order'}
        isOpen={isModalOpen}
        onClose={handleClose}
        footer={
          <>
            <button type="button" className="outline-btn" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" form="po-form">
              {editingId ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <form id="po-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="form-grid two-column">
            <div>
              <label className="form-label" htmlFor="po-number">
                PO Number
              </label>
              <input
                id="po-number"
                className="input-field"
                value={form.po_number}
                onChange={(e) => setForm((prev) => ({ ...prev, po_number: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="po-date">
                PO Date
              </label>
              <input
                id="po-date"
                type="date"
                className="input-field"
                value={form.date}
                onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="po-vendor">
                Vendor
              </label>
              <select
                id="po-vendor"
                className="input-field"
                value={form.vendor_id}
                onChange={(e) => setForm((prev) => ({ ...prev, vendor_id: Number(e.target.value) }))}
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
              <label className="form-label" htmlFor="po-status">
                Status
              </label>
              <select
                id="po-status"
                className="input-field"
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="completed">Completed</option>
                <option value="locked">Locked</option>
              </select>
            </div>
          </div>

          <div>
            <h3>Line Items</h3>
            <div className="line-items">
              {form.lines.map((line, index) => (
                <div className="line-item-row" key={index}>
                  <select
                    className="input-field"
                    value={line.item_id}
                    onChange={(e) => handleLineChange(index, 'item_id', Number(e.target.value))}
                  >
                    <option value="">Select item</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    className="input-field"
                    value={line.quantity_ordered}
                    onChange={(e) => handleLineChange(index, 'quantity_ordered', Number(e.target.value))}
                  />
                  <button className="outline-btn" type="button" onClick={() => removeLine(index)} disabled={form.lines.length === 1}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <button className="outline-btn" type="button" onClick={addLine}>
              Add Line
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}


