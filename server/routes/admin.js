import express from 'express';
import crypto from 'node:crypto';
import {
  findMany,
  findOne,
  countRows,
  insertRow,
  updateRows,
  deleteRows,
  withTransaction,
  createNotification,
  createAuditLog,
  fromJsonCol,
} from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { cleanText, normalizePhone, sanitizeExternalLink, isValidEmail } from '../security.js';
import { hydrateProfiles } from '../helpers/profileHelpers.js';
import { hydrateProducts, deleteStoredUploadIfLocal } from '../helpers/productHelpers.js';

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Every route under /api/admin strictly requires authenticated admin role
router.use(requireAdmin);

function sortPendingFirst(rows) {
  return [...rows].sort((a, b) => {
    const aPend = a.status === 'pending' ? 0 : 1;
    const bPend = b.status === 'pending' ? 0 : 1;
    if (aPend !== bPend) return aPend - bPend;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [
      totalFarmers,
      totalEntrepreneurs,
      totalOrganizations,
      pendingRegistrations,
      pendingProducts,
      pendingProductEditRequests,
      approvedProducts,
      pendingEditRequests,
      newComments,
      pendingOrders,
      newMessages,
      publishedAnnouncements,
      activeAdvertisements,
      unreadNotifications,
    ] = await Promise.all([
      countRows('profiles', { where: { profile_type: 'farmer', status: 'approved' } }),
      countRows('profiles', {
        where: { status: 'approved' },
        inFilters: { profile_type: ['entrepreneur', 'organization'] },
      }),
      countRows('profiles', { where: { profile_type: 'organization', status: 'approved' } }),
      countRows('profiles', { where: { status: 'pending' } }),
      countRows('products', { where: { status: 'pending' } }),
      countRows('product_edit_requests', { where: { status: 'pending' } }),
      countRows('products', { where: { status: 'approved' } }),
      countRows('profile_edit_requests', { where: { status: 'pending' } }),
      countRows('comments', { where: { status: 'pending' } }),
      countRows('orders', { where: { status: 'pending' } }),
      countRows('messages', { where: { status: 'unread' } }),
      countRows('announcements', { where: { status: 'published' } }),
      countRows('advertisements', { where: { status: 'published' } }),
      countRows('notifications', { where: { recipient_role: 'admin', is_read: false } }),
    ]);

    res.json({
      totalFarmers,
      totalEntrepreneurs,
      totalOrganizations,
      pendingRegistrations,
      pendingProducts,
      pendingProductEditRequests,
      approvedProducts,
      pendingEditRequests,
      newComments,
      pendingOrders,
      newMessages,
      publishedAnnouncements,
      activeAdvertisements,
      unreadNotifications,
    });
  })
);

// Profiles & Registrations
router.get(
  '/profiles',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.query.status || '', 30);
    const type = cleanText(req.query.type || '', 30);
    const q = cleanText(req.query.q || '', 120).toLowerCase();

    const where = {};
    if (status && ['pending', 'approved', 'rejected', 'hidden'].includes(status)) {
      where.status = status;
    }
    if (type && ['farmer', 'entrepreneur', 'organization'].includes(type)) {
      where.profile_type = type;
    }

    const rows = await findMany('profiles', {
      where,
      ilikeOr: q ? { cols: ['name', 'business_name', 'district', 'phone'], pattern: q } : undefined,
      orderBy: [{ col: 'created_at', asc: false }],
    });
    res.json(await hydrateProfiles(rows));
  })
);

