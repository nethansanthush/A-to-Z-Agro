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
  hashPassword,
  isValidEmail,
  isValidSriLankanOrIntlPhone,
  normalizePhone,
  sanitizeExternalLink,
} from '../security.js';
import { hydrateProfiles, hydrateSingleProfile } from '../helpers/profileHelpers.js';
import { hydrateProducts, hydrateSingleProduct } from '../helpers/productHelpers.js';
import { uploadProfilePhotos, validateUploadedImages, cleanupFiles } from '../middleware/upload.js';
import { consumeVerificationToken } from '../otpService.js';
import { SRI_LANKA_DISTRICTS, DIVISIONAL_SECRETARIATS_BY_DISTRICT } from '../data/sriLankaLocations.js';

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'A to Z Agro API', timestamp: new Date().toISOString() });
});

router.get('/categories', (_req, res) => {
  const rows = queryAll(
    `SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name_en ASC`
  );
  res.json(rows);
});

router.get('/locations', (_req, res) => {
  res.json({
    districts: SRI_LANKA_DISTRICTS,
    divisionalSecretariatsByDistrict: DIVISIONAL_SECRETARIATS_BY_DISTRICT,
  });
});

// Public Directory: strictly ONLY approved profiles
router.get('/profiles', (req, res) => {
  const q = cleanText(req.query.q || '', 120).toLowerCase();
  const category = cleanText(req.query.category || '', 80);
  const type = cleanText(req.query.type || '', 30);
  const district = cleanText(req.query.district || '', 80);
  const ds = cleanText(req.query.ds || '', 80).toLowerCase();
  const product = cleanText(req.query.product || '', 80).toLowerCase();
  const service = cleanText(req.query.service || '', 80).toLowerCase();
  const agriTourism = req.query.agriTourism === 'true' || req.query.agriTourism === '1';
  const featured = req.query.featured === 'true' || req.query.featured === '1';
  const limit = Math.min(Math.max(Number(req.query.limit || 60), 1), 200);
  const offset = Math.max(Number(req.query.offset || 0), 0);

  const conditions = [`p.status = 'approved'`];
  const params = [];

  if (type && ['farmer', 'entrepreneur', 'organization'].includes(type)) {
    conditions.push(`p.profile_type = ?`);
    params.push(type);
  }
  if (category) {
    if (category === 'agri-tourism') {
      conditions.push(`(p.category_slug = 'agri-tourism' OR p.is_agri_tourism = 1)`);
    } else {
      conditions.push(`p.category_slug = ?`);
      params.push(category);
    }
  }
  if (district) {
    conditions.push(`lower(p.district) = lower(?)`);
    params.push(district);
  }
  if (ds) {
    conditions.push(`lower(p.divisional_secretariat) LIKE ?`);
    params.push(`%${ds}%`);
  }
  if (product) {
    conditions.push(`lower(p.products) LIKE ?`);
    params.push(`%${product}%`);
  }
  if (service) {
    conditions.push(`(lower(p.services) LIKE ? OR lower(p.agri_tourism_services) LIKE ?)`);
    params.push(`%${service}%`, `%${service}%`);
  }
  if (agriTourism) {
    conditions.push(`(p.is_agri_tourism = 1 OR p.category_slug = 'agri-tourism')`);
  }
  if (featured) {
    conditions.push(`p.featured = 1`);
  }
  if (q) {
    const like = `%${q}%`;
    conditions.push(
      `(lower(p.name) LIKE ? OR lower(p.business_name) LIKE ? OR lower(p.products) LIKE ? OR lower(p.services) LIKE ? OR lower(p.district) LIKE ? OR lower(p.divisional_secretariat) LIKE ? OR lower(p.village) LIKE ? OR lower(p.description) LIKE ?)`
    );
    params.push(like, like, like, like, like, like, like, like);
  }

  const sql = `
    SELECT p.* FROM profiles p
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.featured DESC, p.created_at DESC
    LIMIT ? OFFSET ?
  `;
  const rows = queryAll(sql, [...params, limit, offset]);
  res.json(hydrateProfiles(rows));
});

