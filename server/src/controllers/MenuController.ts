import { Request, Response } from 'express';
import { MenuService } from '../services/MenuService';

export class MenuController {
  static getAll(req: Request, res: Response): void {
    try {
      const items = MenuService.getAllProducts();
      res.json(items);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  static add(req: Request, res: Response): void {
    try {
      const items = MenuService.addProduct(req.body);
      res.status(201).json(items);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  static edit(req: Request, res: Response): void {
    try {
      const id = String(req.params.id);
      const items = MenuService.editProduct(id, req.body);
      res.json(items);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  static delete(req: Request, res: Response): void {
    try {
      const id = String(req.params.id);
      const items = MenuService.deleteProduct(id);
      res.json(items);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  static toggle(req: Request, res: Response): void {
    try {
      const id = String(req.params.id);
      const items = MenuService.toggleAvailability(id);
      res.json(items);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }
}