router.patch(
  '/profiles/:id/status',
  asyncHandler(async (req, res) => {
    const nextStatus = cleanText(req.body?.status, 20);
    const reason = cleanText(req.body?.reason || '', 400);

    if (!['approved', 'rejected', 'hidden', 'pending'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid profile status.' });
    }

    const profile = await findOne('profiles', { where: { id: req.params.id } });
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });

    await withTransaction(async () => {
      await updateRows('profiles', {
        where: { id: profile.id },
        data: {
          status: nextStatus,
          rejection_reason: nextStatus === 'rejected' ? reason : '',
          updated_at: new Date().toISOString(),
        },
      });

      await createNotification({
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

      await createAuditLog({
        adminId: req.user.id,
        action: `profile_${nextStatus}`,
        targetType: 'profile',
        targetId: profile.id,
        details: { name: profile.name, business_name: profile.business_name, reason },
      });
    });

    res.json({ ok: true, status: nextStatus });
  })
);

router.patch(
  '/profiles/:id/featured',
  asyncHandler(async (req, res) => {
    const profile = await findOne('profiles', {
      where: { id: req.params.id },
      select: 'id,featured,name',
    });
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });
    const nextFeatured =
      req.body?.featured !== undefined ? Boolean(req.body.featured) : !Boolean(profile.featured);

    await updateRows('profiles', {
      where: { id: profile.id },
      data: { featured: nextFeatured, updated_at: new Date().toISOString() },
    });
    await createAuditLog({
      adminId: req.user.id,
      action: nextFeatured ? 'profile_featured' : 'profile_unfeatured',
      targetType: 'profile',
      targetId: profile.id,
      details: { name: profile.name },
    });
    res.json({ ok: true, featured: nextFeatured });
  })
);

router.put(
  '/profiles/:id',
  asyncHandler(async (req, res) => {
    const profile = await findOne('profiles', { where: { id: req.params.id } });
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
    const isAgriTourism = Boolean(req.body?.is_agri_tourism);
    const agriTourismServices = cleanText(req.body?.agri_tourism_services ?? profile.agri_tourism_services, 600);
    const linkCheck = sanitizeExternalLink(cleanText(req.body?.external_link ?? profile.external_link, 300));

    if (!name || !village || !district || !divisionalSecretariat || !description) {
      return res.status(400).json({ error: 'Required profile fields cannot be empty.' });
    }
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Invalid email address.' });
    if (!linkCheck.valid) return res.status(400).json({ error: linkCheck.error });

    await withTransaction(async () => {
      await insertRow('profile_update_history', {
        id: crypto.randomUUID(),
        profile_id: profile.id,
        changed_by: req.user.id,
        previous_data: profile,
        new_data: { name, business_name: businessName, district, products, services },
      });

      await updateRows('profiles', {
        where: { id: profile.id },
        data: {
          profile_type: profileType,
          name,
          business_name: businessName,
          category_slug: categorySlug,
          is_agri_tourism: isAgriTourism,
          agri_tourism_services: agriTourismServices,
          village,
          district,
          divisional_secretariat: divisionalSecretariat,
          phone,
          email,
          products,
          services,
          description,
          external_link: linkCheck.url,
          external_link_type: linkCheck.type,
          updated_at: new Date().toISOString(),
        },
      });

      await createAuditLog({
        adminId: req.user.id,
        action: 'profile_edited_by_admin',
        targetType: 'profile',
        targetId: profile.id,
        details: { name, business_name: businessName },
      });
    });

    res.json({ ok: true });
  })
);

router.delete(
  '/profiles/:id',
  asyncHandler(async (req, res) => {
    const profile = await findOne('profiles', { where: { id: req.params.id } });
    if (!profile) return res.status(404).json({ error: 'Profile not found.' });

    const [images, productRows] = await Promise.all([
      findMany('profile_images', { select: 'image_url', where: { profile_id: profile.id } }),
      findMany('products', { select: 'id', where: { profile_id: profile.id } }),
    ]);
    const prodImages = productRows.length
      ? await findMany('product_images', {
          select: 'image_url',
          inFilters: { product_id: productRows.map((p) => p.id) },
        })
      : [];

    await withTransaction(async () => {
      await deleteRows('profiles', { where: { id: profile.id } });
      await createAuditLog({
        adminId: req.user.id,
        action: 'profile_deleted',
        targetType: 'profile',
        targetId: profile.id,
        details: { name: profile.name, business_name: profile.business_name, district: profile.district },
      });
    });

    for (const img of [...images, ...prodImages]) {
      await deleteStoredUploadIfLocal(img.image_url);
    }

    res.json({ ok: true });
  })
);

// Profile Edit Requests Review
router.get(
  '/edit-requests',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.query.status || '', 20);
    const where = status && ['pending', 'approved', 'rejected'].includes(status) ? { status } : {};
    const rows = sortPendingFirst(
      await findMany('profile_edit_requests', {
        where,
        orderBy: [{ col: 'created_at', asc: false }],
      })
    );

    const profIds = Array.from(new Set(rows.map((r) => r.profile_id)));
    const profs = profIds.length
      ? await findMany('profiles', { select: 'id,name,business_name,phone', inFilters: { id: profIds } })
      : [];
    const profMap = new Map(profs.map((p) => [p.id, p]));

    res.json(
      rows.map((r) => {
        const p = profMap.get(r.profile_id);
        return {
          ...r,
          current_name: p?.name || '',
          current_business_name: p?.business_name || '',
          current_phone: p?.phone || '',
          requested_changes: fromJsonCol(r.requested_changes, {}),
          previous_snapshot: fromJsonCol(r.previous_snapshot, {}),
        };
      })
    );
  })
);