// Single Public Profile (only approved, unless admin or owning producer)
router.get('/profiles/:id', (req, res) => {
  const profile = hydrateSingleProfile(req.params.id);
  if (!profile) {
    return res.status(404).json({ error: 'Profile not found.' });
  }

  const isAdmin = req.user?.role === 'admin';
  const isOwner = req.user && profile.user_id && req.user.id === profile.user_id;

  if (profile.status !== 'approved' && !isAdmin && !isOwner) {
    return res.status(404).json({ error: 'Profile is not publicly available.' });
  }

  const approvedComments = queryAll(
    `SELECT id, visitor_name, rating, comment, order_code, is_verified_order, created_at
     FROM comments
     WHERE profile_id = ? AND status = 'approved'
     ORDER BY created_at DESC`,
    [profile.id]
  );

  const distRows = queryAll(
    `SELECT rating, COUNT(*) AS cnt
     FROM comments
     WHERE profile_id = ? AND status = 'approved' AND rating IS NOT NULL
     GROUP BY rating`,
    [profile.id]
  );
  const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of distRows) {
    if (r.rating >= 1 && r.rating <= 5) {
      ratingDistribution[r.rating] = r.cnt;
    }
  }

  const approvedProductRows = queryAll(
    `SELECT * FROM products
     WHERE profile_id = ? AND status = 'approved'
     ORDER BY created_at DESC`,
    [profile.id]
  );

  res.json({
    ...profile,
    comments: approvedComments,
    ratingDistribution,
    productsList: hydrateProducts(approvedProductRows),
  });
});

