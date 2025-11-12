import * as storage from '../api/apiClient';

export function determinePurchaseOrderStatus(lineItems = []) {
  if (!lineItems.length) return 'pending';
  const allReceivedZero = lineItems.every((line) => Number(line.quantity_received || 0) === 0);
  if (allReceivedZero) return 'pending';
  const anyPending = lineItems.some((line) => Number(line.quantity_received || 0) < Number(line.quantity_ordered || 0));
  const allFulfilled = lineItems.every(
    (line) => Number(line.quantity_received || 0) >= Number(line.quantity_ordered || 0)
  );
  if (allFulfilled) return 'completed';
  if (anyPending) return 'partial';
  return 'pending';
}

export async function refreshPurchaseOrderStatus(purchaseOrderId) {
  const lineItems = await storage.list('po_line_items', { purchase_order_id: Number(purchaseOrderId) });
  const status = determinePurchaseOrderStatus(lineItems);
  await storage.update('pos', purchaseOrderId, { status });
  return status;
}