router.patch(
  '/edit-requests/:id/review',
  asyncHandler(async (req, res) => {
    const decision = cleanText(req.body?.decision, 20);
    const reviewNote = cleanText(req.body?.reviewNote || '', 400);

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be approved or rejected.' });
    }

    const editReq = await findOne('profile_edit_requests', { where: { id: req.params.id } });
    if (!editReq) return res.status(404).json({ error: 'Edit request not found.' });
    if (editReq.status !== 'pending') {
      return res.status(400).json({ error: 'This edit request has already been reviewed.' });
    }

    const profile = await findOne('profiles', { where: { id: editReq.profile_id } });
    if (!profile) return res.status(404).json({ error: 'Associated profile no longer exists.' });

    const changes = fromJsonCol(editReq.requested_changes, {});
    const prevSnapshot = fromJsonCol(editReq.previous_snapshot, {});

    await withTransaction(async () => {
      if (decision === 'approved') {
        await insertRow('profile_update_history', {
          id: crypto.randomUUID(),
          profile_id: profile.id,
          edit_request_id: editReq.id,
          changed_by: req.user.id,
          previous_data: prevSnapshot,
          new_data: changes,
        });

        await updateRows('profiles', {
          where: { id: profile.id },
          data: {
            profile_type: changes.profile_type || profile.profile_type,
            name: changes.name || profile.name,
            business_name: changes.business_name ?? profile.business_name,
            category_slug: changes.category_slug || profile.category_slug,
            is_agri_tourism: Boolean(changes.is_agri_tourism),
            agri_tourism_services: changes.agri_tourism_services ?? profile.agri_tourism_services,
            village: changes.village || profile.village,
            district: changes.district || profile.district,
            divisional_secretariat: changes.divisional_secretariat || profile.divisional_secretariat,
            email: changes.email ?? profile.email,
            products: changes.products ?? profile.products,
            services: changes.services ?? profile.services,
            description: changes.description || profile.description,
            external_link: changes.external_link ?? profile.external_link,
            external_link_type: changes.external_link_type ?? profile.external_link_type,
            updated_at: new Date().toISOString(),
          },
        });

        if (Array.isArray(changes.new_images) && changes.new_images.length > 0) {
          await deleteRows('profile_images', { where: { profile_id: profile.id } });
          for (let idx = 0; idx < changes.new_images.length; idx += 1) {
            await insertRow('profile_images', {
              id: crypto.randomUUID(),
              profile_id: profile.id,
              image_url: changes.new_images[idx],
              sort_order: idx,
            });
          }
        }
      }

      await updateRows('profile_edit_requests', {
        where: { id: editReq.id },
        data: {
          status: decision,
          review_note: reviewNote,
          reviewed_at: new Date().toISOString(),
          reviewed_by: req.user.id,
        },
      });

      await createNotification({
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

      await createAuditLog({
        adminId: req.user.id,
        action: `edit_request_${decision}`,
        targetType: 'profile_edit_request',
        targetId: editReq.id,
        details: { profile_id: profile.id, reviewNote },
      });
    });

    res.json({ ok: true, status: decision });
  })
);

// Reviews & Comments Moderation
router.get(
  '/comments',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.query.status || '', 20);
    const where = status && ['pending', 'approved', 'rejected', 'hidden'].includes(status) ? { status } : {};
    const rows = sortPendingFirst(
      await findMany('comments', { where, orderBy: [{ col: 'created_at', asc: false }] })
    );

    const profIds = Array.from(new Set(rows.map((c) => c.profile_id)));
    const profs = profIds.length
      ? await findMany('profiles', { select: 'id,name,business_name', inFilters: { id: profIds } })
      : [];
    const profMap = new Map(profs.map((p) => [p.id, p]));

    res.json(
      rows.map((c) => {
        const p = profMap.get(c.profile_id);
        return {
          ...c,
          profile_name: p?.name || '',
          profile_business_name: p?.business_name || '',
        };
      })
    );
  })
);

