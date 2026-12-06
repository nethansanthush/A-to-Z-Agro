import express from 'express';
import crypto from 'node:crypto';
import {
  queryAll,
  queryOne,
  execute,
  withTransaction,
  createNotification,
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
import { uploadProfilePhotos, validateUploadedImages, cleanupFiles } from '../middleware/upload.js';

const router = express.Router();
const VALID_ORDER_STATUSES = new Set(['pending', 'accepted', 'processing', 'completed', 'cancelled']);
const VALID_CULTIVATION_TYPES = new Set(['organic', 'natural', 'conventional']);

// Submit a Profile Edit Request (Requires verified phone OTP token — NEVER overwrites live profile)
router.post('/profiles/:id/edit-requests', (req, res) => {
  uploadProfilePhotos(req, res, (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Image upload failed.' });
    }

    const files = req.files || [];
    const validation = validateUploadedImages(files);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const profile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [req.params.id]);
      if (!profile) {
        cleanupFiles(files);
        return res.status(404).json({ error: 'Profile not found.' });
      }

      const phoneVerificationToken = cleanText(req.body?.phoneVerificationToken || '', 200);
      const tokenValid = consumeVerificationToken({
        token: phoneVerificationToken,
        expectedPhone: profile.phone,
        purpose: 'profile_edit',
      });

      if (!tokenValid) {
        cleanupFiles(files);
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
        cleanupFiles(files);
        return res.status(400).json({ error: 'Required profile fields cannot be empty.' });
      }
      if (!['farmer', 'entrepreneur', 'organization'].includes(profileType)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Invalid profile type.' });
      }
      if (!isValidEmail(email)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Invalid email address.' });
      }
      const linkCheck = sanitizeExternalLink(externalLinkRaw);
      if (!linkCheck.valid) {
        cleanupFiles(files);
        return res.status(400).json({ error: linkCheck.error });
      }

      const previousImages = queryAll(
        `SELECT image_url FROM profile_images WHERE profile_id = ? ORDER BY sort_order ASC`,
        [profile.id]
      ).map((r) => r.image_url);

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
        ...(validation.urls.length > 0 ? { new_images: validation.urls } : {}),
      };

      const requestId = crypto.randomUUID();
      withTransaction(() => {
        execute(
          `INSERT INTO profile_edit_requests (id, profile_id, requested_changes, previous_snapshot, verified_phone, status)
           VALUES (?, ?, ?, ?, ?, 'pending')`,
          [
            requestId,
            profile.id,
            JSON.stringify(requestedChanges),
            JSON.stringify(previousSnapshot),
            normalizePhone(profile.phone),
          ]
        );

        createNotification({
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
      cleanupFiles(files);
      console.error('Edit request error:', err);
      res.status(500).json({ error: 'Unable to submit profile edit request.' });
    }
  });
});

// Producer Portal Dashboard (Authenticated Producer)
router.get('/producer/dashboard', requireProducerOrAdmin, (req, res) => {
  const rawProfiles = getOwnedProfilesForUser(req.user);
  const profiles = hydrateProfiles(rawProfiles);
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

  const placeholders = profileIds.map(() => '?').join(',');

  const productRows = queryAll(
    `SELECT * FROM products WHERE profile_id IN (${placeholders}) ORDER BY created_at DESC`,
    profileIds
  );

  const productEditRequests = queryAll(
    `SELECT r.*, pr.name AS current_product_name
     FROM product_edit_requests r
     JOIN products pr ON pr.id = r.product_id
     WHERE r.profile_id IN (${placeholders})
     ORDER BY r.created_at DESC`,
    profileIds
  ).map((r) => ({
    ...r,
    requested_changes: JSON.parse(r.requested_changes),
    previous_snapshot: JSON.parse(r.previous_snapshot),
  }));

  const orders = queryAll(
    `SELECT o.*, p.name AS profile_name, p.business_name AS profile_business_name
     FROM orders o
     JOIN profiles p ON p.id = o.profile_id
     WHERE o.profile_id IN (${placeholders})
     ORDER BY o.created_at DESC`,
    profileIds
  );

  const messages = queryAll(
    `SELECT m.*, p.name AS profile_name, p.business_name AS profile_business_name
     FROM messages m
     LEFT JOIN profiles p ON p.id = m.profile_id
     WHERE m.profile_id IN (${placeholders})
     ORDER BY m.created_at DESC`,
    profileIds
  );

  const editRequests = queryAll(
    `SELECT * FROM profile_edit_requests WHERE profile_id IN (${placeholders}) ORDER BY created_at DESC`,
    profileIds
  );

  const notifications = queryAll(
    `SELECT * FROM notifications
     WHERE recipient_role = 'producer' AND recipient_profile_id IN (${placeholders})
     ORDER BY created_at DESC LIMIT 60`,
    profileIds
  );

  const updateHistory = queryAll(
    `SELECT * FROM profile_update_history WHERE profile_id IN (${placeholders}) ORDER BY created_at DESC LIMIT 30`,
    profileIds
  );

  res.json({
    profiles,
    products: hydrateProducts(productRows),
    productEditRequests,
    orders,
    messages,
    editRequests,
    notifications,
    updateHistory,
  });
});

// Producer "My Products" CRUD (Strictly scoped to the authenticated producer's own approved profile)
router.get('/producer/products', requireProducerOrAdmin, (req, res) => {
  const owned = getOwnedProfilesForUser(req.user);
  if (!owned.length) return res.json([]);
  const ids = owned.map((p) => p.id);
  const placeholders = ids.map(() => '?').join(',');
  const rows = queryAll(
    `SELECT * FROM products WHERE profile_id IN (${placeholders}) ORDER BY created_at DESC`,
    ids
  );
  res.json(hydrateProducts(rows));
});

router.post('/producer/products', requireProducerOrAdmin, (req, res) => {
  uploadProfilePhotos(req, res, (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Product image upload failed.' });
    }
    const files = req.files || [];
    const validation = validateUploadedImages(files);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const owned = getOwnedProfilesForUser(req.user);
      if (!owned.length) {
        cleanupFiles(files);
        return res.status(403).json({ error: 'No farmer or business profile is linked to your account.' });
      }

      const requestedProfileId = cleanText(req.body?.profile_id || '', 80);
      const targetProfile = requestedProfileId
        ? owned.find((p) => p.id === requestedProfileId)
        : owned.find((p) => p.status === 'approved') || owned[0];

      if (!targetProfile) {
        cleanupFiles(files);
        return res.status(403).json({ error: 'Forbidden: You can only add products to your own profile.' });
      }
      if (targetProfile.status !== 'approved') {
        cleanupFiles(files);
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
        cleanupFiles(files);
        return res.status(400).json({
          error: 'Product name, category, description, price unit, and available quantity are required.',
        });
      }
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Please provide a valid non-negative price.' });
      }
      if (!VALID_CULTIVATION_TYPES.has(cultivationType)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Invalid Organic/Natural status.' });
      }

      const categoryExists = queryOne(`SELECT slug FROM categories WHERE slug = ? AND is_active = 1`, [categorySlug]);
      if (!categoryExists) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Please select a valid active category.' });
      }

      const duplicate = queryOne(
        `SELECT id FROM products WHERE profile_id = ? AND lower(trim(name)) = lower(trim(?)) LIMIT 1`,
        [targetProfile.id, name]
      );
      if (duplicate) {
        cleanupFiles(files);
        return res.status(409).json({
          error: 'You already have a product with this name. Please edit the existing product instead.',
        });
      }

      const productId = crypto.randomUUID();
      withTransaction(() => {
        execute(
          `INSERT INTO products (
            id, profile_id, category_slug, name, description, price, currency, unit,
            available_quantity, quantity_unit, cultivation_type, contact_order_info, status
          ) VALUES (?, ?, ?, ?, ?, ?, 'LKR', ?, ?, ?, ?, ?, 'pending')`,
          [
            productId,
            targetProfile.id,
            categorySlug,
            name,
            description,
            priceNum,
            unit,
            availableQuantity,
            quantityUnit,
            cultivationType,
            contactOrderInfo,
          ]
        );

        validation.urls.forEach((imgUrl, idx) => {
          execute(
            `INSERT INTO product_images (id, product_id, image_url, sort_order) VALUES (?, ?, ?, ?)`,
            [crypto.randomUUID(), productId, imgUrl, idx]
          );
        });

        createNotification({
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
        product: hydrateSingleProduct(productId),
        message: 'Product saved with Pending Approval status. An administrator will review it shortly.',
      });
    } catch (err) {
      cleanupFiles(files);
      console.error('Create product error:', err);
      res.status(500).json({ error: 'Unable to save product.' });
    }
  });
});

