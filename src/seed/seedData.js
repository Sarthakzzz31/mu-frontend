const seededAt = new Date().toISOString();

const id = (value) => value;

const initialPoLineItems = [
  { id: 1, purchase_order_id: 1, item_id: 1, quantity_ordered: 100, quantity_received: 0, unit_price: null },
  { id: 2, purchase_order_id: 1, item_id: 2, quantity_ordered: 20, quantity_received: 0, unit_price: null }
];

export const seedData = {
  meta: {
    seededAt,
    version: '1.0.0',
  },
  users: [
    { id: id(1), name: 'Admin', email: 'admin@edims.test', password: 'admin@123', role: 'admin', created_at: seededAt, updated_at: seededAt },
    { id: id(2), name: 'Staff', email: 'staff@edims.test', password: 'staff@123', role: 'user', created_at: seededAt, updated_at: seededAt },
  ],
  items: [
    { id: id(1), code: 'A4-75', name: 'A4 Paper 75gsm', unit: 'ream', description: 'A4 size paper', reorder_level: 10 },
    { id: id(2), code: 'HB-2', name: 'HB Pencil', unit: 'box', description: 'Pencils box', reorder_level: 5 },
  ],
  vendors: [
    { id: id(1), code: 'V001', name: 'Paper Supplies Co.', contact: '0123456789', address: 'Mumbai' },
  ],
  departments: [
    { id: id(1), code: 'EXAM', name: 'Examination Section', contact_person: 'Raj' },
  ],
  pos: [
    { id: id(1), po_number: 'PO-2025-001', vendor_id: 1, date: '2025-11-01', status: 'pending', created_by: 2 },
  ],
  po_line_items: initialPoLineItems,
  challans: [],
  challan_line_items: [],
  bills: [],
  bill_challans: [],
  issues: [],
  issue_line_items: [],
  stock_movements: [],
  audit_logs: [],
};

export const STORAGE_KEY = 'edims_data_v1';