router.patch(
  '/comments/:id/status',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.body?.status, 20);
    const moderationNote = cleanText(req.body?.moderationNote || req.body?.reason || '', 400);
    if (!['approved', 'rejected', 'hidden', 'pending'].includes(status)) {
      return res.status(400).json({ error: 'Invalid review status.' });
    }
    const comment = await findOne('comments', { where: { id: req.params.id } });
    if (!comment) return res.status(404).json({ error: 'Review not found.' });

    await withTransaction(async () => {
      await updateRows('comments', {
        where: { id: comment.id },
        data: {
          status,
          moderation_note: status === 'rejected' ? moderationNote : '',
          reviewed_at: new Date().toISOString(),
          reviewed_by: req.user.id,
        },
      });

      if (status === 'approved' || status === 'rejected') {
        await createNotification({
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

      await createAuditLog({
        adminId: req.user.id,
        action: `review_${status}`,
        targetType: 'comment',
        targetId: comment.id,
        details: { visitor_name: comment.visitor_name, rating: comment.rating, profile_id: comment.profile_id },
      });
    });
    res.json({ ok: true, status });
  })
);

router.delete(
  '/comments/:id',
  asyncHandler(async (req, res) => {
    const comment = await findOne('comments', { where: { id: req.params.id } });
    if (!comment) return res.status(404).json({ error: 'Review not found.' });
    await withTransaction(async () => {
      await deleteRows('comments', { where: { id: comment.id } });
      await createAuditLog({
        adminId: req.user.id,
        action: 'review_deleted',
        targetType: 'comment',
        targetId: comment.id,
        details: { visitor_name: comment.visitor_name, rating: comment.rating, profile_id: comment.profile_id },
      });
    });
    res.json({ ok: true });
  })
);

// Orders
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.query.status || '', 20);
    const where =
      status && ['pending', 'accepted', 'processing', 'completed', 'cancelled'].includes(status)
        ? { status }
        : {};
    const rows = await findMany('orders', { where, orderBy: [{ col: 'created_at', asc: false }] });
    const profIds = Array.from(new Set(rows.map((o) => o.profile_id)));
    const profs = profIds.length
      ? await findMany('profiles', { select: 'id,name,business_name,phone', inFilters: { id: profIds } })
      : [];
    const profMap = new Map(profs.map((p) => [p.id, p]));

    res.json(
      rows.map((o) => {
        const p = profMap.get(o.profile_id);
        return {
          ...o,
          profile_name: p?.name || '',
          profile_business_name: p?.business_name || '',
          profile_phone: p?.phone || '',
        };
      })
    );
  })
);

router.patch(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.body?.status, 20);
    if (!['pending', 'accepted', 'processing', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }
    const order = await findOne('orders', { where: { id: req.params.id } });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    await withTransaction(async () => {
      await updateRows('orders', {
        where: { id: order.id },
        data: { status, updated_at: new Date().toISOString() },
      });
      await createNotification({
        recipientRole: 'producer',
        recipientProfileId: order.profile_id,
        type: 'order_status_updated',
        title: `Order ${order.order_code} Updated`,
        message: `Administrator set order ${order.order_code} status to ${status}.`,
        relatedType: 'order',
        relatedId: order.id,
      });
      await createAuditLog({
        adminId: req.user.id,
        action: `order_${status}`,
        targetType: 'order',
        targetId: order.id,
        details: { order_code: order.order_code },
      });
    });
    res.json({ ok: true, status });
  })
);

// Messages & Inquiries
router.get(
  '/messages',
  asyncHandler(async (_req, res) => {
    const rows = await findMany('messages', { orderBy: [{ col: 'created_at', asc: false }] });
    const profIds = Array.from(new Set(rows.map((m) => m.profile_id).filter(Boolean)));
    const profs = profIds.length
      ? await findMany('profiles', { select: 'id,name,business_name', inFilters: { id: profIds } })
      : [];
    const profMap = new Map(profs.map((p) => [p.id, p]));

    res.json(
      rows.map((m) => {
        const p = m.profile_id ? profMap.get(m.profile_id) : null;
        return {
          ...m,
          profile_name: p?.name || '',
          profile_business_name: p?.business_name || '',
        };
      })
    );
  })
);

