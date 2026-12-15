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

      // Public directory returns only approved profiles
      const profRes = await fetch(`${baseUrl}/api/profiles`);
      assert.equal(profRes.status, 200);
      const profiles = await profRes.json();
      assert.ok(profiles.length >= 1, 'Expected at least 1 approved profile in live Supabase');
      assert.ok(profiles.every((p) => p.status === 'approved'));

      // Verify Supabase Storage image accessibility on an approved profile with media
      const profileWithImage = profiles.find((p) => Array.isArray(p.images) && p.images.length > 0);
      if (profileWithImage) {
        assert.ok(
          profileWithImage.images[0].image_url.startsWith(
            `${config.supabase.url}/storage/v1/object/public/${config.supabase.storageBucket}/`
          ),
          'Profile image URL must point to Supabase Storage bucket'
        );
        const imgRes = await fetch(profileWithImage.images[0].image_url);
        assert.equal(imgRes.status, 200);
      }

      // Single profile detail matches directory item
      const sampleProfile = profiles[0];
      const detailRes = await fetch(`${baseUrl}/api/profiles/${encodeURIComponent(sampleProfile.id)}`);
      assert.equal(detailRes.status, 200);
      const detail = await detailRes.json();
      assert.equal(detail.id, sampleProfile.id);

      // Public approved products endpoint excludes non-approved products
      const prodRes = await fetch(`${baseUrl}/api/products`);
      assert.equal(prodRes.status, 200);
      const products = await prodRes.json();
      assert.ok(Array.isArray(products));
      assert.ok(!products.some((pr) => pr.status !== 'approved'));

      // Global search endpoint
      const searchRes = await fetch(`${baseUrl}/api/search?q=Agro`);
      assert.equal(searchRes.status, 200);
      const searchData = await searchRes.json();
      assert.ok(Array.isArray(searchData.profiles));
      assert.ok(Array.isArray(searchData.products));

      // Sri Lanka 2024 Census dependent location hierarchy & filtering on live Supabase data
      const locRes = await fetch(`${baseUrl}/api/locations`);
      assert.equal(locRes.status, 200);
      const locData = await locRes.json();
      assert.equal(locData.provinces.length, 9);
      assert.equal(locData.districts.length, 25);
      assert.equal(locData.dsCount, 340);

      // Verify hierarchical profile filtering for an existing approved live profile
      const targetProv = sampleProfile.province;
      const targetDist = sampleProfile.district;
      const targetDs = sampleProfile.ds || sampleProfile.divisional_secretariat;
      const targetTown = sampleProfile.town || sampleProfile.village;
      if (targetProv && targetDist) {
        const qParams = new URLSearchParams({ province: targetProv, district: targetDist });
        if (targetDs) qParams.set('ds', targetDs);
        if (targetTown) qParams.set('town', targetTown);
        const hierarchyProfRes = await fetch(`${baseUrl}/api/profiles?${qParams.toString()}`);
        assert.equal(hierarchyProfRes.status, 200);
        const filteredProfs = await hierarchyProfRes.json();
        assert.ok(filteredProfs.some((p) => p.id === sampleProfile.id));
      }

      // Verify Dehiattakandiya DS Division alias matches live Ampara profile if present
      const amparaRes = await fetch(
        `${baseUrl}/api/profiles?province=${encodeURIComponent('Eastern Province')}&district=Ampara&ds=Dehiattakandiya`
      );
      assert.equal(amparaRes.status, 200);
      const amparaProfs = await amparaRes.json();
      assert.ok(amparaProfs.every((p) => p.district === 'Ampara'));

      const invalidHierarchyRes = await fetch(
        `${baseUrl}/api/products?province=${encodeURIComponent('Western Province')}&district=Kandy`
      );
      assert.equal(invalidHierarchyRes.status, 200);
      assert.deepEqual(await invalidHierarchyRes.json(), []);

      // Announcements & advertisements endpoints remain healthy
      const [annRes, adRes] = await Promise.all([
        fetch(`${baseUrl}/api/announcements`),
        fetch(`${baseUrl}/api/advertisements`),
      ]);
      assert.equal(annRes.status, 200);
      assert.equal(adRes.status, 200);
      assert.ok(Array.isArray(await annRes.json()));
      assert.ok(Array.isArray(await adRes.json()));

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
