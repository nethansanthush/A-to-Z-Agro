import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Use isolated temporary database & uploads directory for clean deterministic testing
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atozagro-test-'));
process.env.DB_ENGINE = 'sqlite';
process.env.STORAGE_ENGINE = 'local';
process.env.SQLITE_DB_PATH = path.join(tmpDir, 'test.db');
process.env.NODE_ENV = 'test';
process.env.ALLOW_DEV_OTP_PREVIEW = 'true';
process.env.ADMIN_INITIAL_PASSWORD = 'TestOnlySecureAdminPass_99!';

const { createApp } = await import('../index.js');
const { config } = await import('../config.js');
config.uploadsDir = path.join(tmpDir, 'uploads');
fs.mkdirSync(config.uploadsDir, { recursive: true });

const app = await createApp();
const server = await new Promise((resolve) => {
  const s = app.listen(0, () => resolve(s));
});
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

let adminCookie = '';
let registeredProfileId = '';

// Minimal valid 1x1 PNG binary
const VALID_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

test('1. Unauthenticated admin access is rejected with 401', async () => {
  const res = await fetch(`${baseUrl}/api/admin/overview`);
  assert.equal(res.status, 401);
});

test('2. Invalid fake image file upload is rejected by magic-byte check', async () => {
  const fd = new FormData();
  fd.append('profile_type', 'farmer');
  fd.append('name', 'Test Bad Image');
  fd.append('village', 'Kinigama');
  fd.append('district', 'Badulla');
  fd.append('divisional_secretariat', 'Bandarawela');
  fd.append('phone', '0771112233');
  fd.append('description', 'Testing invalid image magic bytes');
  fd.append('photos', new Blob([Buffer.from('not a real png image!')], { type: 'image/png' }), 'fake.png');

  const res = await fetch(`${baseUrl}/api/profiles/register`, { method: 'POST', body: fd });
  assert.equal(res.status, 400);
});

test('3. Registration saves as PENDING with valid PNG and is NOT public before approval', async () => {
  const fd = new FormData();
  fd.append('profile_type', 'farmer');
  fd.append('name', 'Saman Perera');
  fd.append('business_name', 'Perera Highland Greens');
  fd.append('category_slug', 'vegetables');
  fd.append('village', 'Kinigama');
  fd.append('district', 'Badulla');
  fd.append('divisional_secretariat', 'Bandarawela');
  fd.append('phone', '0779998877');
  fd.append('email', 'saman@pereragreens.lk');
  fd.append('products', 'Organic Leeks, Carrots');
  fd.append('services', 'Wholesale Supply');
  fd.append('description', 'Sustainable organic vegetable farm in Bandarawela.');
  fd.append('external_link', 'https://wa.me/94779998877');
  fd.append('photos', new Blob([VALID_PNG_BYTES], { type: 'image/png' }), 'farm.png');

  const res = await fetch(`${baseUrl}/api/profiles/register`, { method: 'POST', body: fd });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.status, 'pending');
  registeredProfileId = body.profileId;

  // Confirm not visible in public directory yet
  const dirRes = await fetch(`${baseUrl}/api/profiles`);
  const dirList = await dirRes.json();
  assert.equal(dirList.some((p) => p.id === registeredProfileId), false);
});

test('4. Admin login succeeds and issues httpOnly session cookie', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: 'admin@atozagro.lk',
      password: process.env.ADMIN_INITIAL_PASSWORD,
    }),
  });
  assert.equal(res.status, 200);
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie && setCookie.includes('atoz_session='), 'Expected atoz_session cookie');
  adminCookie = setCookie.split(';')[0];

  const ovRes = await fetch(`${baseUrl}/api/admin/overview`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(ovRes.status, 200);
  const ov = await ovRes.json();
  assert.ok(ov.pendingRegistrations >= 1);
});

test('5. Admin approves registration and profile becomes publicly visible', async () => {
  const res = await fetch(`${baseUrl}/api/admin/profiles/${registeredProfileId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(res.status, 200);

  const pubRes = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`);
  assert.equal(pubRes.status, 200);
  const pubProfile = await pubRes.json();
  assert.equal(pubProfile.status, 'approved');
  assert.equal(pubProfile.images.length, 1);
});

