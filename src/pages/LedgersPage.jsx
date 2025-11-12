import { useEffect, useMemo, useState } from 'react';
import * as storage from '../api/apiClient';
import { DataTable } from '../components/DataTable';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';
import { exportToCsv } from '../utils/csv';
import { MOVEMENT_TYPES } from '../utils/constants';

const LEDGER_TABS = [
  { key: 'item', label: 'Item Ledger' },
  { key: 'vendor', label: 'Vendor Ledger' },
  { key: 'po', label: 'PO Ledger' },
  { key: 'challan', label: 'Challan Ledger' },
  { key: 'bill', label: 'Bill Ledger' },
  { key: 'issue', label: 'Issue Ledger' },
];

export default function LedgersPage() {
  const [activeLedger, setActiveLedger] = useState('item');
  const [items, setItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [poLineItems, setPoLineItems] = useState([]);
  const [challans, setChallans] = useState([]);
  const [challanLines, setChallanLines] = useState([]);
  const [bills, setBills] = useState([]);
  const [billChallans, setBillChallans] = useState([]);
  const [issues, setIssues] = useState([]);
  const [issueLines, setIssueLines] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);

  const [selectedItem, setSelectedItem] = useState('');
  const [selectedVendor, setSelectedVendor] = useState('');
  const [dateFilter, setDateFilter] = useState({ start: '', end: '' });

  useEffect(() => {
    async function load() {
      const [
        itemList,
        vendorList,
        departmentList,
        poList,
        poLineList,
        challanList,
        challanLineList,
        billList,
        billChallanList,
        issueList,
        issueLineList,
        stockList,
      ] = await Promise.all([
        storage.list('items'),
        storage.list('vendors'),
        storage.list('departments'),
        storage.list('pos'),
        storage.list('po_line_items'),
        storage.list('challans'),
        storage.list('challan_line_items'),
        storage.list('bills'),
        storage.list('bill_challans'),
        storage.list('issues'),
        storage.list('issue_line_items'),
        storage.list('stock_movements'),
      ]);
      setItems(itemList);
      setVendors(vendorList);
      setDepartments(departmentList);
      setPurchaseOrders(poList);
      setPoLineItems(poLineList);
      setChallans(challanList);
      setChallanLines(challanLineList);
      setBills(billList);
      setBillChallans(billChallanList);
      setIssues(issueList);
      setIssueLines(issueLineList);
      setStockMovements(stockList);
      if (itemList.length && !selectedItem) {
        setSelectedItem(itemList[0].id);
      }
      if (vendorList.length && !selectedVendor) {
        setSelectedVendor(vendorList[0].id);
      }
    }
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const itemLedgerRows = useMemo(() => {
    if (!selectedItem) return [];
    const movements = stockMovements
      .filter((movement) => Number(movement.item_id) === Number(selectedItem))
      .sort((a, b) => new Date(a.created_at ?? a.date ?? 0) - new Date(b.created_at ?? b.date ?? 0));
    let running = 0;
    return movements
      .filter((movement) => withinRange(movement.created_at ?? movement.date, dateFilter))
      .map((movement) => {
        const qty = Number(movement.quantity || 0);
        if (movement.movement_type === MOVEMENT_TYPES.IN) {
          running += qty;
        } else {
          running -= qty;
        }
        return {
          date: formatDate(movement.created_at ?? movement.date),
          reference_type: movement.reference_type,
          reference_id: movement.reference_id,
          qty_in: movement.movement_type === MOVEMENT_TYPES.IN ? qty : '',
          qty_out: movement.movement_type === MOVEMENT_TYPES.OUT ? qty : '',
          balance_after: running,
        };
      });
  }, [stockMovements, selectedItem, dateFilter]);

  const currentItemStock = useMemo(() => {
    if (!selectedItem) return 0;
    return itemLedgerRows.length ? itemLedgerRows[itemLedgerRows.length - 1].balance_after : 0;
  }, [itemLedgerRows, selectedItem]);

  const vendorBills = useMemo(() => {
    if (!selectedVendor) return [];
    return bills
      .filter((bill) => Number(bill.vendor_id) === Number(selectedVendor))
      .map((bill) => ({
        ...bill,
        challan_numbers: billChallans
          .filter((link) => link.bill_id === bill.id)
          .map((link) => challans.find((ch) => ch.id === link.challan_id)?.challan_number)
          .filter(Boolean),
      }));
  }, [bills, billChallans, challans, selectedVendor]);

  const vendorTotals = useMemo(() => {
    const totalBilled = vendorBills.reduce((acc, bill) => acc + Number(bill.total || 0), 0);
    const totalPaid = vendorBills.filter((bill) => bill.paid_flag).reduce((acc, bill) => acc + Number(bill.total || 0), 0);
    return {
      totalBilled,
      totalPaid,
      totalPending: totalBilled - totalPaid,
    };
  }, [vendorBills]);

  const poLedgerRows = useMemo(() => {
    return purchaseOrders.map((po) => {
      const vendor = vendors.find((vendor) => vendor.id === po.vendor_id);
      const lines = poLineItems.filter((line) => line.purchase_order_id === po.id);
      return {
        ...po,
        vendor_name: vendor?.name ?? '—',
        ordered_qty: lines.reduce((acc, line) => acc + Number(line.quantity_ordered || 0), 0),
        received_qty: lines.reduce((acc, line) => acc + Number(line.quantity_received || 0), 0),
      };
    });
  }, [purchaseOrders, vendors, poLineItems]);

  const challanLedgerRows = useMemo(() => {
    return challans.map((challan) => {
      const vendor = vendors.find((vendor) => vendor.id === challan.vendor_id);
      const po = purchaseOrders.find((order) => order.id === challan.purchase_order_id);
      const lines = challanLines.filter((line) => line.challan_id === challan.id);
      return {
        ...challan,
        vendor_name: vendor?.name ?? '—',
        po_number: po?.po_number ?? '—',
        items: lines.map((line) => {
          const item = items.find((candidate) => candidate.id === line.item_id);
          return `${item?.name ?? 'Unknown'} (${line.quantity_received})`;
        }),
      };
    });
  }, [challans, vendors, purchaseOrders, challanLines, items]);

  const billLedgerRows = useMemo(() => {
    return bills.map((bill) => {
      const vendor = vendors.find((vendor) => vendor.id === bill.vendor_id);
      const challanNumbers = billChallans
        .filter((link) => link.bill_id === bill.id)
        .map((link) => challans.find((challan) => challan.id === link.challan_id)?.challan_number)
        .filter(Boolean);
      return {
        ...bill,
        vendor_name: vendor?.name ?? '—',
        challan_numbers: challanNumbers.join(', '),
      };
    });
  }, [bills, vendors, billChallans, challans]);

  const issueLedgerRows = useMemo(() => {
    return issues.map((issue) => {
      const department = departments.find((dept) => dept.id === issue.department_id);
      const lines = issueLines.filter((line) => line.issue_id === issue.id);
      return {
        ...issue,
        department_name: department?.name ?? '—',
        items: lines
          .map((line) => {
            const item = items.find((candidate) => candidate.id === line.item_id);
            return `${item?.name ?? 'Unknown'} (${line.quantity})`;
          })
          .join(', '),
      };
    });
  }, [issues, departments, issueLines, items]);

  function exportActiveLedger() {
    switch (activeLedger) {
      case 'item':
        exportToCsv('item-ledger.csv', itemLedgerRows);
        break;
      case 'vendor':
        exportToCsv('vendor-ledger.csv', vendorBills.map((bill) => ({
          bill_number: bill.bill_number,
          date: formatDate(bill.date),
          total: bill.total,
          paid_flag: bill.paid_flag ? 'Yes' : 'No',
          challans: bill.challan_numbers.join(', '),
        })));
        break;
      case 'po':
        exportToCsv('po-ledger.csv', poLedgerRows.map((po) => ({
          po_number: po.po_number,
          vendor: po.vendor_name,
          date: formatDate(po.date),
          status: po.status,
          ordered_qty: po.ordered_qty,
          received_qty: po.received_qty,
        })));
        break;
      case 'challan':
        exportToCsv('challan-ledger.csv', challanLedgerRows.map((challan) => ({
          challan_number: challan.challan_number,
          date: formatDate(challan.date),
          vendor: challan.vendor_name,
          po_number: challan.po_number,
          items: challan.items.join('; '),
        })));
        break;
      case 'bill':
        exportToCsv('bill-ledger.csv', billLedgerRows.map((bill) => ({
          bill_number: bill.bill_number,
          date: formatDate(bill.date),
          vendor: bill.vendor_name,
          total: bill.total,
          paid: bill.paid_flag ? 'Yes' : 'No',
        })));
        break;
      case 'issue':
        exportToCsv('issue-ledger.csv', issueLedgerRows.map((issue) => ({
          issue_number: issue.issue_number,
          date: formatDate(issue.date),
          department: issue.department_name,
          issued_to: issue.issued_to,
          items: issue.items,
        })));
        break;
      default:
        break;
    }
  }

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Ledgers & Reports</h2>
          <p className="muted">Trace movement history and financial summaries.</p>
        </div>
        <button className="outline-btn" onClick={exportActiveLedger}>
          Export CSV
        </button>
      </div>

      <div className="card tab-strip">
        {LEDGER_TABS.map((tab) => (
          <button
            key={tab.key}
            className={tab.key === activeLedger ? 'tab active' : 'tab'}
            onClick={() => setActiveLedger(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeLedger === 'item' && (
        <div className="card">
          <div className="filters-row">
            <select className="input-field" value={selectedItem} onChange={(event) => setSelectedItem(Number(event.target.value))}>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              className="input-field"
              value={dateFilter.start}
              onChange={(event) => setDateFilter((prev) => ({ ...prev, start: event.target.value }))}
              placeholder="Start date"
            />
            <input
              type="date"
              className="input-field"
              value={dateFilter.end}
              onChange={(event) => setDateFilter((prev) => ({ ...prev, end: event.target.value }))}
              placeholder="End date"
            />
          </div>
          <p>
            Current stock:{' '}
            <strong>
              {formatNumber(currentItemStock)} {items.find((item) => item.id === Number(selectedItem))?.unit ?? ''}
            </strong>
          </p>
          <DataTable
            columns={[
              { key: 'date', header: 'Date' },
              { key: 'reference_type', header: 'Ref Type' },
              { key: 'reference_id', header: 'Ref ID' },
              { key: 'qty_in', header: 'Qty In' },
              { key: 'qty_out', header: 'Qty Out' },
              { key: 'balance_after', header: 'Balance' },
            ]}
            data={itemLedgerRows}
          />
        </div>
      )}

      {activeLedger === 'vendor' && (
        <div className="card">
          <div className="filters-row">
            <select className="input-field" value={selectedVendor} onChange={(event) => setSelectedVendor(Number(event.target.value))}>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </option>
              ))}
            </select>
          </div>
          <div className="totals-card">
            <p>Total billed: {formatCurrency(vendorTotals.totalBilled)}</p>
            <p>Total paid: {formatCurrency(vendorTotals.totalPaid)}</p>
            <strong>Pending: {formatCurrency(vendorTotals.totalPending)}</strong>
          </div>
          <DataTable
            columns={[
              { key: 'bill_number', header: 'Bill No.' },
              { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
              { key: 'challan_numbers', header: 'Challans', render: (row) => row.challan_numbers.join(', ') },
              { key: 'total', header: 'Total', render: (row) => formatCurrency(row.total) },
              {
                key: 'paid_flag',
                header: 'Paid',
                render: (row) => <span className={`chip ${row.paid_flag ? 'chip-success' : 'chip-warning'}`}>{row.paid_flag ? 'Yes' : 'No'}</span>,
              },
            ]}
            data={vendorBills}
          />
        </div>
      )}

      {activeLedger === 'po' && (
        <DataTable
          columns={[
            { key: 'po_number', header: 'PO Number' },
            { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
            { key: 'vendor_name', header: 'Vendor' },
            { key: 'status', header: 'Status' },
            { key: 'ordered_qty', header: 'Qty Ordered' },
            { key: 'received_qty', header: 'Qty Received' },
          ]}
          data={poLedgerRows}
        />
      )}

      {activeLedger === 'challan' && (
        <DataTable
          columns={[
            { key: 'challan_number', header: 'Challan No.' },
            { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
            { key: 'vendor_name', header: 'Vendor' },
            { key: 'po_number', header: 'PO Number' },
            { key: 'items', header: 'Items', render: (row) => row.items.join(', ') },
          ]}
          data={challanLedgerRows}
        />
      )}

      {activeLedger === 'bill' && (
        <DataTable
          columns={[
            { key: 'bill_number', header: 'Bill No.' },
            { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
            { key: 'vendor_name', header: 'Vendor' },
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
          data={billLedgerRows}
        />
      )}

      {activeLedger === 'issue' && (
        <DataTable
          columns={[
            { key: 'issue_number', header: 'Issue No.' },
            { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
            { key: 'department_name', header: 'Department' },
            { key: 'issued_to', header: 'Issued To' },
            { key: 'items', header: 'Items' },
          ]}
          data={issueLedgerRows}
        />
      )}
    </div>
  );
}

function withinRange(dateString, range) {
  if (!dateString) return true;
  const date = new Date(dateString);
  if (range.start && date < new Date(range.start)) {
    return false;
  }
  if (range.end && date > new Date(range.end)) {
    return false;
  }
  return true;
}


