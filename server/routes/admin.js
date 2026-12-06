import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  queryAll,
  queryOne,
  execute,
  withTransaction,
  createNotification,
  createAuditLog,
} from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { cleanText, normalizePhone, sanitizeExternalLink, isValidEmail } from '../security.js';
import { hydrateProfiles } from '../helpers/profileHelpers.js';
import { hydrateProducts, deleteStoredUploadIfLocal } from '../helpers/productHelpers.js';
import { ROOT_DIR } from '../config.js';

const router = express.Router();

// Every route under /api/admin strictly requires authenticated admin role
router.use(requireAdmin);

router.get('/overview', (_req, res) => {
  const count = (sql, params = []) => queryOne(sql, params)?.c || 0;

  res.json({
    totalFarmers: count(`SELECT COUNT(*) AS c FROM profiles WHERE profile_type = 'farmer' AND status = 'approved'`),
    totalEntrepreneurs: count(
      `SELECT COUNT(*) AS c FROM profiles WHERE profile_type IN ('entrepreneur', 'organization') AND status = 'approved'`
    ),
    totalOrganizations: count(
      `SELECT COUNT(*) AS c FROM profiles WHERE profile_type = 'organization' AND status = 'approved'`
    ),
    pendingRegistrations: count(`SELECT COUNT(*) AS c FROM profiles WHERE status = 'pending'`),
    pendingProducts: count(`SELECT COUNT(*) AS c FROM products WHERE status = 'pending'`),
    pendingProductEditRequests: count(`SELECT COUNT(*) AS c FROM product_edit_requests WHERE status = 'pending'`),
    approvedProducts: count(`SELECT COUNT(*) AS c FROM products WHERE status = 'approved'`),
    pendingEditRequests: count(`SELECT COUNT(*) AS c FROM profile_edit_requests WHERE status = 'pending'`),
    newComments: count(`SELECT COUNT(*) AS c FROM comments WHERE status = 'pending'`),
    pendingOrders: count(`SELECT COUNT(*) AS c FROM orders WHERE status = 'pending'`),
    newMessages: count(`SELECT COUNT(*) AS c FROM messages WHERE status = 'unread'`),
    publishedAnnouncements: count(`SELECT COUNT(*) AS c FROM announcements WHERE status = 'published'`),
    activeAdvertisements: count(`SELECT COUNT(*) AS c FROM advertisements WHERE status = 'published'`),
    unreadNotifications: count(
      `SELECT COUNT(*) AS c FROM notifications WHERE recipient_role = 'admin' AND is_read = 0`
    ),
  });
});

// Profiles & Registrations
router.get('/profiles', (req, res) => {
  const status = cleanText(req.query.status || '', 30);
  const type = cleanText(req.query.type || '', 30);
  const q = cleanText(req.query.q || '', 120).toLowerCase();

  const conditions = [];
  const params = [];

  if (status && ['pending', 'approved', 'rejected', 'hidden'].includes(status)) {
    conditions.push(`status = ?`);
    params.push(status);
  }
  if (type && ['farmer', 'entrepreneur', 'organization'].includes(type)) {
    conditions.push(`profile_type = ?`);
    params.push(type);
  }
  if (q) {
    const like = `%${q}%`;
    conditions.push(
      `(lower(name) LIKE ? OR lower(business_name) LIKE ? OR lower(district) LIKE ? OR lower(phone) LIKE ?)`
    );
    params.push(like, like, like, like);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = queryAll(`SELECT * FROM profiles ${where} ORDER BY created_at DESC`, params);
  res.json(hydrateProfiles(rows));
});

router.patch('/profiles/:id/status', (req, res) => {
  const nextStatus = cleanText(req.body?.status, 20);
  const reason = cleanText(req.body?.reason || '', 400);

  if (!['approved', 'rejected', 'hidden', 'pending'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid profile status.' });
  }

  const profile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });

  withTransaction(() => {
    execute(
      `UPDATE profiles SET status = ?, rejection_reason = ?, updated_at = datetime('now') WHERE id = ?`,
      [nextStatus, nextStatus === 'rejected' ? reason : '', profile.id]
    );

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: profile.id,
      type: `registration_${nextStatus}`,
      title:
        nextStatus === 'approved'
          ? 'Profile Approved & Now Live'
          : nextStatus === 'rejected'
          ? 'Registration Update'
          : 'Profile Visibility Updated',
      message:
        nextStatus === 'approved'
          ? `${profile.business_name || profile.name} is now publicly listed on A to Z Agro.`
          : nextStatus === 'rejected'
          ? `Your registration was not approved.${reason ? ` Reason: ${reason}` : ''}`
          : `Your profile status was changed to ${nextStatus}.`,
      relatedType: 'profile',
      relatedId: profile.id,
    });

    createAuditLog({
      adminId: req.user.id,
      action: `profile_${nextStatus}`,
      targetType: 'profile',
      targetId: profile.id,
      details: { name: profile.name, business_name: profile.business_name, reason },
    });
  });

  res.json({ ok: true, status: nextStatus });
});