test('6. Comments stay pending until admin approves', async () => {
  const cRes = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visitor_name: 'Nimali Silva',
      rating: 5,
      comment: 'Very fresh organic carrots!',
    }),
  });
  assert.equal(cRes.status, 201);

  const beforeProfile = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(beforeProfile.comments.length, 0);

  const adminComments = await (
    await fetch(`${baseUrl}/api/admin/comments?status=pending`, { headers: { Cookie: adminCookie } })
  ).json();
  const targetComment = adminComments.find((c) => c.profile_id === registeredProfileId);
  assert.ok(targetComment);

  await fetch(`${baseUrl}/api/admin/comments/${targetComment.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'approved' }),
  });

  const afterProfile = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(afterProfile.comments.length, 1);
  assert.equal(afterProfile.avg_rating, 5);
});

test('7. Orders & Inquiries create notifications and order tracking works', async () => {
  const ordRes = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customer_name: 'Dilani Jaya',
      customer_phone: '0774445566',
      product_or_service: 'Organic Carrots',
      quantity: '50 kg',
      required_date: '2026-12-20',
      delivery_location: 'Colombo 07',
      message: 'Please pack in crates.',
    }),
  });
  assert.equal(ordRes.status, 201);
  const ordBody = await ordRes.json();
  assert.ok(ordBody.orderCode.startsWith('ATOZ-'));

  const trackRes = await fetch(
    `${baseUrl}/api/orders/track?orderCode=${encodeURIComponent(ordBody.orderCode)}&phone=0774445566`
  );
  assert.equal(trackRes.status, 200);
  const tracked = await trackRes.json();
  assert.equal(tracked.status, 'pending');
  assert.equal(tracked.quantity, '50 kg');
});

test('8. Profile Edit Request enforces Phone OTP & never overwrites live profile until approved', async () => {
  // Attempt without OTP token must fail
  const unverifiedFd = new FormData();
  unverifiedFd.append('name', 'Hacked Name');
  const failRes = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/edit-requests`, {
    method: 'POST',
    body: unverifiedFd,
  });
  assert.equal(failRes.status, 403);

  // Wrong phone OTP request must fail
  const wrongPhoneRes = await fetch(`${baseUrl}/api/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0770000000', purpose: 'profile_edit', profileId: registeredProfileId }),
  });
  assert.equal(wrongPhoneRes.status, 403);

  // Valid phone OTP request & verify
  const otpReqRes = await fetch(`${baseUrl}/api/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0779998877', purpose: 'profile_edit', profileId: registeredProfileId }),
  });
  assert.equal(otpReqRes.status, 200);
  const otpReq = await otpReqRes.json();
  assert.ok(otpReq.devOtpPreview);

  const otpVerRes = await fetch(`${baseUrl}/api/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0779998877', purpose: 'profile_edit', code: otpReq.devOtpPreview }),
  });
  assert.equal(otpVerRes.status, 200);
  const { verificationToken } = await otpVerRes.json();

  // Submit edit request
  const editFd = new FormData();
  editFd.append('phoneVerificationToken', verificationToken);
  editFd.append('business_name', 'Perera Highland Organic Farms Ltd');
  editFd.append('products', 'Organic Leeks, Carrots, Strawberries');
  const editRes = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/edit-requests`, {
    method: 'POST',
    body: editFd,
  });
  assert.equal(editRes.status, 201);
  const { editRequestId } = await editRes.json();

  // Live profile must STILL show old business_name while pending!
  const liveBefore = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(liveBefore.business_name, 'Perera Highland Greens');

  // Admin approves edit request
  const approveRes = await fetch(`${baseUrl}/api/admin/edit-requests/${editRequestId}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ decision: 'approved' }),
  });
  assert.equal(approveRes.status, 200);

  // Now live profile reflects approved change
  const liveAfter = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(liveAfter.business_name, 'Perera Highland Organic Farms Ltd');
});

test('9. Duplicate farmer profile with same phone number is blocked (409)', async () => {
  const fd = new FormData();
  fd.append('profile_type', 'farmer');
  fd.append('name', 'Saman Perera Duplicate');
  fd.append('village', 'Kinigama');
  fd.append('district', 'Badulla');
  fd.append('divisional_secretariat', 'Bandarawela');
  fd.append('phone', '0779998877');
  fd.append('description', 'Duplicate registration attempt');
  const dupRes = await fetch(`${baseUrl}/api/profiles/register`, { method: 'POST', body: fd });
  assert.equal(dupRes.status, 409);
});

let farmerACookie = '';
let farmerBCookie = '';
let farmerAProductId = '';
let farmerAProduct2Id = '';

test('10. Producer Product Management: pending products private, duplicate prevented, cross-farmer access blocked (403)', async () => {
  // Unauthenticated product creation rejected
  const unauthRes = await fetch(`${baseUrl}/api/producer/products`, { method: 'POST', body: new FormData() });
  assert.equal(unauthRes.status, 401);

  // Register Farmer B (left PENDING initially)
  const fdB = new FormData();
  fdB.append('profile_type', 'farmer');
  fdB.append('name', 'Kumara Bandara');
  fdB.append('business_name', 'Bandara Spice Garden');
  fdB.append('category_slug', 'spices');
  fdB.append('village', 'Ukuwela');
  fdB.append('district', 'Matale');
  fdB.append('divisional_secretariat', 'Ukuwela');
  fdB.append('phone', '0778887766');
  fdB.append('password', 'FarmerBPass123');
  fdB.append('description', 'Spice grower in Matale.');
  const regB = await fetch(`${baseUrl}/api/profiles/register`, { method: 'POST', body: fdB });
  assert.equal(regB.status, 201);
  const { profileId: farmerBProfileId } = await regB.json();

  // Farmer B signs in while PENDING -> cannot add products yet (403)
  const loginB = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '0778887766', password: 'FarmerBPass123' }),
  });
  assert.equal(loginB.status, 200);
  farmerBCookie = loginB.headers.get('set-cookie').split(';')[0];

  const pendingProdFd = new FormData();
  pendingProdFd.append('name', 'Matale Pepper');
  pendingProdFd.append('category_slug', 'spices');
  pendingProdFd.append('description', 'Fresh black pepper');
  pendingProdFd.append('price', '2200');
  pendingProdFd.append('unit', 'kg');
  pendingProdFd.append('available_quantity', '30');
  pendingProdFd.append('cultivation_type', 'organic');
  const blockedAdd = await fetch(`${baseUrl}/api/producer/products`, {
    method: 'POST',
    headers: { Cookie: farmerBCookie },
    body: pendingProdFd,
  });
  assert.equal(blockedAdd.status, 403);

  // Farmer A (0779998877, already approved) logs in via Phone OTP
  const otpReqA = await (
    await fetch(`${baseUrl}/api/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '0779998877', purpose: 'portal_login' }),
    })
  ).json();
  const otpVerA = await (
    await fetch(`${baseUrl}/api/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '0779998877', purpose: 'portal_login', code: otpReqA.devOtpPreview }),
    })
  ).json();
  const loginA = await fetch(`${baseUrl}/api/auth/producer-otp-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0779998877', verificationToken: otpVerA.verificationToken }),
  });
  assert.equal(loginA.status, 200);
  farmerACookie = loginA.headers.get('set-cookie').split(';')[0];

  // Farmer A adds a product with valid PNG image
  const prodFd = new FormData();
  prodFd.append('name', 'Bandarawela Baby Carrots');
  prodFd.append('category_slug', 'vegetables');
  prodFd.append('description', 'Sweet highland organic baby carrots.');
  prodFd.append('price', '650');
  prodFd.append('unit', 'kg');
  prodFd.append('available_quantity', '120');
  prodFd.append('cultivation_type', 'organic');
  prodFd.append('contact_order_info', 'Minimum 5 kg order');
  prodFd.append('photos', new Blob([VALID_PNG_BYTES], { type: 'image/png' }), 'carrot.png');

  const createProdRes = await fetch(`${baseUrl}/api/producer/products`, {
    method: 'POST',
    headers: { Cookie: farmerACookie },
    body: prodFd,
  });
  assert.equal(createProdRes.status, 201);
  const createdBody = await createProdRes.json();
  assert.equal(createdBody.product.status, 'pending');
  farmerAProductId = createdBody.product.id;

  // Duplicate product name for same farmer returns 409
  const dupProdRes = await fetch(`${baseUrl}/api/producer/products`, {
    method: 'POST',
    headers: { Cookie: farmerACookie },
    body: prodFd,
  });
  assert.equal(dupProdRes.status, 409);

  // Second distinct product for rejection test
  const prodFd2 = new FormData();
  prodFd2.append('name', 'Highland Heirloom Beetroot');
  prodFd2.append('category_slug', 'vegetables');
  prodFd2.append('description', 'Fresh red beetroot.');
  prodFd2.append('price', '400');
  prodFd2.append('unit', 'kg');
  prodFd2.append('available_quantity', '80');
  prodFd2.append('cultivation_type', 'natural');
  const createProd2 = await fetch(`${baseUrl}/api/producer/products`, {
    method: 'POST',
    headers: { Cookie: farmerACookie },
    body: prodFd2,
  });
  assert.equal(createProd2.status, 201);
  farmerAProduct2Id = (await createProd2.json()).product.id;

  // Pending products must NOT appear on public /api/products
  const pubBefore = await (await fetch(`${baseUrl}/api/products`)).json();
  assert.equal(pubBefore.some((p) => p.id === farmerAProductId), false);

  // Approve Farmer B, then confirm Farmer B CANNOT view, edit, or delete Farmer A's product
  await fetch(`${baseUrl}/api/admin/profiles/${farmerBProfileId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'approved' }),
  });

  const farmerBProducts = await (
    await fetch(`${baseUrl}/api/producer/products`, { headers: { Cookie: farmerBCookie } })
  ).json();
  assert.equal(farmerBProducts.some((p) => p.id === farmerAProductId), false);

  const editCrossFd = new FormData();
  editCrossFd.append('name', 'Hijacked Product');
  const crossEditRes = await fetch(`${baseUrl}/api/producer/products/${farmerAProductId}`, {
    method: 'PUT',
    headers: { Cookie: farmerBCookie },
    body: editCrossFd,
  });
  assert.equal(crossEditRes.status, 403);

  const crossDeleteRes = await fetch(`${baseUrl}/api/producer/products/${farmerAProductId}`, {
    method: 'DELETE',
    headers: { Cookie: farmerBCookie },
  });
  assert.equal(crossDeleteRes.status, 403);
});

test('11. Admin approves & rejects products -> public visibility, farmer link & Producer Portal notifications', async () => {
  // Admin approves product 1
  const appRes = await fetch(`${baseUrl}/api/admin/products/${farmerAProductId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(appRes.status, 200);

  // Admin rejects product 2 with reason
  const rejRes = await fetch(`${baseUrl}/api/admin/products/${farmerAProduct2Id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'rejected', reason: 'Please upload a real product image.' }),
  });
  assert.equal(rejRes.status, 200);

  // Public /api/products shows approved product 1 linked to Farmer A, and NOT rejected product 2
  const pubProducts = await (await fetch(`${baseUrl}/api/products`)).json();
  const found1 = pubProducts.find((p) => p.id === farmerAProductId);
  assert.ok(found1);
  assert.equal(found1.profile_id, registeredProfileId);
  assert.equal(pubProducts.some((p) => p.id === farmerAProduct2Id), false);

  // Linked farmer profile endpoint includes approved product 1
  const profDetail = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(profDetail.productsList.some((p) => p.id === farmerAProductId), true);
  assert.equal(profDetail.productsList.some((p) => p.id === farmerAProduct2Id), false);

  // Farmer A sees product approval & rejection notifications inside Producer Portal
  const dashA = await (
    await fetch(`${baseUrl}/api/producer/dashboard`, { headers: { Cookie: farmerACookie } })
  ).json();
  assert.ok(dashA.notifications.some((n) => n.type === 'product_approved' && n.related_id === farmerAProductId));
  assert.ok(dashA.notifications.some((n) => n.type === 'product_rejected' && n.related_id === farmerAProduct2Id));

  // Farmer A can delete their own rejected product
  const delOwn = await fetch(`${baseUrl}/api/producer/products/${farmerAProduct2Id}`, {
    method: 'DELETE',
    headers: { Cookie: farmerACookie },
  });
  assert.equal(delOwn.status, 200);
});

test('12. Farmer Reviews & Ratings: pending isolation, order linking, security, moderation, recalculation & notifications', async () => {
  // Place a fresh completed order for Farmer A to test Verified Order review linking
  const ordRes = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customer_name: 'Ruwanthi Fernando',
      customer_phone: '0775551122',
      product_or_service: 'Bandarawela Baby Carrots',
      quantity: '25 kg',
      required_date: '2026-12-22',
      delivery_location: 'Kandy',
    }),
  });
  assert.equal(ordRes.status, 201);
  const { id: orderId, orderCode } = await ordRes.json();

  // Farmer A marks order completed
  const completeOrderRes = await fetch(`${baseUrl}/api/producer/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: farmerACookie },
    body: JSON.stringify({ status: 'completed' }),
  });
  assert.equal(completeOrderRes.status, 200);

  // Submitting orderCode to an UNRELATED farmer (e.g. prof-matale-spice) is blocked (403)
  const wrongFarmerReview = await fetch(`${baseUrl}/api/profiles/prof-matale-spice/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visitor_name: 'Ruwanthi Fernando',
      rating: 5,
      order_code: orderCode,
      comment: 'Trying to attach unrelated order.',
    }),
  });
  assert.equal(wrongFarmerReview.status, 403);

  // Submit valid 3-star review with completed orderCode -> saved as PENDING
  const rev1Res = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visitor_name: 'Ruwanthi Fernando',
      visitor_phone: '0775551122',
      rating: 3,
      order_code: orderCode,
      comment: 'Good quality carrots delivered on schedule.',
    }),
  });
  assert.equal(rev1Res.status, 201);
  const rev1Body = await rev1Res.json();
  assert.equal(rev1Body.status, 'pending');

  // Duplicate review for same order is blocked (409)
  const dupOrderRev = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visitor_name: 'Ruwanthi Fernando',
      rating: 4,
      order_code: orderCode,
      comment: 'Duplicate order review.',
    }),
  });
  assert.equal(dupOrderRev.status, 409);

  // Pending review must NOT change public rating yet (earlier test 6 approved one 5-star review)
  const beforeModProfile = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(beforeModProfile.rating_count, 1);
  assert.equal(beforeModProfile.avg_rating, 5);

  // Security: Farmer A CANNOT approve, reject, or delete reviews (403)
  const farmerApproveAttempt = await fetch(`${baseUrl}/api/admin/comments/${rev1Body.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: farmerACookie },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(farmerApproveAttempt.status, 403);

  const farmerDeleteAttempt = await fetch(`${baseUrl}/api/admin/comments/${rev1Body.id}`, {
    method: 'DELETE',
    headers: { Cookie: farmerACookie },
  });
  assert.equal(farmerDeleteAttempt.status, 403);

  // Security: Unauthenticated user CANNOT moderate reviews (401)
  const unauthMod = await fetch(`${baseUrl}/api/admin/comments/${rev1Body.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(unauthMod.status, 401);

  // Admin approves the 3-star Verified Order review -> avg_rating updates from 5.0 (1) to 4.0 (2)
  const adminApproveRev1 = await fetch(`${baseUrl}/api/admin/comments/${rev1Body.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(adminApproveRev1.status, 200);

  const afterApproveProfile = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(afterApproveProfile.rating_count, 2);
  assert.equal(afterApproveProfile.avg_rating, 4);
  assert.equal(afterApproveProfile.ratingDistribution[5], 1);
  assert.equal(afterApproveProfile.ratingDistribution[3], 1);
  const approvedOrderReview = afterApproveProfile.comments.find((c) => c.id === rev1Body.id);
  assert.ok(approvedOrderReview);
  assert.equal(Boolean(approvedOrderReview.is_verified_order), true);

  // Public product card includes updated profile_avg_rating = 4, profile_rating_count = 2
  const pubProds = await (await fetch(`${baseUrl}/api/products?profileId=${registeredProfileId}`)).json();
  assert.equal(pubProds[0].profile_avg_rating, 4);
  assert.equal(pubProds[0].profile_rating_count, 2);

  // Submit another 1-star review and Admin REJECTS it -> rating remains 4.0 (2) & never public
  const rev2Res = await fetch(`${baseUrl}/api/profiles/${registeredProfileId}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visitor_name: 'Spam Reviewer',
      rating: 1,
      comment: 'Inappropriate fake spam review.',
    }),
  });
  assert.equal(rev2Res.status, 201);
  const rev2Body = await rev2Res.json();

  await fetch(`${baseUrl}/api/admin/comments/${rev2Body.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'rejected', moderationNote: 'Violates review policy.' }),
  });

  const afterRejectProfile = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(afterRejectProfile.rating_count, 2);
  assert.equal(afterRejectProfile.avg_rating, 4);
  assert.equal(afterRejectProfile.comments.some((c) => c.id === rev2Body.id), false);

  // Producer Portal receives pending, approved, and rejected review notifications without private phone
  const dashA = await (
    await fetch(`${baseUrl}/api/producer/dashboard`, { headers: { Cookie: farmerACookie } })
  ).json();
  assert.ok(dashA.notifications.some((n) => n.type === 'new_review_pending' && n.related_id === rev1Body.id));
  assert.ok(dashA.notifications.some((n) => n.type === 'review_approved' && n.related_id === rev1Body.id));
  assert.ok(dashA.notifications.some((n) => n.type === 'review_rejected' && n.related_id === rev2Body.id));
  const revNotif = dashA.notifications.find((n) => n.type === 'new_review_pending' && n.related_id === rev1Body.id);
  assert.equal(revNotif.message.includes('0775551122'), false);

  // Admin deletes the 3-star review -> average rating recalculates back to 5.0 (1)
  const delRev1 = await fetch(`${baseUrl}/api/admin/comments/${rev1Body.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(delRev1.status, 200);

  const afterDeleteProfile = await (await fetch(`${baseUrl}/api/profiles/${registeredProfileId}`)).json();
  assert.equal(afterDeleteProfile.rating_count, 1);
  assert.equal(afterDeleteProfile.avg_rating, 5);
});

test('13. Non-destructive approved product edit requests, quantity_unit, & GET /api/products/:id privacy', async () => {
  // Public GET /api/products/:id returns approved product with quantity_unit & farmer info
  const pubDetailRes = await fetch(`${baseUrl}/api/products/${farmerAProductId}`);
  assert.equal(pubDetailRes.status, 200);
  const pubDetail = await pubDetailRes.json();
  assert.equal(pubDetail.name, 'Bandarawela Baby Carrots');
  assert.equal(pubDetail.price, 650);
  assert.equal(pubDetail.quantity_unit, 'kg');

  // Pending seeded product must NOT be publicly accessible via GET /api/products/:id
  const pendingSeededRes = await fetch(`${baseUrl}/api/products/prod-galle-vermicompost`);
  assert.equal(pendingSeededRes.status, 404);

  // Farmer A submits an edit to their APPROVED product -> creates pending edit request, keeps live product unchanged
  const editFd = new FormData();
  editFd.append('name', 'Bandarawela Grade-A Baby Carrots');
  editFd.append('category_slug', 'vegetables');
  editFd.append('description', 'Updated premium grade-A baby carrots.');
  editFd.append('price', '720');
  editFd.append('unit', 'kg');
  editFd.append('available_quantity', '180');
  editFd.append('quantity_unit', 'kg');
  editFd.append('cultivation_type', 'organic');

  const editRes = await fetch(`${baseUrl}/api/producer/products/${farmerAProductId}`, {
    method: 'PUT',
    headers: { Cookie: farmerACookie },
    body: editFd,
  });
  assert.equal(editRes.status, 200);
  const editBody = await editRes.json();
  assert.equal(editBody.editPending, true);
  assert.ok(editBody.editRequestId);

  // Live public product MUST still show the previously approved values while edit is pending!
  const liveWhilePending = await (await fetch(`${baseUrl}/api/products/${farmerAProductId}`)).json();
  assert.equal(liveWhilePending.name, 'Bandarawela Baby Carrots');
  assert.equal(liveWhilePending.price, 650);

  // Security: Farmer B cannot review product edit requests (403)
  const crossReview = await fetch(`${baseUrl}/api/admin/product-edit-requests/${editBody.editRequestId}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: farmerBCookie },
    body: JSON.stringify({ decision: 'approved' }),
  });
  assert.equal(crossReview.status, 403);

  // Admin rejects first edit request -> live product remains unchanged
  const rejectEdit = await fetch(`${baseUrl}/api/admin/product-edit-requests/${editBody.editRequestId}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ decision: 'rejected', reviewNote: 'Please clarify packaging.' }),
  });
  assert.equal(rejectEdit.status, 200);

  const liveAfterReject = await (await fetch(`${baseUrl}/api/products/${farmerAProductId}`)).json();
  assert.equal(liveAfterReject.name, 'Bandarawela Baby Carrots');
  assert.equal(liveAfterReject.price, 650);

  // Farmer A submits a second edit request and Admin approves -> live product updates cleanly
  const editFd2 = new FormData();
  editFd2.append('name', 'Bandarawela Grade-A Baby Carrots');
  editFd2.append('category_slug', 'vegetables');
  editFd2.append('description', 'Updated premium grade-A baby carrots in 5kg crates.');
  editFd2.append('price', '720');
  editFd2.append('unit', 'kg');
  editFd2.append('available_quantity', '36');
  editFd2.append('quantity_unit', 'crates');
  editFd2.append('cultivation_type', 'organic');

  const editRes2 = await fetch(`${baseUrl}/api/producer/products/${farmerAProductId}`, {
    method: 'PUT',
    headers: { Cookie: farmerACookie },
    body: editFd2,
  });
  assert.equal(editRes2.status, 200);
  const { editRequestId: editReqId2 } = await editRes2.json();

  const approveEdit = await fetch(`${baseUrl}/api/admin/product-edit-requests/${editReqId2}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ decision: 'approved' }),
  });
  assert.equal(approveEdit.status, 200);

  const liveAfterApprove = await (await fetch(`${baseUrl}/api/products/${farmerAProductId}`)).json();
  assert.equal(liveAfterApprove.name, 'Bandarawela Grade-A Baby Carrots');
  assert.equal(liveAfterApprove.price, 720);
  assert.equal(liveAfterApprove.quantity_unit, 'crates');

  const dashAfter = await (
    await fetch(`${baseUrl}/api/producer/dashboard`, { headers: { Cookie: farmerACookie } })
  ).json();
  assert.ok(dashAfter.notifications.some((n) => n.type === 'product_edit_rejected'));
  assert.ok(dashAfter.notifications.some((n) => n.type === 'product_edit_approved'));
});

