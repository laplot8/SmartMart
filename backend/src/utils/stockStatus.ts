import { Product, IProduct } from '../models/Product';
import { notifyAdminOutOfStock } from '../services/notificationService';

// Called after any stock mutation (order placement, cancellation/refund
// restock, seller manual edit) to keep `status`/`outOfStockSince` in sync
// with the actual stock count. Only ever toggles between 'active' and
// 'out_of_stock' — never touches a seller-chosen 'inactive' status, since
// that's an intentional deactivation unrelated to stock level.
export const reconcileStockStatus = async (product: IProduct): Promise<void> => {
  const isOutOfStock = product.stock <= 0;

  if (isOutOfStock && product.status === 'active') {
    await Product.findByIdAndUpdate(product._id, {
      $set: { status: 'out_of_stock', outOfStockSince: new Date() },
    }).exec();
    notifyAdminOutOfStock(product).catch((err) =>
      console.error('Failed to notify admin of out-of-stock product:', err),
    );
    return;
  }

  if (!isOutOfStock && product.status === 'out_of_stock') {
    await Product.findByIdAndUpdate(product._id, {
      $set: { status: 'active' },
      $unset: { outOfStockSince: '' },
    }).exec();
  }
};