router.patch(
  '/messages/:id/status',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.body?.status, 20);
    if (!['unread', 'read', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid message status.' });
    }
    const msg = await findOne('messages', { where: { id: req.params.id }, select: 'id' });
    if (!msg) return res.status(404).json({ error: 'Message not found.' });
    await updateRows('messages', { where: { id: msg.id }, data: { status } });
    res.json({ ok: true, status });
  })
);

router.delete(
  '/messages/:id',
  asyncHandler(async (req, res) => {
    await deleteRows('messages', { where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

// Announcements CRUD
router.get(
  '/announcements',
  asyncHandler(async (_req, res) => {
    res.json(await findMany('announcements', { orderBy: [{ col: 'created_at', asc: false }] }));
  })
);

router.post(
  '/announcements',
  asyncHandler(async (req, res) => {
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
    await withTransaction(async () => {
      await insertRow('announcements', { id, title, category, content, media_url: mediaUrl, status });
      await createAuditLog({
        adminId: req.user.id,
        action: status === 'published' ? 'announcement_published' : 'announcement_created',
        targetType: 'announcement',
        targetId: id,
        details: { title, category, status },
      });
    });

    res.status(201).json(await findOne('announcements', { where: { id } }));
  })
);

router.put(
  '/announcements/:id',
  asyncHandler(async (req, res) => {
    const existing = await findOne('announcements', { where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Announcement not found.' });

    const title = cleanText(req.body?.title ?? existing.title, 180);
    const category = cleanText(req.body?.category ?? existing.category, 60);
    const content = cleanText(req.body?.content ?? existing.content, 4000);
    const mediaUrl = cleanText(req.body?.media_url ?? existing.media_url, 300);

    if (!title || !content) return res.status(400).json({ error: 'Title and content are required.' });

    await updateRows('announcements', {
      where: { id: existing.id },
      data: { title, category, content, media_url: mediaUrl, updated_at: new Date().toISOString() },
    });
    res.json(await findOne('announcements', { where: { id: existing.id } }));
  })
);

router.patch(
  '/announcements/:id/status',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.body?.status, 20);
    if (!['draft', 'published', 'unpublished'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const existing = await findOne('announcements', { where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Announcement not found.' });

    await withTransaction(async () => {
      await updateRows('announcements', {
        where: { id: existing.id },
        data: { status, updated_at: new Date().toISOString() },
      });
      await createAuditLog({
        adminId: req.user.id,
        action: `announcement_${status}`,
        targetType: 'announcement',
        targetId: existing.id,
        details: { title: existing.title },
      });
    });
    res.json({ ok: true, status });
  })
);

router.delete(
  '/announcements/:id',
  asyncHandler(async (req, res) => {
    const existing = await findOne('announcements', { where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Announcement not found.' });
    await withTransaction(async () => {
      await deleteRows('announcements', { where: { id: existing.id } });
      await createAuditLog({
        adminId: req.user.id,
        action: 'announcement_deleted',
        targetType: 'announcement',
        targetId: existing.id,
        details: { title: existing.title },
      });
    });
    res.json({ ok: true });
  })
);

// Video Advertisements CRUD
router.get(
  '/advertisements',
  asyncHandler(async (_req, res) => {
    res.json(await findMany('advertisements', { orderBy: [{ col: 'created_at', asc: false }] }));
  })
);

router.post(
  '/advertisements',
  asyncHandler(async (req, res) => {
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
    await withTransaction(async () => {
      await insertRow('advertisements', {
        id,
        title,
        category,
        video_url: linkCheck.url,
        description,
        status,
      });
      await createAuditLog({
        adminId: req.user.id,
        action: status === 'published' ? 'advertisement_published' : 'advertisement_created',
        targetType: 'advertisement',
        targetId: id,
        details: { title },
      });
    });

    res.status(201).json(await findOne('advertisements', { where: { id } }));
  })
);

router.put(
  '/advertisements/:id',
  asyncHandler(async (req, res) => {
    const existing = await findOne('advertisements', { where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });

    const title = cleanText(req.body?.title ?? existing.title, 180);
    const category = cleanText(req.body?.category ?? existing.category, 60);
    const videoUrl = cleanText(req.body?.video_url ?? existing.video_url, 400);
    const description = cleanText(req.body?.description ?? existing.description, 1500);

    const linkCheck = sanitizeExternalLink(videoUrl);
    if (!title || !linkCheck.valid) return res.status(400).json({ error: 'Valid title and video URL required.' });

    await updateRows('advertisements', {
      where: { id: existing.id },
      data: {
        title,
        category,
        video_url: linkCheck.url,
        description,
        updated_at: new Date().toISOString(),
      },
    });
    res.json(await findOne('advertisements', { where: { id: existing.id } }));
  })
);

router.patch(
  '/advertisements/:id/status',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.body?.status, 20);
    if (!['draft', 'published', 'unpublished'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const existing = await findOne('advertisements', { where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });

    await withTransaction(async () => {
      await updateRows('advertisements', {
        where: { id: existing.id },
        data: { status, updated_at: new Date().toISOString() },
      });
      await createAuditLog({
        adminId: req.user.id,
        action: `advertisement_${status}`,
        targetType: 'advertisement',
        targetId: existing.id,
        details: { title: existing.title },
      });
    });
    res.json({ ok: true, status });
  })
);

router.delete(
  '/advertisements/:id',
  asyncHandler(async (req, res) => {
    const existing = await findOne('advertisements', { where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Advertisement not found.' });
    await withTransaction(async () => {
      await deleteRows('advertisements', { where: { id: existing.id } });
      await createAuditLog({
        adminId: req.user.id,
        action: 'advertisement_deleted',
        targetType: 'advertisement',
        targetId: existing.id,
        details: { title: existing.title },
      });
    });
    res.json({ ok: true });
  })
);

// Expandable Categories Management
router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    res.json(
      await findMany('categories', {
        orderBy: [
          { col: 'sort_order', asc: true },
          { col: 'name_en', asc: true },
        ],
      })
    );
  })
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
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

    const exists = await findOne('categories', { where: { slug }, select: 'id' });
    if (exists) return res.status(409).json({ error: 'A category with this slug already exists.' });

    const maxCat = await findOne('categories', {
      select: 'sort_order',
      orderBy: [{ col: 'sort_order', asc: false }],
    });
    const maxSort = Number(maxCat?.sort_order || 0);
    const id = crypto.randomUUID();
    await insertRow('categories', {
      id,
      slug,
      name_en: nameEn,
      name_si: nameSi,
      name_ta: nameTa,
      description_en: descriptionEn,
      description_si: descriptionSi,
      description_ta: descriptionTa,
      icon,
      sort_order: maxSort + 1,
      is_active: true,
    });

    await createAuditLog({
      adminId: req.user.id,
      action: 'category_created',
      targetType: 'category',
      targetId: id,
      details: { slug, nameEn },
    });

    res.status(201).json(await findOne('categories', { where: { id } }));
  })
);

router.patch(
  '/categories/:id/toggle',
  asyncHandler(async (req, res) => {
    const cat = await findOne('categories', { where: { id: req.params.id } });
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    const nextActive = !Boolean(cat.is_active);
    await updateRows('categories', { where: { id: cat.id }, data: { is_active: nextActive } });
    res.json({ ok: true, is_active: nextActive });
  })
);

// Users Management (Never expose password_hash!)
router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const [users, profRows] = await Promise.all([
      findMany('users', {
        select: 'id,name,email,phone,role,is_active,phone_verified,created_at',
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('profiles', { select: 'user_id', notNull: ['user_id'] }),
    ]);

    const profileCountMap = new Map();
    for (const p of profRows) {
      profileCountMap.set(p.user_id, (profileCountMap.get(p.user_id) || 0) + 1);
    }

    res.json(
      users.map((u) => ({
        ...u,
        profile_count: profileCountMap.get(u.id) || 0,
      }))
    );
  })
);

router.patch(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const target = await findOne('users', {
      where: { id: req.params.id },
      select: 'id,role,is_active,name',
    });
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot deactivate your own active administrator account.' });
    }
    const nextActive =
      req.body?.is_active !== undefined ? Boolean(req.body.is_active) : !Boolean(target.is_active);
    await updateRows('users', {
      where: { id: target.id },
      data: { is_active: nextActive, updated_at: new Date().toISOString() },
    });
    await createAuditLog({
      adminId: req.user.id,
      action: nextActive ? 'user_activated' : 'user_deactivated',
      targetType: 'user',
      targetId: target.id,
      details: { name: target.name },
    });
    res.json({ ok: true, is_active: nextActive });
  })
);

// Notifications Center
router.get(
  '/notifications',
  asyncHandler(async (_req, res) => {
    const rows = await findMany('notifications', {
      where: { recipient_role: 'admin' },
      orderBy: [{ col: 'created_at', asc: false }],
      limit: 120,
    });
    res.json(rows);
  })
);

router.patch(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    await updateRows('notifications', {
      where: { id: req.params.id, recipient_role: 'admin' },
      data: { is_read: true },
    });
    res.json({ ok: true });
  })
);

