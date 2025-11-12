import * as storage from '../api/apiClient';
import { MOVEMENT_TYPES } from './constants';

export async function createStockMovement({ item_id, movement_type, reference_type, reference_id, quantity }) {
  const movements = await storage.list('stock_movements', { item_id: Number(item_id) });
  const currentBalance = movements.reduce((acc, movement) => {
    const qty = Number(movement.quantity || 0);
    return movement.movement_type === MOVEMENT_TYPES.IN ? acc + qty : acc - qty;
  }, 0);
  const nextBalance =
    movement_type === MOVEMENT_TYPES.IN ? currentBalance + Number(quantity || 0) : currentBalance - Number(quantity || 0);
  return storage.create('stock_movements', {
    item_id: Number(item_id),
    movement_type,
    reference_type,
    reference_id,
    quantity: Number(quantity),
    balance_after: nextBalance,
    created_at: new Date().toISOString(),
  });
}

export async function getAvailableStock(itemId) {
  const movements = await storage.list('stock_movements', { item_id: Number(itemId) });
  return movements.reduce((acc, movement) => {
    const qty = Number(movement.quantity || 0);
    return movement.movement_type === MOVEMENT_TYPES.IN ? acc + qty : acc - qty;
  }, 0);
}


