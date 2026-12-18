import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { createVendorSchema, updateVendorSchema } from './vendors.validation.js';
import { listVendors, createVendor, getVendorById, updateVendor } from './vendors.service.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = String(req.query.search || '');
    const data = await listVendors({ search, page, limit });
    res.json({ success: true, data });
  })
);

router.post(
  '/',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: createVendorSchema }),
  asyncHandler(async (req, res) => {
    const vendor = await createVendor(req.body, req.user.id);
    res.status(201).json({ success: true, data: { vendor } });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const vendor = await getVendorById(req.params.id);
    res.json({ success: true, data: { vendor } });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: updateVendorSchema }),
  asyncHandler(async (req, res) => {
    const vendor = await updateVendor(req.params.id, req.body, req.user.id);
    res.json({ success: true, data: { vendor } });
  })
);

export default router;