router.post(
  '/notifications/read-all',
  asyncHandler(async (_req, res) => {
    await updateRows('notifications', {
      where: { recipient_role: 'admin' },
      data: { is_read: true },
    });
    res.json({ ok: true });
  })
);

// Products Management & Moderation
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.query.status || '', 20);
    const where = status && ['pending', 'approved', 'rejected', 'hidden'].includes(status) ? { status } : {};
    const rows = sortPendingFirst(
      await findMany('products', { where, orderBy: [{ col: 'created_at', asc: false }] })
    );
    res.json(await hydrateProducts(rows));
  })
);

router.patch(
  '/products/:id/status',
  asyncHandler(async (req, res) => {
    const nextStatus = cleanText(req.body?.status, 20);
    const reason = cleanText(req.body?.reason || '', 400);

    if (!['approved', 'rejected', 'hidden', 'pending'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid product status.' });
    }

    const product = await findOne('products', { where: { id: req.params.id } });
    if (!product) return res.status(404).json({ error: 'Product not found.' });

    const now = new Date().toISOString();
    await withTransaction(async () => {
      await updateRows('products', {
        where: { id: product.id },
        data: {
          status: nextStatus,
          rejection_reason: nextStatus === 'rejected' ? reason : '',
          reviewed_at: now,
          reviewed_by: req.user.id,
          updated_at: now,
        },
      });

      await createNotification({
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

      await createAuditLog({
        adminId: req.user.id,
        action: `product_${nextStatus}`,
        targetType: 'product',
        targetId: product.id,
        details: { name: product.name, profile_id: product.profile_id, reason },
      });
    });

    res.json({ ok: true, status: nextStatus });
  })
);

router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await findOne('products', { where: { id: req.params.id } });
    if (!product) return res.status(404).json({ error: 'Product not found.' });

    const images = await findMany('product_images', {
      select: 'image_url',
      where: { product_id: product.id },
    });

    await withTransaction(async () => {
      await deleteRows('products', { where: { id: product.id } });
      await createAuditLog({
        adminId: req.user.id,
        action: 'product_deleted',
        targetType: 'product',
        targetId: product.id,
        details: { name: product.name, profile_id: product.profile_id },
      });
    });

    for (const img of images) {
      await deleteStoredUploadIfLocal(img.image_url);
    }

    res.json({ ok: true });
  })
);

