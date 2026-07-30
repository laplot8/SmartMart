import { Request, Response, NextFunction } from 'express';

export class BaseController {
  static async index(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json({ message: 'Resource list' });
    } catch (error) {
      next(error);
    }
  }

  static async show(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json({ message: 'Resource details' });
    } catch (error) {
      next(error);
    }
  }

  static async create(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(201).json({ message: 'Resource created' });
    } catch (error) {
      next(error);
    }
  }

  static async update(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json({ message: 'Resource updated' });
    } catch (error) {
      next(error);
    }
  }

  static async remove(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json({ message: 'Resource deleted' });
    } catch (error) {
      next(error);
    }
  }
}