// Farmer / Entrepreneur / Organization Registration (Always saves as PENDING)
router.post('/profiles/register', (req, res) => {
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
      const profileType = cleanText(req.body?.profile_type, 30);
      const name = cleanText(req.body?.name, 120);
      const businessName = cleanText(req.body?.business_name, 140);
      const categorySlug = cleanText(req.body?.category_slug || 'other-agriculture-businesses', 80);
      const isAgriTourism =
        req.body?.is_agri_tourism === 'true' ||
        req.body?.is_agri_tourism === true ||
        req.body?.is_agri_tourism === '1' ||
        categorySlug === 'agri-tourism';
      const agriTourismServices = cleanText(req.body?.agri_tourism_services, 600);
      const village = cleanText(req.body?.village, 100);
      const district = cleanText(req.body?.district, 80);
      const divisionalSecretariat = cleanText(req.body?.divisional_secretariat, 100);
      const rawPhone = cleanText(req.body?.phone, 30);
      const email = cleanText(req.body?.email, 150).toLowerCase();
      const products = cleanText(req.body?.products, 600);
      const services = cleanText(req.body?.services, 600);
      const description = cleanText(req.body?.description, 2500);
      const externalLinkRaw = cleanText(req.body?.external_link, 300);
      const phoneVerificationToken = cleanText(req.body?.phoneVerificationToken, 200);
      const portalPassword = req.body?.password ? String(req.body.password) : '';

      if (!['farmer', 'entrepreneur', 'organization'].includes(profileType)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Please select Farmer, Entrepreneur, or Organization.' });
      }
      if (!name || !village || !district || !divisionalSecretariat || !description) {
        cleanupFiles(files);
        return res.status(400).json({
          error: 'Name, village, district, divisional secretariat, and description are required.',
        });
      }
      if (!isValidSriLankanOrIntlPhone(rawPhone)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Please provide a valid telephone number.' });
      }
      if (!isValidEmail(email)) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }

      const phone = normalizePhone(rawPhone);
      const existingProfile = queryOne(`SELECT id FROM profiles WHERE phone = ? LIMIT 1`, [phone]);
      if (existingProfile) {
        cleanupFiles(files);
        return res.status(409).json({
          error:
            'A farmer or business profile with this telephone number already exists. Please sign in to the Producer Portal to manage or edit your profile.',
        });
      }

      const linkCheck = sanitizeExternalLink(externalLinkRaw);
      if (!linkCheck.valid) {
        cleanupFiles(files);
        return res.status(400).json({ error: linkCheck.error });
      }

      const catExists = queryOne(`SELECT slug FROM categories WHERE slug = ?`, [categorySlug]);
      const finalCategorySlug = catExists ? categorySlug : 'other-agriculture-businesses';

      const phoneVerified = phoneVerificationToken
        ? consumeVerificationToken({
            token: phoneVerificationToken,
            expectedPhone: phone,
            purpose: 'registration',
          })
        : false;

      if (portalPassword && portalPassword.length < 6) {
        cleanupFiles(files);
        return res.status(400).json({ error: 'Account password must be at least 6 characters.' });
      }

      const profileId = crypto.randomUUID();

      withTransaction(() => {
        let userId = null;
        const existingUserByPhone = queryOne(`SELECT id FROM users WHERE phone = ?`, [phone]);
        if (existingUserByPhone) {
          userId = existingUserByPhone.id;
          if (phoneVerified) {
            execute(`UPDATE users SET phone_verified = 1 WHERE id = ?`, [userId]);
          }
        } else {
          const emailConflict = email ? queryOne(`SELECT id FROM users WHERE lower(email) = ?`, [email]) : null;
          userId = crypto.randomUUID();
          const pwd = portalPassword || crypto.randomBytes(16).toString('hex');
          execute(
            `INSERT INTO users (id, name, email, phone, password_hash, role, is_active, phone_verified)
             VALUES (?, ?, ?, ?, ?, 'producer', 1, ?)`,
            [userId, name, emailConflict ? null : email || null, phone, hashPassword(pwd), phoneVerified ? 1 : 0]
          );
        }

        execute(
          `INSERT INTO profiles (
            id, user_id, profile_type, name, business_name, category_slug,
            is_agri_tourism, agri_tourism_services, village, district, divisional_secretariat,
            phone, email, description, products, services, external_link, external_link_type,
            status, featured, phone_verified
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`,
          [
            profileId,
            userId,
            profileType,
            name,
            businessName,
            finalCategorySlug,
            isAgriTourism ? 1 : 0,
            agriTourismServices,
            village,
            district,
            divisionalSecretariat,
            phone,
            email,
            description,
            products,
            services,
            linkCheck.url,
            linkCheck.type,
            phoneVerified ? 1 : 0,
          ]
        );

        validation.urls.forEach((imgUrl, idx) => {
          execute(
            `INSERT INTO profile_images (id, profile_id, image_url, sort_order) VALUES (?, ?, ?, ?)`,
            [crypto.randomUUID(), profileId, imgUrl, idx]
          );
        });

        createNotification({
          recipientRole: 'admin',
          type: 'new_registration',
          title: 'New Registration Pending Approval',
          message: `${businessName || name} (${profileType} • ${district}) registered and is awaiting review.`,
          relatedType: 'profile',
          relatedId: profileId,
        });
      });

      res.status(201).json({
        ok: true,
        profileId,
        status: 'pending',
        message: 'Your registration has been submitted successfully and is waiting for administrator approval.',
      });
    } catch (err) {
      cleanupFiles(files);
      console.error('Registration error:', err);
      res.status(500).json({ error: 'Unable to save registration. Please try again.' });
    }
  });
});