// Approved Product Edit Requests Review (Non-destructive edits)
router.get(
  '/product-edit-requests',
  asyncHandler(async (req, res) => {
    const status = cleanText(req.query.status || '', 20);
    const where = status && ['pending', 'approved', 'rejected'].includes(status) ? { status } : {};
    const rows = sortPendingFirst(
      await findMany('product_edit_requests', { where, orderBy: [{ col: 'created_at', asc: false }] })
    );

    const productIds = Array.from(new Set(rows.map((r) => r.product_id)));
    const profileIds = Array.from(new Set(rows.map((r) => r.profile_id)));
    const [products, profiles] = await Promise.all([
      productIds.length ? findMany('products', { select: 'id,name', inFilters: { id: productIds } }) : [],
      profileIds.length
        ? findMany('profiles', { select: 'id,name,business_name', inFilters: { id: profileIds } })
        : [],
    ]);
    const prodMap = new Map(products.map((pr) => [pr.id, pr]));
    const profMap = new Map(profiles.map((p) => [p.id, p]));

    res.json(
      rows.map((r) => {
        const pr = prodMap.get(r.product_id);
        const p = profMap.get(r.profile_id);
        return {
          ...r,
          current_product_name: pr?.name || '',
          profile_name: p?.name || '',
          profile_business_name: p?.business_name || '',
          requested_changes: fromJsonCol(r.requested_changes, {}),
          previous_snapshot: fromJsonCol(r.previous_snapshot, {}),
        };
      })
    );
  })
);

