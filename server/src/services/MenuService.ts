import crypto from 'crypto';
import { db } from '../database/db';
import { io } from '../index';

export class MenuService {
  // 1. Get all menu products
  static getAllProducts() {
    const rows = db.prepare('SELECT * FROM menu_items ORDER BY created_at ASC').all() as any[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      description: r.description,
      basePrice: r.base_price,
      imageUrl: r.image_url,
      calories: r.calories,
      isAvailable: Boolean(r.is_available),
      prepTimeMinutes: r.prep_time_minutes,
      rating: r.rating,
      sizes: JSON.parse(r.sizes_json || '[]'),
      addons: JSON.parse(r.addons_json || '[]')
    }));
  }

  // 2. Add product (Menu CRUD)
  static addProduct(productData: any) {
    const id = `p_${crypto.randomUUID()}`;
    db.prepare(`
      INSERT INTO menu_items (
        id, name, category, description, base_price, image_url,
        calories, is_available, sizes_json, addons_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `).run(
      id,
      productData.name,
      productData.category,
      productData.description || '',
      productData.basePrice,
      productData.imageUrl,
      productData.calories || 650,
      JSON.stringify(productData.sizes || []),
      JSON.stringify(productData.addons || [])
    );

    const all = this.getAllProducts();
    if (io) io.emit('SYNC_PRODUCTS', all);
    return all;
  }

  // 3. Edit product
  static editProduct(id: string, updates: any) {
    db.prepare(`
      UPDATE menu_items
      SET name = ?, category = ?, description = ?, base_price = ?, image_url = ?, is_available = ?
      WHERE id = ?
    `).run(
      updates.name,
      updates.category,
      updates.description || '',
      updates.basePrice,
      updates.imageUrl,
      updates.isAvailable ? 1 : 0,
      id
    );

    const all = this.getAllProducts();
    if (io) io.emit('SYNC_PRODUCTS', all);
    return all;
  }

  // 4. Delete product
  static deleteProduct(id: string) {
    db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
    const all = this.getAllProducts();
    if (io) io.emit('SYNC_PRODUCTS', all);
    return all;
  }

  // 5. Toggle Availability (Ghost Kitchen 86-ing)
  static toggleAvailability(id: string) {
    db.prepare(`
      UPDATE menu_items SET is_available = CASE WHEN is_available = 1 THEN 0 ELSE 1 END WHERE id = ?
    `).run(id);

    const all = this.getAllProducts();
    if (io) io.emit('SYNC_PRODUCTS', all);
    return all;
  }
}