// Visitor Review & Rating (Always PENDING moderation)
router.post('/profiles/:id/comments', (req, res) => {
  const profile = queryOne(`SELECT id, name, business_name, status FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile || profile.status !== 'approved') {
    return res.status(404).json({ error: 'Approved profile not found.' });
  }

  const visitorName = cleanText(req.body?.visitor_name, 100);
  const visitorPhone = normalizePhone(req.body?.visitor_phone || '');
  const comment = cleanText(req.body?.comment, 1200);
  const ratingRaw = req.body?.rating;
  const rating = ratingRaw !== undefined && ratingRaw !== '' && ratingRaw !== null ? Number(ratingRaw) : NaN;
  const rawOrderRef = cleanText(req.body?.order_id || req.body?.order_code || '', 80);

  if (!visitorName || !comment) {
    return res.status(400).json({ error: 'Customer name and review comment are required.' });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
  }

  let linkedOrderId = null;
  let linkedOrderCode = '';
  let isVerifiedOrder = 0;

  if (rawOrderRef) {
    const order = queryOne(
      `SELECT * FROM orders WHERE upper(order_code) = upper(?) OR id = ? LIMIT 1`,
      [rawOrderRef, rawOrderRef]
    );
    if (!order) {
      return res.status(400).json({ error: 'Order ID not found. Please check your Order Code or leave it blank.' });
    }
    if (order.profile_id !== profile.id) {
      return res.status(403).json({
        error: 'This Order ID belongs to a different farmer or business and cannot be attached here.',
      });
    }
    if (order.status === 'cancelled') {
      return res.status(400).json({ error: 'Cancelled orders cannot be linked to a verified review.' });
    }
    const existingForOrder = queryOne(`SELECT id FROM comments WHERE order_id = ? LIMIT 1`, [order.id]);
    if (existingForOrder) {
      return res.status(409).json({ error: 'A review has already been submitted for this order.' });
    }
    linkedOrderId = order.id;
    linkedOrderCode = order.order_code;
    isVerifiedOrder = ['completed', 'accepted', 'processing'].includes(order.status) ? 1 : 0;
  } else {
    const dupReview = queryOne(
      `SELECT id FROM comments
       WHERE profile_id = ? AND lower(trim(visitor_name)) = lower(trim(?)) AND lower(trim(comment)) = lower(trim(?))
       LIMIT 1`,
      [profile.id, visitorName, comment]
    );
    if (dupReview) {
      return res.status(409).json({ error: 'A duplicate review has already been submitted.' });
    }
  }

  const commentId = crypto.randomUUID();
  const displayTarget = profile.business_name || profile.name;
  const starsText = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  const dateStr = new Date().toLocaleDateString();

  withTransaction(() => {
    execute(
      `INSERT INTO comments (
        id, profile_id, user_id, visitor_name, visitor_phone, rating, comment,
        order_id, order_code, is_verified_order, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        commentId,
        profile.id,
        req.user?.id || null,
        visitorName,
        visitorPhone,
        rating,
        comment,
        linkedOrderId,
        linkedOrderCode,
        isVerifiedOrder,
      ]
    );

    createNotification({
      recipientRole: 'admin',
      type: 'new_comment',
      title: 'New Customer Review Pending Approval',
      message: `${displayTarget} • Rating: ${starsText} (${rating}/5) • Customer: ${visitorName} • ${dateStr}`,
      relatedType: 'comment',
      relatedId: commentId,
    });

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: profile.id,
      type: 'new_review_pending',
      title: 'New Customer Review Pending Approval',
      message: `New customer review submitted. Rating: ${starsText} (${rating}/5). Status: Pending Administrator Approval.`,
      relatedType: 'comment',
      relatedId: commentId,
    });
  });

  res.status(201).json({
    ok: true,
    id: commentId,
    status: 'pending',
    message: 'Thank you. Your review has been submitted and is waiting for administrator approval.',
  });
});

