import { Request, Response } from 'express';
import { MenuService } from '../services/MenuService';

export class MenuController {
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const items = await MenuService.getAllProducts();
      res.json(items);
    } catch {
      res.status(500).json({ error: 'An unexpected error occurred.' });
    }
  }

  static async add(req: Request, res: Response): Promise<void> {
    try {
      const items = await MenuService.addProduct(req.body);
      res.status(201).json(items);
    } catch {
      res.status(400).json({ error: 'Failed to add menu item.' });
    }
  }

  static async edit(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);
      const items = await MenuService.editProduct(id, req.body);
      res.json(items);
    } catch {
      res.status(400).json({ error: 'Failed to update menu item.' });
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);
      const items = await MenuService.deleteProduct(id);
      res.json(items);
    } catch {
      res.status(400).json({ error: 'Failed to delete menu item.' });
    }
  }

  static async toggle(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);
      const items = await MenuService.toggleAvailability(id);
      res.json(items);
    } catch {
      res.status(400).json({ error: 'Failed to toggle availability.' });
    }
  }
}