router.patch(
  '/product-edit-requests/:id/review',
  asyncHandler(async (req, res) => {
    const decision = cleanText(req.body?.decision, 20);
    const reviewNote = cleanText(req.body?.reviewNote || '', 400);

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: 'Decision must be approved or rejected.' });
    }

    const editReq = await findOne('product_edit_requests', { where: { id: req.params.id } });
    if (!editReq) return res.status(404).json({ error: 'Product edit request not found.' });
    if (editReq.status !== 'pending') {
      return res.status(400).json({ error: 'This product edit request has already been reviewed.' });
    }

    const product = await findOne('products', { where: { id: editReq.product_id } });
    if (!product) return res.status(404).json({ error: 'Associated product no longer exists.' });

    const changes = fromJsonCol(editReq.requested_changes, {});
    const currentImages = (
      await findMany('product_images', { select: 'image_url', where: { product_id: product.id } })
    ).map((i) => i.image_url);

    if (decision === 'approved') {
      const siblingProducts = await findMany('products', {
        where: { profile_id: product.profile_id },
        select: 'id,name',
      });
      const targetNorm = String(changes.name || product.name).trim().toLowerCase();
      if (siblingProducts.some((p) => p.id !== product.id && String(p.name || '').trim().toLowerCase() === targetNorm)) {
        return res.status(409).json({ error: 'Another product under this profile already uses that name.' });
      }
    }

    const now = new Date().toISOString();
    await withTransaction(async () => {
      if (decision === 'approved') {
        await updateRows('products', {
          where: { id: product.id },
          data: {
            category_slug: changes.category_slug || product.category_slug,
            name: changes.name || product.name,
            description: changes.description || product.description,
            price: changes.price ?? product.price,
            unit: changes.unit || product.unit,
            available_quantity: changes.available_quantity || product.available_quantity,
            quantity_unit: changes.quantity_unit || changes.unit || product.quantity_unit || product.unit,
            cultivation_type: changes.cultivation_type || product.cultivation_type,
            contact_order_info: changes.contact_order_info ?? product.contact_order_info,
            reviewed_at: now,
            reviewed_by: req.user.id,
            updated_at: now,
          },
        });

        if (Array.isArray(changes.images)) {
          await deleteRows('product_images', { where: { product_id: product.id } });
          const sliced = changes.images.slice(0, 3);
          for (let idx = 0; idx < sliced.length; idx += 1) {
            await insertRow('product_images', {
              id: crypto.randomUUID(),
              product_id: product.id,
              image_url: sliced[idx],
              sort_order: idx,
            });
          }
        }
      }

      await updateRows('product_edit_requests', {
        where: { id: editReq.id },
        data: {
          status: decision,
          review_note: reviewNote,
          reviewed_at: now,
          reviewed_by: req.user.id,
        },
      });

      await createNotification({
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

      await createAuditLog({
        adminId: req.user.id,
        action: `product_edit_${decision}`,
        targetType: 'product_edit_request',
        targetId: editReq.id,
        details: { product_id: product.id, reviewNote },
      });
    });

    if (decision === 'approved' && Array.isArray(changes.images)) {
      for (const oldUrl of currentImages) {
        if (!changes.images.includes(oldUrl)) {
          await deleteStoredUploadIfLocal(oldUrl);
        }
      }
    } else if (decision === 'rejected' && Array.isArray(changes.new_uploaded_urls)) {
      for (const unusedUrl of changes.new_uploaded_urls) {
        await deleteStoredUploadIfLocal(unusedUrl);
      }
    }

    res.json({ ok: true, status: decision });
  })
);

// Audit Logs / Activity History
router.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await findMany('audit_logs', {
      orderBy: [{ col: 'created_at', asc: false }],
      limit: 200,
    });
    const adminIds = Array.from(new Set(logs.map((l) => l.admin_id).filter(Boolean)));
    const admins = adminIds.length
      ? await findMany('users', { select: 'id,name,email', inFilters: { id: adminIds } })
      : [];
    const adminMap = new Map(admins.map((u) => [u.id, u]));

    res.json(
      logs.map((l) => {
        const u = l.admin_id ? adminMap.get(l.admin_id) : null;
        return {
          ...l,
          admin_name: u?.name || null,
          admin_email: u?.email || null,
          details: fromJsonCol(l.details, {}),
        };
      })
    );
  })
);

export default router;