test('14. Registration OTP returns devOtpPreview in testing mode and hides it when disabled or SMS provider configured', async () => {
  // 1) SMS_PROVIDER=disabled & preview enabled (including behind reverse-proxy X-Forwarded-For) -> returns 6-digit devOtpPreview and verifies normally
  const regPhone = '0775551234';
  const reqRes = await fetch(`${baseUrl}/api/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.10' },
    body: JSON.stringify({ phone: regPhone, purpose: 'registration' }),
  });
  assert.equal(reqRes.status, 200);
  const reqBody = await reqRes.json();
  assert.equal(reqBody.smsProviderConfigured, false);
  assert.equal(reqBody.devTestingMode, true);
  assert.equal(reqBody.expiresInMinutes, 10);
  assert.match(String(reqBody.devOtpPreview), /^\d{6}$/);

  const verRes = await fetch(`${baseUrl}/api/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: regPhone, purpose: 'registration', code: reqBody.devOtpPreview }),
  });
  assert.equal(verRes.status, 200);
  const verBody = await verRes.json();
  assert.equal(verBody.ok, true);
  assert.ok(verBody.verificationToken);

  // 2) Explicitly disabling ALLOW_DEV_OTP_PREVIEW omits devOtpPreview
  const prevAllow = config.allowDevOtpPreview;
  try {
    config.allowDevOtpPreview = false;
    const hiddenRes = await fetch(`${baseUrl}/api/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '0775551235', purpose: 'registration' }),
    });
    assert.equal(hiddenRes.status, 200);
    const hiddenBody = await hiddenRes.json();
    assert.equal(hiddenBody.smsProviderConfigured, false);
    assert.equal(hiddenBody.devTestingMode, false);
    assert.equal(hiddenBody.devOtpPreview, undefined);
  } finally {
    config.allowDevOtpPreview = prevAllow;
  }

  // 3) Live SMS provider configured automatically disables devOtpPreview
  const prevProvider = config.smsProvider;
  const prevNotify = { ...config.notifyLk };
  const origFetch = globalThis.fetch;
  try {
    config.smsProvider = 'notify_lk';
    config.notifyLk.userId = 'test-user';
    config.notifyLk.apiKey = 'test-key';
    globalThis.fetch = async (url, opts) => {
      if (String(url).startsWith('https://app.notify.lk/')) {
        return new Response(JSON.stringify({ status: 'success' }), { status: 200 });
      }
      return origFetch(url, opts);
    };

    const liveRes = await origFetch(`${baseUrl}/api/otp/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '0775551236', purpose: 'registration' }),
    });
    assert.equal(liveRes.status, 200);
    const liveBody = await liveRes.json();
    assert.equal(liveBody.smsProviderConfigured, true);
    assert.equal(liveBody.provider, 'notify_lk');
    assert.equal(liveBody.devTestingMode, false);
    assert.equal(liveBody.devOtpPreview, undefined);
  } finally {
    globalThis.fetch = origFetch;
    config.smsProvider = prevProvider;
    config.notifyLk.userId = prevNotify.userId;
    config.notifyLk.apiKey = prevNotify.apiKey;
  }
});

