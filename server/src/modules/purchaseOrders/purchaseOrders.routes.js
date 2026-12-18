import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { createPurchaseOrderSchema, updatePurchaseOrderSchema } from './purchaseOrders.validation.js';
import {
  listPurchaseOrders,
  createPurchaseOrder,
  getPurchaseOrderById,
  updatePurchaseOrder,
} from './purchaseOrders.service.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const data = await listPurchaseOrders({
      status: req.query.status,
      vendorId: req.query.vendorId,
      search: String(req.query.search || ''),
      page,
      limit,
    });
    res.json({ success: true, data });
  })
);

router.post(
  '/',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: createPurchaseOrderSchema }),
  asyncHandler(async (req, res) => {
    const po = await createPurchaseOrder(req.body, req.user.id);
    res.status(201).json({ success: true, data: { purchaseOrder: po } });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = await getPurchaseOrderById(req.params.id);
    res.json({ success: true, data });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: updatePurchaseOrderSchema }),
  asyncHandler(async (req, res) => {
    const po = await updatePurchaseOrder(req.params.id, req.body, req.user.id);
    res.json({ success: true, data: { purchaseOrder: po } });
  })
);

export default router;
