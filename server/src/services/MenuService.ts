import crypto from 'crypto';
import { insert, many, patch, run } from '../database/db';
import { emit } from '../realtime';
import { cached, forget } from '../shared';

export class MenuService {
  // 1. Get all menu products
  static async getAllProducts() {
    const rows = await many('SELECT * FROM menu_items ORDER BY seq');
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      description: r.description,
      basePrice: r.base_price,
      imageUrl: r.image_url,
      calories: r.calories,
      isAvailable: r.is_available,
      prepTimeMinutes: r.prep_time_minutes,
      rating: r.rating,
      sizes: (r.sizes_json || []) as any[],
      addons: (r.addons_json || []) as any[]
    }));
  }

  /** For browsing. Orders are priced from the database itself. */
  static getPublicMenu() {
    return cached('menu', 30, () => this.getAllProducts());
  }

  /** Give every size/add-on a stable id so orders can reference them. */
  static normaliseOptions(productData: any) {
    const sizes = (productData.sizes || []).map((sz: any, i: number) => ({
      id: sz.id || `s${i + 1}`,
      name: String(sz.name || 'Regular'),
      priceModifier: Number(sz.priceModifier ?? sz.priceDelta ?? 0)
    }));
    const addons = (productData.addons || []).map((a: any, i: number) => ({
      id: a.id || `a${i + 1}`,
      name: String(a.name || ''),
      price: Number(a.price || 0)
    }));
    return { ...productData, sizes, addons };
  }

  /** Tells every open app about the menu as it is now. */
  private static async publish() {
    forget('menu');
    const all = await this.getAllProducts();
    emit(null, 'SYNC_PRODUCTS', all);
    return all;
  }

  // 2. Add product (Menu CRUD)
  static async addProduct(input: any) {
    const p = this.normaliseOptions(input);
    await insert('menu_items', {
      id: `p_${crypto.randomUUID()}`,
      name: p.name,
      category: p.category,
      description: p.description || '',
      base_price: p.basePrice,
      image_url: p.imageUrl,
      calories: p.calories || 650,
      is_available: p.isAvailable !== false,
      sizes_json: p.sizes,
      addons_json: p.addons
    });
    return this.publish();
  }

  // 3. Edit product
  static async editProduct(id: string, input: any) {
    const p = this.normaliseOptions(input);
    await patch('menu_items', id, {
      name: p.name,
      category: p.category,
      description: p.description || '',
      base_price: p.basePrice,
      image_url: p.imageUrl,
      is_available: Boolean(p.isAvailable),
      sizes_json: p.sizes,
      addons_json: p.addons,
      calories: p.calories ?? undefined
    });
    return this.publish();
  }

  // 4. Delete product
  static async deleteProduct(id: string) {
    await run('DELETE FROM menu_items WHERE id = $1', [id]);
    return this.publish();
  }

  // 5. Toggle Availability (Ghost Kitchen 86-ing)
  static async toggleAvailability(id: string) {
    await run('UPDATE menu_items SET is_available = NOT is_available WHERE id = $1', [id]);
    return this.publish();
  }
}