router.patch('/profiles/:id/featured', (req, res) => {
  const profile = queryOne(`SELECT id, featured, name FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });
  const nextFeatured = req.body?.featured !== undefined ? (req.body.featured ? 1 : 0) : profile.featured ? 0 : 1;

  execute(`UPDATE profiles SET featured = ?, updated_at = datetime('now') WHERE id = ?`, [
    nextFeatured,
    profile.id,
  ]);
  createAuditLog({
    adminId: req.user.id,
    action: nextFeatured ? 'profile_featured' : 'profile_unfeatured',
    targetType: 'profile',
    targetId: profile.id,
    details: { name: profile.name },
  });
  res.json({ ok: true, featured: Boolean(nextFeatured) });
});

router.put('/profiles/:id', (req, res) => {
  const profile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });

  const name = cleanText(req.body?.name ?? profile.name, 120);
  const businessName = cleanText(req.body?.business_name ?? profile.business_name, 140);
  const profileType = cleanText(req.body?.profile_type ?? profile.profile_type, 30);
  const categorySlug = cleanText(req.body?.category_slug ?? profile.category_slug, 80);
  const village = cleanText(req.body?.village ?? profile.village, 100);
  const district = cleanText(req.body?.district ?? profile.district, 80);
  const divisionalSecretariat = cleanText(
    req.body?.divisional_secretariat ?? profile.divisional_secretariat,
    100
  );
  const phone = normalizePhone(req.body?.phone ?? profile.phone);
  const email = cleanText(req.body?.email ?? profile.email, 150).toLowerCase();
  const products = cleanText(req.body?.products ?? profile.products, 600);
  const services = cleanText(req.body?.services ?? profile.services, 600);
  const description = cleanText(req.body?.description ?? profile.description, 2500);
  const isAgriTourism = req.body?.is_agri_tourism ? 1 : 0;
  const agriTourismServices = cleanText(req.body?.agri_tourism_services ?? profile.agri_tourism_services, 600);
  const linkCheck = sanitizeExternalLink(cleanText(req.body?.external_link ?? profile.external_link, 300));

  if (!name || !village || !district || !divisionalSecretariat || !description) {
    return res.status(400).json({ error: 'Required profile fields cannot be empty.' });
  }
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Invalid email address.' });
  if (!linkCheck.valid) return res.status(400).json({ error: linkCheck.error });

  withTransaction(() => {
    execute(
      `INSERT INTO profile_update_history (id, profile_id, changed_by, previous_data, new_data)
       VALUES (?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        profile.id,
        req.user.id,
        JSON.stringify(profile),
        JSON.stringify({ name, business_name: businessName, district, products, services }),
      ]
    );

    execute(
      `UPDATE profiles SET
        profile_type = ?, name = ?, business_name = ?, category_slug = ?,
        is_agri_tourism = ?, agri_tourism_services = ?, village = ?, district = ?,
        divisional_secretariat = ?, phone = ?, email = ?, products = ?, services = ?,
        description = ?, external_link = ?, external_link_type = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        profileType,
        name,
        businessName,
        categorySlug,
        isAgriTourism,
        agriTourismServices,
        village,
        district,
        divisionalSecretariat,
        phone,
        email,
        products,
        services,
        description,
        linkCheck.url,
        linkCheck.type,
        profile.id,
      ]
    );

    createAuditLog({
      adminId: req.user.id,
      action: 'profile_edited_by_admin',
      targetType: 'profile',
      targetId: profile.id,
      details: { name, business_name: businessName },
    });
  });

  res.json({ ok: true });
});

router.delete('/profiles/:id', (req, res) => {
  const profile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile) return res.status(404).json({ error: 'Profile not found.' });

  const images = queryAll(`SELECT image_url FROM profile_images WHERE profile_id = ?`, [profile.id]);

  withTransaction(() => {
    execute(`DELETE FROM profiles WHERE id = ?`, [profile.id]);
    createAuditLog({
      adminId: req.user.id,
      action: 'profile_deleted',
      targetType: 'profile',
      targetId: profile.id,
      details: { name: profile.name, business_name: profile.business_name, district: profile.district },
    });
  });

  for (const img of images) {
    if (img.image_url?.startsWith('/uploads/')) {
      const diskPath = path.join(ROOT_DIR, 'server', img.image_url);
      if (fs.existsSync(diskPath)) {
        try {
          fs.unlinkSync(diskPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }

  res.json({ ok: true });
});

// Profile Edit Requests Review
router.get('/edit-requests', (req, res) => {
  const status = cleanText(req.query.status || '', 20);
  const where = status && ['pending', 'approved', 'rejected'].includes(status) ? `WHERE r.status = ?` : '';
  const params = where ? [status] : [];

  const rows = queryAll(
    `SELECT r.*, p.name AS current_name, p.business_name AS current_business_name, p.phone AS current_phone
     FROM profile_edit_requests r
     JOIN profiles p ON p.id = r.profile_id
     ${where}
     ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC`,
    params
  );

  res.json(
    rows.map((r) => ({
      ...r,
      requested_changes: JSON.parse(r.requested_changes),
      previous_snapshot: JSON.parse(r.previous_snapshot),
    }))
  );
});

router.patch('/edit-requests/:id/review', (req, res) => {
  const decision = cleanText(req.body?.decision, 20);
  const reviewNote = cleanText(req.body?.reviewNote || '', 400);

  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be approved or rejected.' });
  }

  const editReq = queryOne(`SELECT * FROM profile_edit_requests WHERE id = ?`, [req.params.id]);
  if (!editReq) return res.status(404).json({ error: 'Edit request not found.' });
  if (editReq.status !== 'pending') {
    return res.status(400).json({ error: 'This edit request has already been reviewed.' });
  }

  const profile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [editReq.profile_id]);
  if (!profile) return res.status(404).json({ error: 'Associated profile no longer exists.' });

  const changes = JSON.parse(editReq.requested_changes);

  withTransaction(() => {
    if (decision === 'approved') {
      execute(
        `INSERT INTO profile_update_history (id, profile_id, edit_request_id, changed_by, previous_data, new_data)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          profile.id,
          editReq.id,
          req.user.id,
          editReq.previous_snapshot,
          editReq.requested_changes,
        ]
      );

      execute(
        `UPDATE profiles SET
          profile_type = ?, name = ?, business_name = ?, category_slug = ?,
          is_agri_tourism = ?, agri_tourism_services = ?, village = ?, district = ?,
          divisional_secretariat = ?, email = ?, products = ?, services = ?,
          description = ?, external_link = ?, external_link_type = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          changes.profile_type || profile.profile_type,
          changes.name || profile.name,
          changes.business_name ?? profile.business_name,
          changes.category_slug || profile.category_slug,
          changes.is_agri_tourism ? 1 : 0,
          changes.agri_tourism_services ?? profile.agri_tourism_services,
          changes.village || profile.village,
          changes.district || profile.district,
          changes.divisional_secretariat || profile.divisional_secretariat,
          changes.email ?? profile.email,
          changes.products ?? profile.products,
          changes.services ?? profile.services,
          changes.description || profile.description,
          changes.external_link ?? profile.external_link,
          changes.external_link_type ?? profile.external_link_type,
          profile.id,
        ]
      );

      if (Array.isArray(changes.new_images) && changes.new_images.length > 0) {
        execute(`DELETE FROM profile_images WHERE profile_id = ?`, [profile.id]);
        changes.new_images.forEach((url, idx) => {
          execute(
            `INSERT INTO profile_images (id, profile_id, image_url, sort_order) VALUES (?, ?, ?, ?)`,
            [crypto.randomUUID(), profile.id, url, idx]
          );
        });
      }
    }

    execute(
      `UPDATE profile_edit_requests
       SET status = ?, review_note = ?, reviewed_at = datetime('now'), reviewed_by = ?
       WHERE id = ?`,
      [decision, reviewNote, req.user.id, editReq.id]
    );

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: profile.id,
      type: `edit_request_${decision}`,
      title: decision === 'approved' ? 'Profile Edit Request Approved' : 'Profile Edit Request Rejected',
      message:
        decision === 'approved'
          ? 'Your requested profile updates are now live.'
          : `Your requested profile updates were not applied.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
      relatedType: 'edit_request',
      relatedId: editReq.id,
    });

    createAuditLog({
      adminId: req.user.id,
      action: `edit_request_${decision}`,
      targetType: 'profile_edit_request',
      targetId: editReq.id,
      details: { profile_id: profile.id, reviewNote },
    });
  });

  res.json({ ok: true, status: decision });
});