router.put('/producer/products/:id', requireProducerOrAdmin, (req, res) => {
  uploadProfilePhotos(req, res, (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Product image upload failed.' });
    }
    const files = req.files || [];
    const validation = validateUploadedImages(files);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    try {
      const existing = queryOne(`SELECT * FROM products WHERE id = ?`, [req.params.id]);
      if (!existing) {
        cleanupFiles(files);
        return res.status(404).json({ error: 'Product not found.' });
      }

      const ownerProfile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [existing.profile_id]);
      if (!ownerProfile || !userOwnsProfile(req.user, ownerProfile)) {
        cleanupFiles(files);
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
        cleanupFiles(files);
        return res.status(400).json({ error: 'Required product fields cannot be empty.' });
      }
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Please provide a valid non-negative price.' });
      }
      if (!VALID_CULTIVATION_TYPES.has(cultivationType)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Invalid Organic/Natural status.' });
      }

      const categoryExists = queryOne(`SELECT slug FROM categories WHERE slug = ? AND is_active = 1`, [categorySlug]);
      if (!categoryExists) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Invalid category.' });
      }

      const duplicate = queryOne(
        `SELECT id FROM products WHERE profile_id = ? AND lower(trim(name)) = lower(trim(?)) AND id != ? LIMIT 1`,
        [existing.profile_id, name, existing.id]
      );
      if (duplicate) {
        cleanupFiles(files);
        return res.status(409).json({ error: 'You already have another product with this name.' });
      }

      const currentImages = queryAll(
        `SELECT image_url FROM product_images WHERE product_id = ? ORDER BY sort_order ASC`,
        [existing.id]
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

      const combinedImages = [...retainedImages, ...validation.urls].slice(0, 3);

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
          new_uploaded_urls: validation.urls,
        };

        const editRequestId = crypto.randomUUID();
        withTransaction(() => {
          execute(
            `INSERT INTO product_edit_requests (id, product_id, profile_id, requested_changes, previous_snapshot, status)
             VALUES (?, ?, ?, ?, ?, 'pending')`,
            [
              editRequestId,
              existing.id,
              existing.profile_id,
              JSON.stringify(requestedChanges),
              JSON.stringify(previousSnapshot),
            ]
          );

          createNotification({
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
          product: hydrateSingleProduct(existing.id),
          message:
            'Your product changes have been submitted for administrator approval. Your currently approved version remains live until approved.',
        });
      }

      // Direct update for pending or rejected (non-public) products
      withTransaction(() => {
        execute(
          `UPDATE products SET
            category_slug = ?, name = ?, description = ?, price = ?, unit = ?,
            available_quantity = ?, quantity_unit = ?, cultivation_type = ?, contact_order_info = ?,
            status = 'pending', rejection_reason = '', updated_at = datetime('now')
           WHERE id = ?`,
          [
            categorySlug,
            name,
            description,
            priceNum,
            unit,
            availableQuantity,
            quantityUnit,
            cultivationType,
            contactOrderInfo,
            existing.id,
          ]
        );

        execute(`DELETE FROM product_images WHERE product_id = ?`, [existing.id]);
        combinedImages.forEach((imgUrl, idx) => {
          execute(
            `INSERT INTO product_images (id, product_id, image_url, sort_order) VALUES (?, ?, ?, ?)`,
            [crypto.randomUUID(), existing.id, imgUrl, idx]
          );
        });

        createNotification({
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
          deleteStoredUploadIfLocal(oldUrl);
        }
      }

      res.json({
        ok: true,
        editPending: false,
        product: hydrateSingleProduct(existing.id),
        message: 'Product updated and submitted for administrator approval.',
      });
    } catch (err) {
      cleanupFiles(files);
      console.error('Update product error:', err);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  });
});