// Customer Inquiry to Profile (Notifies BOTH Producer AND Admin)
router.post('/profiles/:id/inquiries', (req, res) => {
  const profile = queryOne(`SELECT id, name, business_name, status FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile || profile.status !== 'approved') {
    return res.status(404).json({ error: 'Approved profile not found.' });
  }

  const senderName = cleanText(req.body?.name, 120);
  const rawPhone = cleanText(req.body?.phone, 30);
  const senderEmail = cleanText(req.body?.email, 150);
  const message = cleanText(req.body?.message, 2000);

  if (!senderName || !isValidSriLankanOrIntlPhone(rawPhone) || !message) {
    return res.status(400).json({ error: 'Customer name, valid phone number, and message are required.' });
  }
  if (!isValidEmail(senderEmail)) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }

  const msgId = crypto.randomUUID();
  const displayTarget = profile.business_name || profile.name;

  withTransaction(() => {
    execute(
      `INSERT INTO messages (id, message_type, profile_id, sender_name, sender_phone, sender_email, subject, message, status)
       VALUES (?, 'profile_inquiry', ?, ?, ?, ?, ?, ?, 'unread')`,
      [msgId, profile.id, senderName, normalizePhone(rawPhone), senderEmail, `Inquiry for ${displayTarget}`, message]
    );

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: profile.id,
      type: 'new_inquiry',
      title: 'New Customer Inquiry',
      message: `${senderName} (${normalizePhone(rawPhone)}): "${message.slice(0, 120)}"`,
      relatedType: 'message',
      relatedId: msgId,
    });

    createNotification({
      recipientRole: 'admin',
      type: 'new_inquiry',
      title: `Customer Inquiry → ${displayTarget}`,
      message: `${senderName} sent an inquiry to ${displayTarget}.`,
      relatedType: 'message',
      relatedId: msgId,
    });
  });

  res.status(201).json({
    ok: true,
    id: msgId,
    message: 'Your inquiry has been sent directly to the producer and logged safely.',
  });
});

// Order / Service Request (Notifies BOTH Producer AND Admin directly)
router.post('/profiles/:id/orders', (req, res) => {
  const profile = queryOne(`SELECT id, name, business_name, status FROM profiles WHERE id = ?`, [req.params.id]);
  if (!profile || profile.status !== 'approved') {
    return res.status(404).json({ error: 'Approved profile not found.' });
  }

  const customerName = cleanText(req.body?.customer_name, 120);
  const rawPhone = cleanText(req.body?.customer_phone, 30);
  const customerEmail = cleanText(req.body?.customer_email, 150);
  const productOrService = cleanText(req.body?.product_or_service, 200);
  const quantity = cleanText(req.body?.quantity, 80);
  const requiredDate = cleanText(req.body?.required_date, 30);
  const deliveryLocation = cleanText(req.body?.delivery_location, 300);
  const message = cleanText(req.body?.message, 1500);

  if (
    !customerName ||
    !isValidSriLankanOrIntlPhone(rawPhone) ||
    !productOrService ||
    !quantity ||
    !requiredDate ||
    !deliveryLocation
  ) {
    return res.status(400).json({
      error: 'Customer name, valid phone, product/service, quantity, required date, and delivery location are required.',
    });
  }
  if (!isValidEmail(customerEmail)) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }

  const orderId = crypto.randomUUID();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  const orderCode = `ATOZ-${datePart}-${randPart}`;
  const customerPhone = normalizePhone(rawPhone);
  const displayTarget = profile.business_name || profile.name;

  withTransaction(() => {
    execute(
      `INSERT INTO orders (
        id, order_code, profile_id, customer_name, customer_phone, customer_email,
        product_or_service, quantity, required_date, delivery_location, message, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        orderId,
        orderCode,
        profile.id,
        customerName,
        customerPhone,
        customerEmail,
        productOrService,
        quantity,
        requiredDate,
        deliveryLocation,
        message,
      ]
    );

    createNotification({
      recipientRole: 'producer',
      recipientProfileId: profile.id,
      type: 'new_order',
      title: `New Order Request (${orderCode})`,
      message: `${customerName} requested ${quantity} of ${productOrService} for ${requiredDate}.`,
      relatedType: 'order',
      relatedId: orderId,
    });

    createNotification({
      recipientRole: 'admin',
      type: 'new_order',
      title: `New Order ${orderCode} → ${displayTarget}`,
      message: `${customerName} placed an order for ${quantity} (${productOrService}) with ${displayTarget}.`,
      relatedType: 'order',
      relatedId: orderId,
    });
  });

  res.status(201).json({
    ok: true,
    id: orderId,
    orderCode,
    status: 'pending',
    message: `Order ${orderCode} submitted! Both the producer and platform monitoring team have been notified.`,
  });
});