// Reviews & Comments Moderation
router.get('/comments', (req, res) => {
  const status = cleanText(req.query.status || '', 20);
  const where = status && ['pending', 'approved', 'rejected', 'hidden'].includes(status) ? `WHERE c.status = ?` : '';
  const rows = queryAll(
    `SELECT c.*, p.name AS profile_name, p.business_name AS profile_business_name
     FROM comments c
     JOIN profiles p ON p.id = c.profile_id
     ${where}
     ORDER BY CASE WHEN c.status = 'pending' THEN 0 ELSE 1 END, c.created_at DESC`,
    where ? [status] : []
  );
  res.json(rows);
});

router.patch('/comments/:id/status', (req, res) => {
  const status = cleanText(req.body?.status, 20);
  const moderationNote = cleanText(req.body?.moderationNote || req.body?.reason || '', 400);
  if (!['approved', 'rejected', 'hidden', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid review status.' });
  }
  const comment = queryOne(`SELECT * FROM comments WHERE id = ?`, [req.params.id]);
  if (!comment) return res.status(404).json({ error: 'Review not found.' });

  withTransaction(() => {
    execute(
      `UPDATE comments
       SET status = ?, moderation_note = ?, reviewed_at = datetime('now'), reviewed_by = ?
       WHERE id = ?`,
      [status, status === 'rejected' ? moderationNote : '', req.user.id, comment.id]
    );

    if (status === 'approved' || status === 'rejected') {
      createNotification({
        recipientRole: 'producer',
        recipientProfileId: comment.profile_id,
        type: status === 'approved' ? 'review_approved' : 'review_rejected',
        title: status === 'approved' ? 'Customer Review Approved' : 'Customer Review Rejected',
        message:
          status === 'approved'
            ? 'Your customer review has been approved and is now visible publicly.'
            : `Your customer review was rejected by the administrator.${
                moderationNote ? ` Reason: ${moderationNote}` : ''
              }`,
        relatedType: 'comment',
        relatedId: comment.id,
      });
    }

    createAuditLog({
      adminId: req.user.id,
      action: `review_${status}`,
      targetType: 'comment',
      targetId: comment.id,
      details: { visitor_name: comment.visitor_name, rating: comment.rating, profile_id: comment.profile_id },
    });
  });
  res.json({ ok: true, status });
});

router.delete('/comments/:id', (req, res) => {
  const comment = queryOne(`SELECT * FROM comments WHERE id = ?`, [req.params.id]);
  if (!comment) return res.status(404).json({ error: 'Review not found.' });
  withTransaction(() => {
    execute(`DELETE FROM comments WHERE id = ?`, [comment.id]);
    createAuditLog({
      adminId: req.user.id,
      action: 'review_deleted',
      targetType: 'comment',
      targetId: comment.id,
      details: { visitor_name: comment.visitor_name, rating: comment.rating, profile_id: comment.profile_id },
    });
  });
  res.json({ ok: true });
});

// Orders
router.get('/orders', (req, res) => {
  const status = cleanText(req.query.status || '', 20);
  const where =
    status && ['pending', 'accepted', 'processing', 'completed', 'cancelled'].includes(status)
      ? `WHERE o.status = ?`
      : '';
  const rows = queryAll(
    `SELECT o.*, p.name AS profile_name, p.business_name AS profile_business_name, p.phone AS profile_phone
     FROM orders o
     JOIN profiles p ON p.id = o.profile_id
     ${where}
     ORDER BY o.created_at DESC`,
    where ? [status] : []
  );
  res.json(rows);
});

router.patch('/orders/:id/status', (req, res) => {
  const status = cleanText(req.body?.status, 20);
  if (!['pending', 'accepted', 'processing', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  const order = queryOne(`SELECT * FROM orders WHERE id = ?`, [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  withTransaction(() => {
    execute(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`, [status, order.id]);
    createNotification({
      recipientRole: 'producer',
      recipientProfileId: order.profile_id,
      type: 'order_status_updated',
      title: `Order ${order.order_code} Updated`,
      message: `Administrator set order ${order.order_code} status to ${status}.`,
      relatedType: 'order',
      relatedId: order.id,
    });
    createAuditLog({
      adminId: req.user.id,
      action: `order_${status}`,
      targetType: 'order',
      targetId: order.id,
      details: { order_code: order.order_code },
    });
  });
  res.json({ ok: true, status });
});

// Messages & Inquiries
router.get('/messages', (_req, res) => {
  const rows = queryAll(
    `SELECT m.*, p.name AS profile_name, p.business_name AS profile_business_name
     FROM messages m
     LEFT JOIN profiles p ON p.id = m.profile_id
     ORDER BY m.created_at DESC`
  );
  res.json(rows);
});

router.patch('/messages/:id/status', (req, res) => {
  const status = cleanText(req.body?.status, 20);
  if (!['unread', 'read', 'resolved'].includes(status)) {
    return res.status(400).json({ error: 'Invalid message status.' });
  }
  const msg = queryOne(`SELECT id FROM messages WHERE id = ?`, [req.params.id]);
  if (!msg) return res.status(404).json({ error: 'Message not found.' });
  execute(`UPDATE messages SET status = ? WHERE id = ?`, [status, msg.id]);
  res.json({ ok: true, status });
});

router.delete('/messages/:id', (req, res) => {
  execute(`DELETE FROM messages WHERE id = ?`, [req.params.id]);
  res.json({ ok: true });
});

// Announcements CRUD
router.get('/announcements', (_req, res) => {
  res.json(queryAll(`SELECT * FROM announcements ORDER BY created_at DESC`));
});

router.post('/announcements', (req, res) => {
  const title = cleanText(req.body?.title, 180);
  const category = cleanText(req.body?.category || 'agriculture_notice', 60);
  const content = cleanText(req.body?.content, 4000);
  const mediaUrl = cleanText(req.body?.media_url || '', 300);
  const status = ['draft', 'published', 'unpublished'].includes(req.body?.status)
    ? req.body.status
    : 'published';

  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required.' });
  }

  const id = crypto.randomUUID();
  withTransaction(() => {
    execute(
      `INSERT INTO announcements (id, title, category, content, media_url, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, title, category, content, mediaUrl, status]
    );
    createAuditLog({
      adminId: req.user.id,
      action: status === 'published' ? 'announcement_published' : 'announcement_created',
      targetType: 'announcement',
      targetId: id,
      details: { title, category, status },
    });
  });

  res.status(201).json(queryOne(`SELECT * FROM announcements WHERE id = ?`, [id]));
});

router.put('/announcements/:id', (req, res) => {
  const existing = queryOne(`SELECT * FROM announcements WHERE id = ?`, [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Announcement not found.' });

  const title = cleanText(req.body?.title ?? existing.title, 180);
  const category = cleanText(req.body?.category ?? existing.category, 60);
  const content = cleanText(req.body?.content ?? existing.content, 4000);
  const mediaUrl = cleanText(req.body?.media_url ?? existing.media_url, 300);

  if (!title || !content) return res.status(400).json({ error: 'Title and content are required.' });

  execute(
    `UPDATE announcements SET title = ?, category = ?, content = ?, media_url = ?, updated_at = datetime('now') WHERE id = ?`,
    [title, category, content, mediaUrl, existing.id]
  );
  res.json(queryOne(`SELECT * FROM announcements WHERE id = ?`, [existing.id]));
});

router.patch('/announcements/:id/status', (req, res) => {
  const status = cleanText(req.body?.status, 20);
  if (!['draft', 'published', 'unpublished'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const existing = queryOne(`SELECT * FROM announcements WHERE id = ?`, [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Announcement not found.' });

  withTransaction(() => {
    execute(`UPDATE announcements SET status = ?, updated_at = datetime('now') WHERE id = ?`, [
      status,
      existing.id,
    ]);
    createAuditLog({
      adminId: req.user.id,
      action: `announcement_${status}`,
      targetType: 'announcement',
      targetId: existing.id,
      details: { title: existing.title },
    });
  });
  res.json({ ok: true, status });
});

router.delete('/announcements/:id', (req, res) => {
  const existing = queryOne(`SELECT * FROM announcements WHERE id = ?`, [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Announcement not found.' });
  withTransaction(() => {
    execute(`DELETE FROM announcements WHERE id = ?`, [existing.id]);
    createAuditLog({
      adminId: req.user.id,
      action: 'announcement_deleted',
      targetType: 'announcement',
      targetId: existing.id,
      details: { title: existing.title },
    });
  });
  res.json({ ok: true });
});

// Video Advertisements CRUD
router.get('/advertisements', (_req, res) => {
  res.json(queryAll(`SELECT * FROM advertisements ORDER BY created_at DESC`));
});

router.post('/advertisements', (req, res) => {
  const title = cleanText(req.body?.title, 180);
  const category = cleanText(req.body?.category || 'promotional', 60);
  const videoUrl = cleanText(req.body?.video_url, 400);
  const description = cleanText(req.body?.description || '', 1500);
  const status = ['draft', 'published', 'unpublished'].includes(req.body?.status)
    ? req.body.status
    : 'published';

  if (!title || !videoUrl) {
    return res.status(400).json({ error: 'Title and video URL are required.' });
  }
  const linkCheck = sanitizeExternalLink(videoUrl);
  if (!linkCheck.valid) {
    return res.status(400).json({ error: 'Please provide a valid http:// or https:// video URL.' });
  }

  const id = crypto.randomUUID();
  withTransaction(() => {
    execute(
      `INSERT INTO advertisements (id, title, category, video_url, description, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, title, category, linkCheck.url, description, status]
    );
    createAuditLog({
      adminId: req.user.id,
      action: status === 'published' ? 'advertisement_published' : 'advertisement_created',
      targetType: 'advertisement',
      targetId: id,
      details: { title },
    });
  });

  res.status(201).json(queryOne(`SELECT * FROM advertisements WHERE id = ?`, [id]));
});

router.put('/advertisements/:id', (req, res) => {
  const existing = queryOne(`SELECT * FROM advertisements WHERE id = ?`, [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });

  const title = cleanText(req.body?.title ?? existing.title, 180);
  const category = cleanText(req.body?.category ?? existing.category, 60);
  const videoUrl = cleanText(req.body?.video_url ?? existing.video_url, 400);
  const description = cleanText(req.body?.description ?? existing.description, 1500);

  const linkCheck = sanitizeExternalLink(videoUrl);
  if (!title || !linkCheck.valid) return res.status(400).json({ error: 'Valid title and video URL required.' });

  execute(
    `UPDATE advertisements SET title = ?, category = ?, video_url = ?, description = ?, updated_at = datetime('now') WHERE id = ?`,
    [title, category, linkCheck.url, description, existing.id]
  );
  res.json(queryOne(`SELECT * FROM advertisements WHERE id = ?`, [existing.id]));
});

router.patch('/advertisements/:id/status', (req, res) => {
  const status = cleanText(req.body?.status, 20);
  if (!['draft', 'published', 'unpublished'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const existing = queryOne(`SELECT * FROM advertisements WHERE id = ?`, [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });

  withTransaction(() => {
    execute(`UPDATE advertisements SET status = ?, updated_at = datetime('now') WHERE id = ?`, [
      status,
      existing.id,
    ]);
    createAuditLog({
      adminId: req.user.id,
      action: `advertisement_${status}`,
      targetType: 'advertisement',
      targetId: existing.id,
      details: { title: existing.title },
    });
  });
  res.json({ ok: true, status });
});

router.delete('/advertisements/:id', (req, res) => {
  const existing = queryOne(`SELECT * FROM advertisements WHERE id = ?`, [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });
  withTransaction(() => {
    execute(`DELETE FROM advertisements WHERE id = ?`, [existing.id]);
    createAuditLog({
      adminId: req.user.id,
      action: 'advertisement_deleted',
      targetType: 'advertisement',
      targetId: existing.id,
      details: { title: existing.title },
    });
  });
  res.json({ ok: true });
});

// Expandable Categories Management
router.get('/categories', (_req, res) => {
  res.json(queryAll(`SELECT * FROM categories ORDER BY sort_order ASC, name_en ASC`));
});

router.post('/categories', (req, res) => {
  const nameEn = cleanText(req.body?.name_en, 100);
  const nameSi = cleanText(req.body?.name_si || nameEn, 100);
  const nameTa = cleanText(req.body?.name_ta || nameEn, 100);
  const descriptionEn = cleanText(req.body?.description_en || '', 300);
  const descriptionSi = cleanText(req.body?.description_si || '', 300);
  const descriptionTa = cleanText(req.body?.description_ta || '', 300);
  const icon = cleanText(req.body?.icon || 'sprout', 40);

  if (!nameEn) return res.status(400).json({ error: 'Category English name is required.' });

  const slug = nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const exists = queryOne(`SELECT id FROM categories WHERE slug = ?`, [slug]);
  if (exists) return res.status(409).json({ error: 'A category with this slug already exists.' });

  const maxSort = queryOne(`SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories`)?.m || 0;
  const id = crypto.randomUUID();
  execute(
    `INSERT INTO categories (id, slug, name_en, name_si, name_ta, description_en, description_si, description_ta, icon, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [id, slug, nameEn, nameSi, nameTa, descriptionEn, descriptionSi, descriptionTa, icon, maxSort + 1]
  );

  createAuditLog({
    adminId: req.user.id,
    action: 'category_created',
    targetType: 'category',
    targetId: id,
    details: { slug, nameEn },
  });

  res.status(201).json(queryOne(`SELECT * FROM categories WHERE id = ?`, [id]));
});

router.patch('/categories/:id/toggle', (req, res) => {
  const cat = queryOne(`SELECT * FROM categories WHERE id = ?`, [req.params.id]);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  const nextActive = cat.is_active ? 0 : 1;
  execute(`UPDATE categories SET is_active = ? WHERE id = ?`, [nextActive, cat.id]);
  res.json({ ok: true, is_active: Boolean(nextActive) });
});

// Users Management (Never expose password_hash!)
router.get('/users', (_req, res) => {
  const users = queryAll(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.phone_verified, u.created_at,
            (SELECT COUNT(*) FROM profiles p WHERE p.user_id = u.id) AS profile_count
     FROM users u
     ORDER BY u.created_at DESC`
  );
  res.json(users);
});

router.patch('/users/:id/status', (req, res) => {
  const target = queryOne(`SELECT id, role, is_active, name FROM users WHERE id = ?`, [req.params.id]);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === req.user.id) {
    return res.status(400).json({ error: 'You cannot deactivate your own active administrator account.' });
  }
  const nextActive = req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : target.is_active ? 0 : 1;
  execute(`UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?`, [
    nextActive,
    target.id,
  ]);
  createAuditLog({
    adminId: req.user.id,
    action: nextActive ? 'user_activated' : 'user_deactivated',
    targetType: 'user',
    targetId: target.id,
    details: { name: target.name },
  });
  res.json({ ok: true, is_active: Boolean(nextActive) });
});

// Notifications Center
router.get('/notifications', (_req, res) => {
  const rows = queryAll(
    `SELECT * FROM notifications WHERE recipient_role = 'admin' ORDER BY created_at DESC LIMIT 120`
  );
  res.json(rows);
});

router.patch('/notifications/:id/read', (req, res) => {
  execute(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_role = 'admin'`, [req.params.id]);
  res.json({ ok: true });
});

router.post('/notifications/read-all', (_req, res) => {
  execute(`UPDATE notifications SET is_read = 1 WHERE recipient_role = 'admin'`);
  res.json({ ok: true });
});

// Products Management & Moderation
router.get('/products', (req, res) => {
  const status = cleanText(req.query.status || '', 20);
  const where =
    status && ['pending', 'approved', 'rejected', 'hidden'].includes(status) ? `WHERE status = ?` : '';
  const rows = queryAll(
    `SELECT * FROM products ${where}
     ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC`,
    where ? [status] : []
  );
  res.json(hydrateProducts(rows));
});

router.patch('/products/:id/status', (req, res) => {
  const nextStatus = cleanText(req.body?.status, 20);
  const reason = cleanText(req.body?.reason || '', 400);

  if (!['approved', 'rejected', 'hidden', 'pending'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid product status.' });
  }

  const product = queryOne(`SELECT * FROM products WHERE id = ?`, [req.params.id]);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  withTransaction(() => {
    execute(
      `UPDATE products
       SET status = ?, rejection_reason = ?, reviewed_at = datetime('now'), reviewed_by = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [nextStatus, nextStatus === 'rejected' ? reason : '', req.user.id, product.id]
    );

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: product.profile_id,
      type: `product_${nextStatus}`,
      title:
        nextStatus === 'approved'
          ? `Product Approved: ${product.name}`
          : nextStatus === 'rejected'
          ? `Product Review Update: ${product.name}`
          : `Product Status Updated: ${product.name}`,
      message:
        nextStatus === 'approved'
          ? `Your product "${product.name}" has been approved and is now live on the Products & Categories page.`
          : nextStatus === 'rejected'
          ? `Your product "${product.name}" was not approved.${reason ? ` Reason: ${reason}` : ''}`
          : `Your product "${product.name}" status was changed to ${nextStatus}.`,
      relatedType: 'product',
      relatedId: product.id,
    });

    createAuditLog({
      adminId: req.user.id,
      action: `product_${nextStatus}`,
      targetType: 'product',
      targetId: product.id,
      details: { name: product.name, profile_id: product.profile_id, reason },
    });
  });

  res.json({ ok: true, status: nextStatus });
});

router.delete('/products/:id', (req, res) => {
  const product = queryOne(`SELECT * FROM products WHERE id = ?`, [req.params.id]);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const images = queryAll(`SELECT image_url FROM product_images WHERE product_id = ?`, [product.id]);

  withTransaction(() => {
    execute(`DELETE FROM products WHERE id = ?`, [product.id]);
    createAuditLog({
      adminId: req.user.id,
      action: 'product_deleted',
      targetType: 'product',
      targetId: product.id,
      details: { name: product.name, profile_id: product.profile_id },
    });
  });

  for (const img of images) {
    deleteStoredUploadIfLocal(img.image_url);
  }

  res.json({ ok: true });
});

// Approved Product Edit Requests Review (Non-destructive edits)
router.get('/product-edit-requests', (req, res) => {
  const status = cleanText(req.query.status || '', 20);
  const where = status && ['pending', 'approved', 'rejected'].includes(status) ? `WHERE r.status = ?` : '';
  const rows = queryAll(
    `SELECT r.*, pr.name AS current_product_name, p.name AS profile_name, p.business_name AS profile_business_name
     FROM product_edit_requests r
     JOIN products pr ON pr.id = r.product_id
     JOIN profiles p ON p.id = r.profile_id
     ${where}
     ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC`,
    where ? [status] : []
  );
  res.json(
    rows.map((r) => ({
      ...r,
      requested_changes: JSON.parse(r.requested_changes),
      previous_snapshot: JSON.parse(r.previous_snapshot),
    }))
  );
});

router.patch('/product-edit-requests/:id/review', (req, res) => {
  const decision = cleanText(req.body?.decision, 20);
  const reviewNote = cleanText(req.body?.reviewNote || '', 400);

  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be approved or rejected.' });
  }

  const editReq = queryOne(`SELECT * FROM product_edit_requests WHERE id = ?`, [req.params.id]);
  if (!editReq) return res.status(404).json({ error: 'Product edit request not found.' });
  if (editReq.status !== 'pending') {
    return res.status(400).json({ error: 'This product edit request has already been reviewed.' });
  }

  const product = queryOne(`SELECT * FROM products WHERE id = ?`, [editReq.product_id]);
  if (!product) return res.status(404).json({ error: 'Associated product no longer exists.' });

  const changes = JSON.parse(editReq.requested_changes);
  const currentImages = queryAll(`SELECT image_url FROM product_images WHERE product_id = ?`, [product.id]).map(
    (i) => i.image_url
  );

  if (decision === 'approved') {
    const duplicate = queryOne(
      `SELECT id FROM products WHERE profile_id = ? AND lower(trim(name)) = lower(trim(?)) AND id != ? LIMIT 1`,
      [product.profile_id, changes.name || product.name, product.id]
    );
    if (duplicate) {
      return res.status(409).json({ error: 'Another product under this profile already uses that name.' });
    }
  }

  withTransaction(() => {
    if (decision === 'approved') {
      execute(
        `UPDATE products SET
          category_slug = ?, name = ?, description = ?, price = ?, unit = ?,
          available_quantity = ?, quantity_unit = ?, cultivation_type = ?, contact_order_info = ?,
          reviewed_at = datetime('now'), reviewed_by = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          changes.category_slug || product.category_slug,
          changes.name || product.name,
          changes.description || product.description,
          changes.price ?? product.price,
          changes.unit || product.unit,
          changes.available_quantity || product.available_quantity,
          changes.quantity_unit || changes.unit || product.quantity_unit || product.unit,
          changes.cultivation_type || product.cultivation_type,
          changes.contact_order_info ?? product.contact_order_info,
          req.user.id,
          product.id,
        ]
      );

      if (Array.isArray(changes.images)) {
        execute(`DELETE FROM product_images WHERE product_id = ?`, [product.id]);
        changes.images.slice(0, 3).forEach((url, idx) => {
          execute(
            `INSERT INTO product_images (id, product_id, image_url, sort_order) VALUES (?, ?, ?, ?)`,
            [crypto.randomUUID(), product.id, url, idx]
          );
        });
      }
    }

    execute(
      `UPDATE product_edit_requests
       SET status = ?, review_note = ?, reviewed_at = datetime('now'), reviewed_by = ?
       WHERE id = ?`,
      [decision, reviewNote, req.user.id, editReq.id]
    );

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: product.profile_id,
      type: `product_edit_${decision}`,
      title:
        decision === 'approved'
          ? `Product Update Approved: ${changes.name || product.name}`
          : `Product Update Rejected: ${product.name}`,
      message:
        decision === 'approved'
          ? `Your updated details for "${changes.name || product.name}" are now live.`
          : `Your requested update for "${product.name}" was not applied. The previous approved version remains live.${
              reviewNote ? ` Note: ${reviewNote}` : ''
            }`,
      relatedType: 'product',
      relatedId: product.id,
    });

    createAuditLog({
      adminId: req.user.id,
      action: `product_edit_${decision}`,
      targetType: 'product_edit_request',
      targetId: editReq.id,
      details: { product_id: product.id, reviewNote },
    });
  });

  // Cleanup unused images safely after commit
  if (decision === 'approved' && Array.isArray(changes.images)) {
    for (const oldUrl of currentImages) {
      if (!changes.images.includes(oldUrl)) {
        deleteStoredUploadIfLocal(oldUrl);
      }
    }
  } else if (decision === 'rejected' && Array.isArray(changes.new_uploaded_urls)) {
    for (const unusedUrl of changes.new_uploaded_urls) {
      deleteStoredUploadIfLocal(unusedUrl);
    }
  }

  res.json({ ok: true, status: decision });
});

// Audit Logs / Activity History
router.get('/audit-logs', (_req, res) => {
  const logs = queryAll(
    `SELECT a.*, u.name AS admin_name, u.email AS admin_email
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.admin_id
     ORDER BY a.created_at DESC
     LIMIT 200`
  );
  res.json(
    logs.map((l) => ({
      ...l,
      details: (() => {
        try {
          return JSON.parse(l.details);
        } catch {
          return {};
        }
      })(),
    }))
  );
});

export default router;
