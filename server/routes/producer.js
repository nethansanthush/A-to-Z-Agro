import express from 'express';
import crypto from 'node:crypto';
import {
  findMany,
  findOne,
  insertRow,
  updateRows,
  deleteRows,
  withTransaction,
  createNotification,
  fromJsonCol,
} from '../db.js';
import {
  cleanText,
  isValidEmail,
  normalizePhone,
  sanitizeExternalLink,
} from '../security.js';
import { requireProducerOrAdmin } from '../middleware/auth.js';
import { consumeVerificationToken } from '../otpService.js';
import { hydrateProfiles } from '../helpers/profileHelpers.js';
import {
  hydrateProducts,
  hydrateSingleProduct,
  getOwnedProfilesForUser,
  userOwnsProfile,
  deleteStoredUploadIfLocal,
} from '../helpers/productHelpers.js';
import {
  uploadProfilePhotos,
  validateUploadedImages,
  persistUploadedImages,
  cleanupStoredUrls,
} from '../middleware/upload.js';

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const VALID_ORDER_STATUSES = new Set(['pending', 'accepted', 'processing', 'completed', 'cancelled']);
const VALID_CULTIVATION_TYPES = new Set(['organic', 'natural', 'conventional']);

// Submit a Profile Edit Request (Requires verified phone OTP token — NEVER overwrites live profile)
router.post('/profiles/:id/edit-requests', (req, res) => {
  uploadProfilePhotos(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Image upload failed.' });
    }

    const files = req.files || [];
    const validation = validateUploadedImages(files);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    let uploadedUrls = [];
    try {
      const profile = await findOne('profiles', { where: { id: req.params.id } });
      if (!profile) {
        return res.status(404).json({ error: 'Profile not found.' });
      }

      const phoneVerificationToken = cleanText(req.body?.phoneVerificationToken || '', 200);
      const tokenValid = await consumeVerificationToken({
        token: phoneVerificationToken,
        expectedPhone: profile.phone,
        purpose: 'profile_edit',
      });

      if (!tokenValid) {
        return res.status(403).json({
          error: 'Phone OTP verification is required before submitting profile changes.',
        });
      }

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
      const email = cleanText(req.body?.email ?? profile.email, 150).toLowerCase();
      const products = cleanText(req.body?.products ?? profile.products, 600);
      const services = cleanText(req.body?.services ?? profile.services, 600);
      const description = cleanText(req.body?.description ?? profile.description, 2500);
      const isAgriTourism =
        req.body?.is_agri_tourism !== undefined
          ? req.body.is_agri_tourism === 'true' || req.body.is_agri_tourism === true || req.body.is_agri_tourism === '1'
          : Boolean(profile.is_agri_tourism);
      const agriTourismServices = cleanText(
        req.body?.agri_tourism_services ?? profile.agri_tourism_services,
        600
      );
      const externalLinkRaw = cleanText(req.body?.external_link ?? profile.external_link, 300);

      if (!name || !village || !district || !divisionalSecretariat || !description) {
        return res.status(400).json({ error: 'Required profile fields cannot be empty.' });
      }
      if (!['farmer', 'entrepreneur', 'organization'].includes(profileType)) {
        return res.status(400).json({ error: 'Invalid profile type.' });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Invalid email address.' });
      }
      const linkCheck = sanitizeExternalLink(externalLinkRaw);
      if (!linkCheck.valid) {
        return res.status(400).json({ error: linkCheck.error });
      }

      const previousImages = (
        await findMany('profile_images', {
          select: 'image_url',
          where: { profile_id: profile.id },
          orderBy: [{ col: 'sort_order', asc: true }],
        })
      ).map((r) => r.image_url);

      uploadedUrls = await persistUploadedImages(validation.items, 'profiles');

      const previousSnapshot = {
        profile_type: profile.profile_type,
        name: profile.name,
        business_name: profile.business_name,
        category_slug: profile.category_slug,
        is_agri_tourism: Boolean(profile.is_agri_tourism),
        agri_tourism_services: profile.agri_tourism_services,
        village: profile.village,
        district: profile.district,
        divisional_secretariat: profile.divisional_secretariat,
        email: profile.email,
        products: profile.products,
        services: profile.services,
        description: profile.description,
        external_link: profile.external_link,
        external_link_type: profile.external_link_type,
        images: previousImages,
      };

      const requestedChanges = {
        profile_type: profileType,
        name,
        business_name: businessName,
        category_slug: categorySlug,
        is_agri_tourism: isAgriTourism,
        agri_tourism_services: agriTourismServices,
        village,
        district,
        divisional_secretariat: divisionalSecretariat,
        email,
        products,
        services,
        description,
        external_link: linkCheck.url,
        external_link_type: linkCheck.type,
        ...(uploadedUrls.length > 0 ? { new_images: uploadedUrls } : {}),
      };

      const requestId = crypto.randomUUID();
      await withTransaction(async () => {
        await insertRow('profile_edit_requests', {
          id: requestId,
          profile_id: profile.id,
          requested_changes: requestedChanges,
          previous_snapshot: previousSnapshot,
          verified_phone: normalizePhone(profile.phone),
          status: 'pending',
        });

        await createNotification({
          recipientRole: 'admin',
          type: 'profile_edit_request',
          title: 'Profile Edit Request Pending Review',
          message: `${profile.business_name || profile.name} submitted verified profile changes awaiting approval.`,
          relatedType: 'edit_request',
          relatedId: requestId,
        });
      });

      res.status(201).json({
        ok: true,
        editRequestId: requestId,
        status: 'pending',
        message:
          'Your edit request has been submitted for administrator approval. Your current live profile remains unchanged until approved.',
      });
    } catch (err) {
      await cleanupStoredUrls(uploadedUrls);
      console.error('Edit request error:', err);
      res.status(500).json({ error: 'Unable to submit profile edit request.' });
    }
  });
});

