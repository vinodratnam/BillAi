import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authenticate } from '../../middlewares/auth.js';
import { Invoice } from '../../models/Invoice.js';
import { PurchaseOrder } from '../../models/PurchaseOrder.js';

const router = Router();
router.use(authenticate);

router.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const [statusCounts, openPoCount, recentFlagged] = await Promise.all([
      Invoice.aggregate([
        {
          $group: {
            _id: '$verificationStatus',
            count: { $sum: 1 },
            totalCents: { $sum: '$totalCents' },
          },
        },
      ]),
      PurchaseOrder.countDocuments({ status: { $in: ['OPEN', 'PARTIALLY_BILLED'] } }),
      Invoice.find({ verificationStatus: { $in: ['FLAGGED', 'NEEDS_REVIEW'] } })
        .populate('vendorId', 'name')
        .select('invoiceNumber vendorId totalCents verificationStatus discrepancies createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const byStatus = {};
    let totalInvoices = 0;
    for (const row of statusCounts) {
      byStatus[row._id] = { count: row.count, totalCents: row.totalCents };
      totalInvoices += row.count;
    }

    res.json({
      success: true,
      data: {
        totalInvoices,
        openPoCount,
        byStatus,
        recentFlagged,
      },
    });
  })
);

export default router;
