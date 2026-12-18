import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

let mongod;
let app;
let token;

beforeAll(async () => {
  env.AI_PROVIDER = 'mock';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();

  const regRes = await request(app).post('/api/v1/auth/register').send({
    name: 'AI Pipeline Tester',
    email: 'tester@clearbill.ai',
    password: 'Password123!',
  });
  token = regRes.body.data.token;
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Phase 4: Invoice Upload & AI Extraction Pipeline', () => {
  it('rejects unsupported file types (e.g. text/plain)', async () => {
    const res = await request(app)
      .post('/api/v1/invoices/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not an invoice'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  it('extracts invoice data, computes SHA-256 hash, and detects duplicate file uploads', async () => {
    const fakePdfBuffer = Buffer.from('%PDF-1.4 sample invoice content for ClearBill AI test');

    const firstRes = await request(app)
      .post('/api/v1/invoices/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', fakePdfBuffer, {
        filename: 'acme-invoice-001.pdf',
        contentType: 'application/pdf',
      });

    expect(firstRes.status).toBe(201);
    const inv1 = firstRes.body.data.invoice;
    expect(inv1.extractionStatus).toBe('EXTRACTED');
    expect(inv1.fileHash).toHaveLength(64);
    expect(inv1.verificationStatus).toBe('NEEDS_REVIEW'); // missing PO in mock extraction
    expect(inv1.aiSummary).toContain('No Purchase Order linked');

    // Uploading the exact same file again must flag DUPLICATE_FILE
    const secondRes = await request(app)
      .post('/api/v1/invoices/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', fakePdfBuffer, {
        filename: 'acme-invoice-001-copy.pdf',
        contentType: 'application/pdf',
      });

    expect(secondRes.status).toBe(201);
    const inv2 = secondRes.body.data.invoice;
    expect(inv2.verificationStatus).toBe('FLAGGED');
    expect(inv2.discrepancies.some((d) => d.type === 'DUPLICATE_FILE')).toBe(true);
  });
});