router.delete('/producer/products/:id', requireProducerOrAdmin, (req, res) => {
  const existing = queryOne(`SELECT * FROM products WHERE id = ?`, [req.params.id]);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const ownerProfile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [existing.profile_id]);
  if (!ownerProfile || !userOwnsProfile(req.user, ownerProfile)) {
    return res.status(403).json({ error: 'Forbidden: You can only delete your own products.' });
  }

  const images = queryAll(`SELECT image_url FROM product_images WHERE product_id = ?`, [existing.id]);
  execute(`DELETE FROM products WHERE id = ?`, [existing.id]);
  for (const img of images) {
    deleteStoredUploadIfLocal(img.image_url);
  }

  res.json({ ok: true });
});

router.patch('/producer/orders/:orderId/status', requireProducerOrAdmin, (req, res) => {
  const nextStatus = cleanText(req.body?.status, 30);
  if (!VALID_ORDER_STATUSES.has(nextStatus)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }

  const order = queryOne(
    `SELECT o.*, p.user_id, p.phone, p.name AS profile_name, p.business_name AS profile_business_name
     FROM orders o
     JOIN profiles p ON p.id = o.profile_id
     WHERE o.id = ?`,
    [req.params.orderId]
  );
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const ownerProfile = queryOne(`SELECT * FROM profiles WHERE id = ?`, [order.profile_id]);
  if (!userOwnsProfile(req.user, ownerProfile)) {
    return res.status(403).json({ error: 'You are not authorized to update this order.' });
  }

  withTransaction(() => {
    execute(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`, [
      nextStatus,
      order.id,
    ]);
    createNotification({
      recipientRole: 'admin',
      type: 'order_status_updated',
      title: `Order ${order.order_code} → ${nextStatus.toUpperCase()}`,
      message: `${order.profile_business_name || order.profile_name} updated order ${order.order_code} to ${nextStatus}.`,
      relatedType: 'order',
      relatedId: order.id,
    });
  });

  res.json({ ok: true, status: nextStatus });
});

router.patch('/producer/messages/:id/read', requireProducerOrAdmin, (req, res) => {
  const msg = queryOne(
    `SELECT m.*, p.user_id, p.phone FROM messages m LEFT JOIN profiles p ON p.id = m.profile_id WHERE m.id = ?`,
    [req.params.id]
  );
  if (!msg) return res.status(404).json({ error: 'Message not found.' });

  const ownerProfile = msg.profile_id ? queryOne(`SELECT * FROM profiles WHERE id = ?`, [msg.profile_id]) : null;
  if (!userOwnsProfile(req.user, ownerProfile) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized.' });
  }

  execute(`UPDATE messages SET status = 'read' WHERE id = ?`, [msg.id]);
  res.json({ ok: true });
});

router.post('/producer/notifications/read-all', requireProducerOrAdmin, (req, res) => {
  const profiles = getOwnedProfilesForUser(req.user);
  if (profiles.length) {
    const placeholders = profiles.map(() => '?').join(',');
    execute(
      `UPDATE notifications SET is_read = 1 WHERE recipient_role = 'producer' AND recipient_profile_id IN (${placeholders})`,
      profiles.map((p) => p.id)
    );
  }
  res.json({ ok: true });
});

export default router;
