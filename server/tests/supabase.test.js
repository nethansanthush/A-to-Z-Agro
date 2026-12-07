import test from 'node:test';
import assert from 'node:assert/strict';
import { config, getActiveDbEngine, getActiveStorageEngine } from '../config.js';

const hasSupabaseCreds = Boolean(config.supabase.url && config.supabase.serviceRoleKey);

test(
  'Live Supabase integration (read-only): Express app serves migrated data & Storage images from Supabase',
  { skip: !hasSupabaseCreds && 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY not configured' },
  async () => {
    process.env.DB_ENGINE = 'supabase';
    process.env.STORAGE_ENGINE = 'supabase';

    assert.equal(getActiveDbEngine(), 'supabase');
    assert.equal(getActiveStorageEngine(), 'supabase');

    const { createApp } = await import('../index.js');
    const app = await createApp();
    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      assert.equal((await healthRes.json()).ok, true);

      const catRes = await fetch(`${baseUrl}/api/categories`);
      assert.equal(catRes.status, 200);
      const categories = await catRes.json();
      assert.equal(categories.length, 11);

      // Public directory returns only the 7 approved profiles (excludes prof-pending-sample)
      const profRes = await fetch(`${baseUrl}/api/profiles`);
      assert.equal(profRes.status, 200);
      const profiles = await profRes.json();
      assert.equal(profiles.length, 7);
      assert.ok(!profiles.some((p) => p.id === 'prof-pending-sample'));

      const nethan = profiles.find((p) => p.id === '245000f1-d455-4b45-be09-cd248a5c3a03');
      assert.ok(nethan, 'Migrated farmer nethan / santhush agro must be present');
      assert.equal(nethan.business_name, 'santhush agro');
      assert.ok(nethan.images.length >= 1);
      assert.ok(
        nethan.images[0].image_url.startsWith(`${config.supabase.url}/storage/v1/object/public/${config.supabase.storageBucket}/`),
        'Profile image URL must point to Supabase Storage bucket'
      );

      // Verify migrated Storage image responds HTTP 200
      const imgRes = await fetch(nethan.images[0].image_url);
      assert.equal(imgRes.status, 200);
      const imgBuf = Buffer.from(await imgRes.arrayBuffer());
      assert.equal(imgBuf.length, 179342);

      // Combined PostgREST OR + search filters
      const comboRes = await fetch(`${baseUrl}/api/profiles?category=agri-tourism&q=Bandarawela`);
      assert.equal(comboRes.status, 200);
      const combo = await comboRes.json();
      assert.ok(combo.some((p) => p.id === 'prof-uwa-highland'));

      // Single profile detail + ratings + productsList
      const detailRes = await fetch(`${baseUrl}/api/profiles/prof-uwa-highland`);
      assert.equal(detailRes.status, 200);
      const detail = await detailRes.json();
      assert.equal(detail.avg_rating, 5);
      assert.equal(detail.rating_count, 2);
      assert.ok(detail.productsList.some((pr) => pr.name === 'chili'));

      const nethanDetailRes = await fetch(`${baseUrl}/api/profiles/245000f1-d455-4b45-be09-cd248a5c3a03`);
      assert.equal(nethanDetailRes.status, 200);
      const nethanDetail = await nethanDetailRes.json();
      assert.ok(nethanDetail.productsList.some((pr) => pr.name === 'test carrot'));

      // Public approved products & single product detail
      const prodRes = await fetch(`${baseUrl}/api/products`);
      assert.equal(prodRes.status, 200);
      const products = await prodRes.json();
      assert.equal(products.length, 6);
      assert.ok(!products.some((pr) => pr.status !== 'approved'));

      const prodSearchRes = await fetch(`${baseUrl}/api/products?q=carrot`);
      assert.equal(prodSearchRes.status, 200);
      const carrotProducts = await prodSearchRes.json();
      assert.ok(carrotProducts.some((pr) => pr.name === 'test carrot'));
      assert.ok(carrotProducts.some((pr) => pr.name === 'Highland Organic Carrots'));

      const singleProdRes = await fetch(`${baseUrl}/api/products/fe02a5d3-a570-4614-9a7f-ec355b9bc8ea`);
      assert.equal(singleProdRes.status, 200);
      const singleProd = await singleProdRes.json();
      assert.equal(singleProd.profile_business_name, 'santhush agro');

      // Global search & order tracking
      const searchRes = await fetch(`${baseUrl}/api/search?q=carrot`);
      assert.equal(searchRes.status, 200);
      const searchData = await searchRes.json();
      assert.ok(searchData.products.length >= 2);

      const trackRes = await fetch(`${baseUrl}/api/orders/track?orderCode=ATOZ-20261206-D17D&phone=0775554515`);
      assert.equal(trackRes.status, 200);
      const tracked = await trackRes.json();
      assert.equal(tracked.order_code, 'ATOZ-20261206-D17D');
      assert.equal(tracked.producer_business_name, 'santhush agro');

      // Announcements & advertisements
      const [annRes, adRes] = await Promise.all([
        fetch(`${baseUrl}/api/announcements`),
        fetch(`${baseUrl}/api/advertisements`),
      ]);
      assert.equal(annRes.status, 200);
      assert.equal(adRes.status, 200);
      assert.equal((await annRes.json()).length, 2);
      assert.equal((await adRes.json()).length, 2);

      // Security checks (unauthenticated / invalid login remain protected)
      const adminRes = await fetch(`${baseUrl}/api/admin/overview`);
      assert.equal(adminRes.status, 401);

      const badLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'admin@atozagro.lk', password: 'WrongPasswordCheck_123' }),
      });
      assert.equal(badLoginRes.status, 401);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }
);