// Producer Portal Dashboard (Authenticated Producer)
router.get(
  '/producer/dashboard',
  requireProducerOrAdmin,
  asyncHandler(async (req, res) => {
    const rawProfiles = await getOwnedProfilesForUser(req.user);
    const profiles = await hydrateProfiles(rawProfiles);
    const profileIds = profiles.map((p) => p.id);

    if (!profileIds.length) {
      return res.json({
        profiles: [],
        products: [],
        productEditRequests: [],
        orders: [],
        messages: [],
        editRequests: [],
        notifications: [],
        updateHistory: [],
      });
    }

    const profMap = new Map(profiles.map((p) => [p.id, p]));

    const [
      productRows,
      rawProductEdits,
      rawOrders,
      rawMessages,
      rawEditRequests,
      notifications,
      updateHistory,
    ] = await Promise.all([
      findMany('products', {
        inFilters: { profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('product_edit_requests', {
        inFilters: { profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('orders', {
        inFilters: { profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('messages', {
        inFilters: { profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('profile_edit_requests', {
        inFilters: { profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('notifications', {
        where: { recipient_role: 'producer' },
        inFilters: { recipient_profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
        limit: 60,
      }),
      findMany('profile_update_history', {
        inFilters: { profile_id: profileIds },
        orderBy: [{ col: 'created_at', asc: false }],
        limit: 30,
      }),
    ]);

    const productMap = new Map(productRows.map((pr) => [pr.id, pr]));
    const productEditRequests = rawProductEdits.map((r) => ({
      ...r,
      current_product_name: productMap.get(r.product_id)?.name || '',
      requested_changes: fromJsonCol(r.requested_changes, {}),
      previous_snapshot: fromJsonCol(r.previous_snapshot, {}),
    }));

    const orders = rawOrders.map((o) => {
      const p = profMap.get(o.profile_id);
      return {
        ...o,
        profile_name: p?.name || '',
        profile_business_name: p?.business_name || '',
      };
    });

    const messages = rawMessages.map((m) => {
      const p = m.profile_id ? profMap.get(m.profile_id) : null;
      return {
        ...m,
        profile_name: p?.name || '',
        profile_business_name: p?.business_name || '',
      };
    });

    const editRequests = rawEditRequests.map((r) => ({
      ...r,
      requested_changes:
        typeof r.requested_changes === 'string'
          ? r.requested_changes
          : JSON.stringify(r.requested_changes || {}),
      previous_snapshot:
        typeof r.previous_snapshot === 'string'
          ? r.previous_snapshot
          : JSON.stringify(r.previous_snapshot || {}),
    }));

    res.json({
      profiles,
      products: await hydrateProducts(productRows),
      productEditRequests,
      orders,
      messages,
      editRequests,
      notifications,
      updateHistory,
    });
  })
);

// Producer "My Products" CRUD (Strictly scoped to the authenticated producer's own approved profile)
router.get(
  '/producer/products',
  requireProducerOrAdmin,
  asyncHandler(async (req, res) => {
    const owned = await getOwnedProfilesForUser(req.user);
    if (!owned.length) return res.json([]);
    const rows = await findMany('products', {
      inFilters: { profile_id: owned.map((p) => p.id) },
      orderBy: [{ col: 'created_at', asc: false }],
    });
    res.json(await hydrateProducts(rows));
  })
);

router.post('/producer/products', requireProducerOrAdmin, (req, res) => {
  uploadProfilePhotos(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Product image upload failed.' });
    }
    const files = req.files || [];
    const validation = validateUploadedImages(files);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    let uploadedUrls = [];
    try {
      const owned = await getOwnedProfilesForUser(req.user);
      if (!owned.length) {
        return res.status(403).json({ error: 'No farmer or business profile is linked to your account.' });
      }

      const requestedProfileId = cleanText(req.body?.profile_id || '', 80);
      const targetProfile = requestedProfileId
        ? owned.find((p) => p.id === requestedProfileId)
        : owned.find((p) => p.status === 'approved') || owned[0];

      if (!targetProfile) {
        return res.status(403).json({ error: 'Forbidden: You can only add products to your own profile.' });
      }
      if (targetProfile.status !== 'approved') {
        return res.status(403).json({
          error: 'Your farmer/business profile must be approved by an administrator before adding products.',
        });
      }

      const name = cleanText(req.body?.name, 140);
      const categorySlug = cleanText(req.body?.category_slug, 80);
      const description = cleanText(req.body?.description, 2500);
      const priceNum = Number(req.body?.price);
      const unit = cleanText(req.body?.unit, 40);
      const availableQuantity = cleanText(req.body?.available_quantity, 60);
      const quantityUnit = cleanText(req.body?.quantity_unit || unit, 40);
      const cultivationType = cleanText(req.body?.cultivation_type || 'natural', 30).toLowerCase();
      const contactOrderInfo = cleanText(req.body?.contact_order_info || '', 500);

      if (!name || !categorySlug || !description || !unit || !availableQuantity) {
        return res.status(400).json({
          error: 'Product name, category, description, price unit, and available quantity are required.',
        });
      }
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        return res.status(400).json({ error: 'Please provide a valid non-negative price.' });
      }
      if (!VALID_CULTIVATION_TYPES.has(cultivationType)) {
        return res.status(400).json({ error: 'Invalid Organic/Natural status.' });
      }

      const categoryExists = await findOne('categories', {
        where: { slug: categorySlug, is_active: true },
        select: 'slug',
      });
      if (!categoryExists) {
        return res.status(400).json({ error: 'Please select a valid active category.' });
      }

      const existingProducts = await findMany('products', {
        where: { profile_id: targetProfile.id },
        select: 'id,name',
      });
      const normName = name.trim().toLowerCase();
      if (existingProducts.some((p) => String(p.name || '').trim().toLowerCase() === normName)) {
        return res.status(409).json({
          error: 'You already have a product with this name. Please edit the existing product instead.',
        });
      }

      uploadedUrls = await persistUploadedImages(validation.items, 'products');
      const productId = crypto.randomUUID();

      await withTransaction(async () => {
        await insertRow('products', {
          id: productId,
          profile_id: targetProfile.id,
          category_slug: categorySlug,
          name,
          description,
          price: priceNum,
          currency: 'LKR',
          unit,
          available_quantity: availableQuantity,
          quantity_unit: quantityUnit,
          cultivation_type: cultivationType,
          contact_order_info: contactOrderInfo,
          status: 'pending',
        });

        for (let idx = 0; idx < uploadedUrls.length; idx += 1) {
          await insertRow('product_images', {
            id: crypto.randomUUID(),
            product_id: productId,
            image_url: uploadedUrls[idx],
            sort_order: idx,
          });
        }

        await createNotification({
          recipientRole: 'admin',
          type: 'new_product',
          title: 'New Product Pending Approval',
          message: `${targetProfile.business_name || targetProfile.name} added "${name}" (${priceNum} LKR / ${unit}) awaiting review.`,
          relatedType: 'product',
          relatedId: productId,
        });
      });

      res.status(201).json({
        ok: true,
        product: await hydrateSingleProduct(productId),
        message: 'Product saved with Pending Approval status. An administrator will review it shortly.',
      });
    } catch (err) {
      await cleanupStoredUrls(uploadedUrls);
      console.error('Create product error:', err);
      res.status(500).json({ error: 'Unable to save product.' });
    }
  });
});

router.put('/producer/products/:id', requireProducerOrAdmin, (req, res) => {
  uploadProfilePhotos(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Product image upload failed.' });
    }
    const files = req.files || [];
    const validation = validateUploadedImages(files);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    let uploadedUrls = [];
    try {
      const existing = await findOne('products', { where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      const ownerProfile = await findOne('profiles', { where: { id: existing.profile_id } });
      if (!ownerProfile || !userOwnsProfile(req.user, ownerProfile)) {
        return res.status(403).json({ error: 'Forbidden: You can only edit your own products.' });
      }

      const name = cleanText(req.body?.name ?? existing.name, 140);
      const categorySlug = cleanText(req.body?.category_slug ?? existing.category_slug, 80);
      const description = cleanText(req.body?.description ?? existing.description, 2500);
      const priceNum = req.body?.price !== undefined ? Number(req.body.price) : Number(existing.price);
      const unit = cleanText(req.body?.unit ?? existing.unit, 40);
      const availableQuantity = cleanText(req.body?.available_quantity ?? existing.available_quantity, 60);
      const quantityUnit = cleanText(
        req.body?.quantity_unit ?? (existing.quantity_unit || unit),
        40
      );
      const cultivationType = cleanText(
        req.body?.cultivation_type ?? existing.cultivation_type,
        30
      ).toLowerCase();
      const contactOrderInfo = cleanText(
        req.body?.contact_order_info ?? existing.contact_order_info,
        500
      );

      if (!name || !categorySlug || !description || !unit || !availableQuantity) {
        return res.status(400).json({ error: 'Required product fields cannot be empty.' });
      }
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        return res.status(400).json({ error: 'Please provide a valid non-negative price.' });
      }
      if (!VALID_CULTIVATION_TYPES.has(cultivationType)) {
        return res.status(400).json({ error: 'Invalid Organic/Natural status.' });
      }

      const categoryExists = await findOne('categories', {
        where: { slug: categorySlug, is_active: true },
        select: 'slug',
      });
      if (!categoryExists) {
        return res.status(400).json({ error: 'Invalid category.' });
      }

      const profileProducts = await findMany('products', {
        where: { profile_id: existing.profile_id },
        select: 'id,name',
      });
      const normName = name.trim().toLowerCase();
      if (profileProducts.some((p) => p.id !== existing.id && String(p.name || '').trim().toLowerCase() === normName)) {
        return res.status(409).json({ error: 'You already have another product with this name.' });
      }

      const currentImages = (
        await findMany('product_images', {
          select: 'image_url',
          where: { product_id: existing.id },
          orderBy: [{ col: 'sort_order', asc: true }],
        })
      ).map((i) => i.image_url);

      let retainedImages = [];
      if (req.body?.keep_images !== undefined) {
        try {
          const parsed = JSON.parse(String(req.body.keep_images));
          if (Array.isArray(parsed)) {
            const currentSet = new Set(currentImages);
            retainedImages = parsed.filter((u) => typeof u === 'string' && currentSet.has(u));
          }
        } catch {
          retainedImages = [];
        }
      } else {
        retainedImages = currentImages;
      }

      uploadedUrls = await persistUploadedImages(validation.items, 'products');
      const combinedImages = [...retainedImages, ...uploadedUrls].slice(0, 3);

      // Non-destructive edit workflow for ALREADY APPROVED products:
      // Keep the currently approved product live while the requested changes await admin approval.
      if (existing.status === 'approved') {
        const previousSnapshot = {
          category_slug: existing.category_slug,
          name: existing.name,
          description: existing.description,
          price: Number(existing.price),
          unit: existing.unit,
          available_quantity: existing.available_quantity,
          quantity_unit: existing.quantity_unit || existing.unit,
          cultivation_type: existing.cultivation_type,
          contact_order_info: existing.contact_order_info,
          images: currentImages,
        };

        const requestedChanges = {
          category_slug: categorySlug,
          name,
          description,
          price: priceNum,
          unit,
          available_quantity: availableQuantity,
          quantity_unit: quantityUnit,
          cultivation_type: cultivationType,
          contact_order_info: contactOrderInfo,
          images: combinedImages,
          new_uploaded_urls: uploadedUrls,
        };

        const editRequestId = crypto.randomUUID();
        await withTransaction(async () => {
          await insertRow('product_edit_requests', {
            id: editRequestId,
            product_id: existing.id,
            profile_id: existing.profile_id,
            requested_changes: requestedChanges,
            previous_snapshot: previousSnapshot,
            status: 'pending',
          });

          await createNotification({
            recipientRole: 'admin',
            type: 'product_edit_request',
            title: 'Approved Product Edit Pending Review',
            message: `${ownerProfile.business_name || ownerProfile.name} submitted updates for "${existing.name}" awaiting approval.`,
            relatedType: 'product_edit_request',
            relatedId: editRequestId,
          });
        });

        return res.json({
          ok: true,
          editPending: true,
          editRequestId,
          product: await hydrateSingleProduct(existing.id),
          message:
            'Your product changes have been submitted for administrator approval. Your currently approved version remains live until approved.',
        });
      }

      // Direct update for pending or rejected (non-public) products
      await withTransaction(async () => {
        await updateRows('products', {
          where: { id: existing.id },
          data: {
            category_slug: categorySlug,
            name,
            description,
            price: priceNum,
            unit,
            available_quantity: availableQuantity,
            quantity_unit: quantityUnit,
            cultivation_type: cultivationType,
            contact_order_info: contactOrderInfo,
            status: 'pending',
            rejection_reason: '',
            updated_at: new Date().toISOString(),
          },
        });

        await deleteRows('product_images', { where: { product_id: existing.id } });
        for (let idx = 0; idx < combinedImages.length; idx += 1) {
          await insertRow('product_images', {
            id: crypto.randomUUID(),
            product_id: existing.id,
            image_url: combinedImages[idx],
            sort_order: idx,
          });
        }

        await createNotification({
          recipientRole: 'admin',
          type: 'product_updated',
          title: 'Product Update Pending Review',
          message: `${ownerProfile.business_name || ownerProfile.name} updated "${name}" and submitted it for approval.`,
          relatedType: 'product',
          relatedId: existing.id,
        });
      });

      for (const oldUrl of currentImages) {
        if (!combinedImages.includes(oldUrl)) {
          await deleteStoredUploadIfLocal(oldUrl);
        }
      }

      res.json({
        ok: true,
        editPending: false,
        product: await hydrateSingleProduct(existing.id),
        message: 'Product updated and submitted for administrator approval.',
      });
    } catch (err) {
      await cleanupStoredUrls(uploadedUrls);
      console.error('Update product error:', err);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  });
});

router.delete(
  '/producer/products/:id',
  requireProducerOrAdmin,
  asyncHandler(async (req, res) => {
    const existing = await findOne('products', { where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const ownerProfile = await findOne('profiles', { where: { id: existing.profile_id } });
    if (!ownerProfile || !userOwnsProfile(req.user, ownerProfile)) {
      return res.status(403).json({ error: 'Forbidden: You can only delete your own products.' });
    }

    const images = await findMany('product_images', {
      select: 'image_url',
      where: { product_id: existing.id },
    });
    await deleteRows('products', { where: { id: existing.id } });
    for (const img of images) {
      await deleteStoredUploadIfLocal(img.image_url);
    }

    res.json({ ok: true });
  })
);

router.patch(
  '/producer/orders/:orderId/status',
  requireProducerOrAdmin,
  asyncHandler(async (req, res) => {
    const nextStatus = cleanText(req.body?.status, 30);
    if (!VALID_ORDER_STATUSES.has(nextStatus)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    const order = await findOne('orders', { where: { id: req.params.orderId } });
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const ownerProfile = await findOne('profiles', { where: { id: order.profile_id } });
    if (!userOwnsProfile(req.user, ownerProfile)) {
      return res.status(403).json({ error: 'You are not authorized to update this order.' });
    }

    await withTransaction(async () => {
      await updateRows('orders', {
        where: { id: order.id },
        data: { status: nextStatus, updated_at: new Date().toISOString() },
      });
      await createNotification({
        recipientRole: 'admin',
        type: 'order_status_updated',
        title: `Order ${order.order_code} → ${nextStatus.toUpperCase()}`,
        message: `${ownerProfile?.business_name || ownerProfile?.name || ''} updated order ${order.order_code} to ${nextStatus}.`,
        relatedType: 'order',
        relatedId: order.id,
      });
    });

    res.json({ ok: true, status: nextStatus });
  })
);

router.patch(
  '/producer/messages/:id/read',
  requireProducerOrAdmin,
  asyncHandler(async (req, res) => {
    const msg = await findOne('messages', { where: { id: req.params.id } });
    if (!msg) return res.status(404).json({ error: 'Message not found.' });

    const ownerProfile = msg.profile_id
      ? await findOne('profiles', { where: { id: msg.profile_id } })
      : null;
    if (!userOwnsProfile(req.user, ownerProfile) && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    await updateRows('messages', { where: { id: msg.id }, data: { status: 'read' } });
    res.json({ ok: true });
  })
);

router.post(
  '/producer/notifications/read-all',
  requireProducerOrAdmin,
  asyncHandler(async (req, res) => {
    const profiles = await getOwnedProfilesForUser(req.user);
    if (profiles.length) {
      await updateRows('notifications', {
        where: { recipient_role: 'producer' },
        inFilters: { recipient_profile_id: profiles.map((p) => p.id) },
        data: { is_read: true },
      });
    }
    res.json({ ok: true });
  })
);

export default router;
