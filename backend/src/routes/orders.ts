/**
 * routes/orders.ts
 *
 * GET  /api/orders/:id  — fetch a single order (must belong to logged-in customer)
 * POST /api/orders      — place a new order
 */

import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest, ApiError } from '../types';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// GET /api/orders/:id
router.get('/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params['id']);

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: { refund: true },
    });

    if (!order) {
      const err: ApiError = { error: 'NOT_FOUND', code: '404', message: `Order ${id} not found.` };
      return res.status(404).json(err);
    }

    // Customers may only see their own orders
    if (order.customerId !== req.customerId) {
      const err: ApiError = { error: 'FORBIDDEN', code: '403', message: 'Access denied.' };
      return res.status(403).json(err);
    }

    return res.json(order);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: 'SERVER_ERROR', code: '500', message: msg });
  }
});

// POST /api/orders
router.post('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { items, notes } = req.body as {
    items?: Array<{ name: string; quantity: number; price: number }>;
    notes?: string;
  };

  if (!items || !Array.isArray(items) || items.length === 0) {
    const err: ApiError = {
      error: 'VALIDATION_ERROR',
      code: '400',
      message: 'items array is required and must not be empty.',
    };
    return res.status(400).json(err);
  }

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  try {
    const order = await prisma.order.create({
      data: {
        customerId: req.customerId!,
        items,
        total,
        notes,
        status: 'CONFIRMED',
      },
    });
    return res.status(201).json(order);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ error: 'SERVER_ERROR', code: '500', message: msg });
  }
});

export default router;
