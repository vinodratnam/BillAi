import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { uploadSingleInvoice } from '../../middlewares/upload.js';
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  invoiceDecisionSchema,
  listInvoicesQuerySchema,
} from './invoices.validation.js';
import {
  listInvoices,
  createInvoice,
  uploadAndProcessInvoice,
  getInvoiceById,
  updateInvoiceAndReverify,
  reverifyInvoice,
  decideInvoice,
} from './invoices.service.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  validate({ query: listInvoicesQuerySchema }),
  asyncHandler(async (req, res) => {
    const data = await listInvoices(req.query);
    res.json({ success: true, data });
  })
);

router.post(
  '/upload',
  authorize('ADMIN', 'REVIEWER'),
  uploadSingleInvoice,
  asyncHandler(async (req, res) => {
    const invoice = await uploadAndProcessInvoice({
      file: req.file,
      vendorId: req.body?.vendorId || null,
      purchaseOrderId: req.body?.purchaseOrderId || null,
      userId: req.user.id,
    });
    res.status(201).json({ success: true, data: { invoice } });
  })
);

router.post(
  '/',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: createInvoiceSchema }),
  asyncHandler(async (req, res) => {
    const invoice = await createInvoice(req.body, req.user.id);
    res.status(201).json({ success: true, data: { invoice } });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = await getInvoiceById(req.params.id);
    res.json({ success: true, data });
  })
);

router.patch(
  '/:id',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: updateInvoiceSchema }),
  asyncHandler(async (req, res) => {
    const invoice = await updateInvoiceAndReverify(req.params.id, req.body, req.user.id);
    res.json({ success: true, data: { invoice } });
  })
);

router.post(
  '/:id/verify',
  authorize('ADMIN', 'REVIEWER'),
  asyncHandler(async (req, res) => {
    const invoice = await reverifyInvoice(req.params.id, req.user.id);
    res.json({ success: true, data: { invoice } });
  })
);

router.post(
  '/:id/decision',
  authorize('ADMIN', 'REVIEWER'),
  validate({ body: invoiceDecisionSchema }),
  asyncHandler(async (req, res) => {
    const invoice = await decideInvoice(req.params.id, req.body, req.user.id);
    res.json({ success: true, data: { invoice } });
  })
);

export default router;
