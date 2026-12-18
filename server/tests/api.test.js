import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mongod;
let app;
let token;
let vendorId;
let poId;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('ClearBill AI Phase 3 API Integration', () => {
  it('registers first user as ADMIN and authenticates /me', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Finance Admin',
      email: 'admin@clearbill.ai',
      password: 'Password123!',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('ADMIN');
    token = res.body.data.token;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('admin@clearbill.ai');
  });

  it('creates a vendor and a purchase order with deterministic totals', async () => {
    const vendorRes = await request(app)
      .post('/api/v1/vendors')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Acme Cloud Hardware', email: 'billing@acme.test', paymentTermsDays: 30 });
    expect(vendorRes.status).toBe(201);
    vendorId = vendorRes.body.data.vendor._id;

    const poRes = await request(app)
      .post('/api/v1/purchase-orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        poNumber: 'PO-2026-01',
        vendorId,
        lineItems: [{ sku: 'HW-1', description: 'Workstation', quantity: 2, unitPriceCents: 150000 }],
        taxCents: 30000,
      });
    expect(poRes.status).toBe(201);
    expect(poRes.body.data.purchaseOrder.subtotalCents).toBe(300000);
    expect(poRes.body.data.purchaseOrder.totalCents).toBe(330000);
    poId = poRes.body.data.purchaseOrder._id;
  });

  it('verifies a matching invoice, approves it, and closes the PO', async () => {
    const invRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        invoiceNumber: 'INV-100',
        vendorId,
        purchaseOrderId: poId,
        lineItems: [{ sku: 'HW-1', description: 'Workstation', quantity: 2, unitPriceCents: 150000 }],
        subtotalCents: 300000,
        taxCents: 30000,
        totalCents: 330000,
      });
    expect(invRes.status).toBe(201);
    expect(invRes.body.data.invoice.verificationStatus).toBe('VERIFIED');
    const invoiceId = invRes.body.data.invoice._id;

    const decisionRes = await request(app)
      .post(`/api/v1/invoices/${invoiceId}/decision`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'APPROVED', notes: 'Matched PO-2026-01' });
    expect(decisionRes.status).toBe(200);
    expect(decisionRes.body.data.invoice.verificationStatus).toBe('APPROVED');

    const poCheck = await request(app)
      .get(`/api/v1/purchase-orders/${poId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(poCheck.body.data.po.status).toBe('CLOSED');
  });

  it('flags a duplicate invoice number for the same vendor', async () => {
    const dupRes = await request(app)
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        invoiceNumber: 'INV-100',
        vendorId,
        purchaseOrderId: poId,
        lineItems: [{ sku: 'HW-1', description: 'Workstation', quantity: 1, unitPriceCents: 150000 }],
        subtotalCents: 150000,
        taxCents: 0,
        totalCents: 150000,
      });
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.invoice.verificationStatus).toBe('FLAGGED');
    expect(dupRes.body.data.invoice.discrepancies.some((d) => d.type === 'DUPLICATE_INVOICE')).toBe(true);
  });
});