test('Sri Lanka 2024 Census dependent location hierarchy (9 Provinces, 25 Districts, 340 DS Divisions) and filtering', async () => {
  const locRes = await fetch(`${baseUrl}/api/locations`);
  assert.equal(locRes.status, 200);
  const loc = await locRes.json();

  assert.equal(loc.provinces.length, 9);
  assert.equal(loc.districts.length, 25);
  assert.equal(loc.dsCount, 340);

  let countedDs = 0;
  for (const dist of loc.districts) {
    assert.ok(loc.provinceByDistrict[dist], `District ${dist} must map to a province`);
    const dsList = loc.divisionalSecretariatsByDistrict[dist] || [];
    assert.ok(dsList.length > 0, `District ${dist} must have DS divisions`);
    assert.equal(new Set(dsList.map((d) => d.toLowerCase())).size, dsList.length, `Duplicate DS in ${dist}`);
    countedDs += dsList.length;
  }
  assert.equal(countedDs, 340);
  assert.ok(loc.townsByDs?.['Badulla::Bandarawela']?.includes('Kinigama'));

  // 1) Province-only filtering
  const uvaProdRes = await fetch(`${baseUrl}/api/products?province=${encodeURIComponent('Uva Province')}`);
  assert.equal(uvaProdRes.status, 200);
  const uvaProducts = await uvaProdRes.json();
  assert.ok(uvaProducts.length >= 1);
  assert.ok(uvaProducts.every((p) => p.profile_province === 'Uva Province'));

  // 2) Province + District filtering
  const badullaRes = await fetch(
    `${baseUrl}/api/profiles?province=${encodeURIComponent('Uva Province')}&district=Badulla`
  );
  assert.equal(badullaRes.status, 200);
  const badullaProfiles = await badullaRes.json();
  assert.ok(badullaProfiles.some((p) => p.id === 'prof-uwa-highland'));
  assert.ok(badullaProfiles.every((p) => p.district === 'Badulla'));

  // 3) Canonical 2024 DS Division alias matching (Kotmale East -> Kothmale, Gangawata Korale -> Kandy Four Gravets)
  const kotmaleRes = await fetch(
    `${baseUrl}/api/profiles?province=${encodeURIComponent('Central Province')}&district=${encodeURIComponent('Nuwara Eliya')}&ds=${encodeURIComponent('Kotmale East')}`
  );
  assert.equal(kotmaleRes.status, 200);
  const kotmaleProfiles = await kotmaleRes.json();
  assert.ok(kotmaleProfiles.some((p) => p.id === 'prof-nuwaraeliya-tea'));

  const gangawataRes = await fetch(
    `${baseUrl}/api/profiles?province=${encodeURIComponent('Central Province')}&district=Kandy&ds=${encodeURIComponent('Gangawata Korale')}`
  );
  assert.equal(gangawataRes.status, 200);
  const gangawataProfiles = await gangawataRes.json();
  assert.ok(gangawataProfiles.some((p) => p.id === 'prof-kandy-coffee'));

  // 4) Full hierarchy: Province -> District -> DS Division -> Town on products
  const kinigamaRes = await fetch(
    `${baseUrl}/api/products?province=${encodeURIComponent('Uva Province')}&district=Badulla&ds=Bandarawela&town=Kinigama`
  );
  assert.equal(kinigamaRes.status, 200);
  const kinigamaProducts = await kinigamaRes.json();
  assert.ok(kinigamaProducts.length >= 1);
  assert.ok(kinigamaProducts.every((p) => p.profile_district === 'Badulla' && p.profile_town === 'Kinigama'));

  // 5) Reject mismatched hierarchy combinations
  const badCombo1 = await fetch(
    `${baseUrl}/api/products?province=${encodeURIComponent('Western Province')}&district=Kandy`
  );
  assert.equal(badCombo1.status, 200);
  assert.deepEqual(await badCombo1.json(), []);

  const badCombo2 = await fetch(`${baseUrl}/api/products?district=Colombo&ds=Elpitiya`);
  assert.equal(badCombo2.status, 200);
  assert.deepEqual(await badCombo2.json(), []);

  const badCombo3 = await fetch(
    `${baseUrl}/api/profiles?province=${encodeURIComponent('Central Province')}&district=Matale&ds=Bandarawela&town=Kinigama`
  );
  assert.equal(badCombo3.status, 200);
  assert.deepEqual(await badCombo3.json(), []);
});

test.after(() => {
  server.close();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore Windows file lock cleanup warning
  }
});