// Customer Order Status Lookup (Requires matching Order Code + Customer Phone)
router.get('/orders/track', (req, res) => {
  const orderCode = cleanText(req.query.orderCode || '', 40).toUpperCase();
  const phone = normalizePhone(req.query.phone || '');

  if (!orderCode || !phone) {
    return res.status(400).json({ error: 'Order code and telephone number are required.' });
  }

  const order = queryOne(
    `SELECT o.order_code, o.product_or_service, o.quantity, o.required_date,
            o.delivery_location, o.status, o.created_at, o.updated_at,
            p.name AS producer_name, p.business_name AS producer_business_name, p.district AS producer_district
     FROM orders o
     JOIN profiles p ON p.id = o.profile_id
     WHERE upper(o.order_code) = ? AND o.customer_phone = ?`,
    [orderCode, phone]
  );

  if (!order) {
    return res.status(404).json({ error: 'No matching order found for that order code and phone number.' });
  }

  res.json(order);
});

// Contact Page Form Submission
router.post('/contact', (req, res) => {
  const senderName = cleanText(req.body?.name, 120);
  const rawPhone = cleanText(req.body?.phone, 30);
  const senderEmail = cleanText(req.body?.email, 150);
  const subject = cleanText(req.body?.subject || 'General Contact Inquiry', 160);
  const message = cleanText(req.body?.message, 2500);

  if (!senderName || !isValidSriLankanOrIntlPhone(rawPhone) || !message) {
    return res.status(400).json({ error: 'Name, valid phone number, and message are required.' });
  }
  if (!isValidEmail(senderEmail)) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }

  const msgId = crypto.randomUUID();
  const phone = normalizePhone(rawPhone);

  withTransaction(() => {
    execute(
      `INSERT INTO messages (id, message_type, profile_id, sender_name, sender_phone, sender_email, subject, message, status)
       VALUES (?, 'contact_form', NULL, ?, ?, ?, ?, ?, 'unread')`,
      [msgId, senderName, phone, senderEmail, subject, message]
    );

    createNotification({
      recipientRole: 'admin',
      type: 'contact_message',
      title: `Contact Message: ${subject}`,
      message: `${senderName} (${phone}) sent a message via the Contact page.`,
      relatedType: 'message',
      relatedId: msgId,
    });
  });

  res.status(201).json({
    ok: true,
    message: 'Thank you for contacting A to Z Agro. Your message has been received by our team.',
  });
});

// Published Announcements
router.get('/announcements', (_req, res) => {
  const rows = queryAll(
    `SELECT id, title, category, content, media_url, created_at, updated_at
     FROM announcements
     WHERE status = 'published'
     ORDER BY created_at DESC`
  );
  res.json(rows);
});

// Published Video Advertisements
router.get('/advertisements', (_req, res) => {
  const rows = queryAll(
    `SELECT id, title, category, video_url, description, created_at, updated_at
     FROM advertisements
     WHERE status = 'published'
     ORDER BY created_at DESC`
  );
  res.json(rows);
});

