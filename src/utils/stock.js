import { MOVEMENT_TYPES } from './constants';

export function calculateItemBalance(movements = [], itemId) {
  return movements
    .filter((movement) => Number(movement.item_id) === Number(itemId))
    .reduce((acc, movement) => {
      const quantity = Number(movement.quantity || 0);
      return movement.movement_type === MOVEMENT_TYPES.IN ? acc + quantity : acc - quantity;
    }, 0);
}

export function calculateAllBalances(movements = []) {
  return movements.reduce((acc, movement) => {
    const key = movement.item_id;
    const quantity = Number(movement.quantity || 0);
    if (!acc[key]) acc[key] = 0;
    acc[key] += movement.movement_type === MOVEMENT_TYPES.IN ? quantity : -quantity;
    return acc;
  }, {});
}

export function totalStockQuantity(movements = []) {
  return Object.values(calculateAllBalances(movements)).reduce((acc, value) => acc + value, 0);
}