// Public Approved Products (ONLY approved products belonging to approved farmer/business profiles)
router.get('/products', (req, res) => {
  const category = cleanText(req.query.category || '', 80);
  const q = cleanText(req.query.q || '', 120).toLowerCase();
  const cultivation = cleanText(req.query.cultivation || '', 30);
  const district = cleanText(req.query.district || '', 80);
  const profileId = cleanText(req.query.profileId || '', 80);

  const conditions = [`pr.status = 'approved'`, `p.status = 'approved'`];
  const params = [];

  if (category) {
    conditions.push(`pr.category_slug = ?`);
    params.push(category);
  }
  if (cultivation && ['organic', 'natural', 'conventional'].includes(cultivation)) {
    conditions.push(`pr.cultivation_type = ?`);
    params.push(cultivation);
  }
  if (district) {
    conditions.push(`lower(p.district) = lower(?)`);
    params.push(district);
  }
  if (profileId) {
    conditions.push(`pr.profile_id = ?`);
    params.push(profileId);
  }
  if (q) {
    const like = `%${q}%`;
    conditions.push(
      `(lower(pr.name) LIKE ? OR lower(pr.description) LIKE ? OR lower(p.name) LIKE ? OR lower(p.business_name) LIKE ? OR lower(p.district) LIKE ?)`
    );
    params.push(like, like, like, like, like);
  }

  const rows = queryAll(
    `SELECT pr.*
     FROM products pr
     JOIN profiles p ON p.id = pr.profile_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY pr.created_at DESC
     LIMIT 120`,
    params
  );

  res.json(hydrateProducts(rows));
});

// Single Public Product Detail (strictly approved product of approved profile, unless admin or owning producer)
router.get('/products/:id', (req, res) => {
  const product = hydrateSingleProduct(req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const profileRow = queryOne(`SELECT user_id, status FROM profiles WHERE id = ?`, [product.profile_id]);
  const isAdmin = req.user?.role === 'admin';
  const isOwner = req.user && profileRow?.user_id && req.user.id === profileRow.user_id;

  if ((product.status !== 'approved' || profileRow?.status !== 'approved') && !isAdmin && !isOwner) {
    return res.status(404).json({ error: 'Product is not publicly available.' });
  }

  res.json(product);
});

// Global Search across profiles, products, categories, and announcements
router.get('/search', (req, res) => {
  const q = cleanText(req.query.q || '', 120).toLowerCase();
  if (!q) {
    return res.json({ profiles: [], products: [], categories: [], announcements: [] });
  }
  const like = `%${q}%`;

  const profileRows = queryAll(
    `SELECT * FROM profiles
     WHERE status = 'approved' AND (
       lower(name) LIKE ? OR lower(business_name) LIKE ? OR lower(products) LIKE ?
       OR lower(services) LIKE ? OR lower(district) LIKE ? OR lower(divisional_secretariat) LIKE ?
       OR lower(village) LIKE ? OR lower(description) LIKE ?
     )
     ORDER BY featured DESC, created_at DESC
     LIMIT 24`,
    [like, like, like, like, like, like, like, like]
  );

  const productRows = queryAll(
    `SELECT pr.*
     FROM products pr
     JOIN profiles p ON p.id = pr.profile_id
     WHERE pr.status = 'approved' AND p.status = 'approved'
       AND (lower(pr.name) LIKE ? OR lower(pr.description) LIKE ?)
     ORDER BY pr.created_at DESC
     LIMIT 24`,
    [like, like]
  );

  const categories = queryAll(
    `SELECT * FROM categories
     WHERE is_active = 1 AND (lower(name_en) LIKE ? OR lower(name_si) LIKE ? OR lower(name_ta) LIKE ? OR lower(description_en) LIKE ?)`,
    [like, like, like, like]
  );

  const announcements = queryAll(
    `SELECT id, title, category, content, created_at FROM announcements
     WHERE status = 'published' AND (lower(title) LIKE ? OR lower(content) LIKE ?)
     ORDER BY created_at DESC LIMIT 10`,
    [like, like]
  );

  res.json({
    profiles: hydrateProfiles(profileRows),
    products: hydrateProducts(productRows),
    categories,
    announcements,
  });
});

export default router;
