import express from 'express';
import crypto from 'node:crypto';
import {
  findMany,
  findOne,
  insertRow,
  updateRows,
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
import {
  filterProfilesByLocationHierarchy,
  buildTownsByDsLookup,
} from '../helpers/locationFilter.js';
import {
  uploadProfilePhotos,
  validateUploadedImages,
  persistUploadedImages,
  cleanupStoredUrls,
} from '../middleware/upload.js';
import { consumeVerificationToken } from '../otpService.js';
import {
  SRI_LANKA_PROVINCES,
  SRI_LANKA_DISTRICTS,
  DISTRICTS_BY_PROVINCE,
  PROVINCE_BY_DISTRICT,
  DIVISIONAL_SECRETARIATS_BY_DISTRICT,
  TOTAL_DS_DIVISIONS_COUNT,
} from '../data/sriLankaLocations.js';

const router = express.Router();
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'A to Z Agro API', timestamp: new Date().toISOString() });
});

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const rows = await findMany('categories', {
      where: { is_active: true },
      orderBy: [
        { col: 'sort_order', asc: true },
        { col: 'name_en', asc: true },
      ],
    });
    res.json(rows);
  })
);

router.get(
  '/locations',
  asyncHandler(async (_req, res) => {
    const approvedProfiles = await findMany('profiles', {
      where: { status: 'approved' },
      select: 'district,divisional_secretariat,village',
    });

    let extraTownRows = [];
    try {
      extraTownRows = await findMany('location_towns', {
        where: { is_verified: true },
        select: 'district,ds_division,town_name,is_verified',
      });
    } catch {
      // Optional table may not yet exist on remote DB before migration SQL runs
      extraTownRows = [];
    }

    const townsByDs = buildTownsByDsLookup(approvedProfiles, extraTownRows);

    res.json({
      provinces: SRI_LANKA_PROVINCES,
      districts: SRI_LANKA_DISTRICTS,
      districtsByProvince: DISTRICTS_BY_PROVINCE,
      provinceByDistrict: PROVINCE_BY_DISTRICT,
      divisionalSecretariatsByDistrict: DIVISIONAL_SECRETARIATS_BY_DISTRICT,
      townsByDs,
      dsCount: TOTAL_DS_DIVISIONS_COUNT,
    });
  })
);

// Public Directory: strictly ONLY approved profiles
router.get(
  '/profiles',
  asyncHandler(async (req, res) => {
    const q = cleanText(req.query.q || '', 120).toLowerCase();
    const category = cleanText(req.query.category || '', 80);
    const type = cleanText(req.query.type || '', 30);
    const province = cleanText(req.query.province || '', 80);
    const district = cleanText(req.query.district || '', 80);
    const ds = cleanText(req.query.ds || '', 120);
    const town = cleanText(req.query.town || '', 120);
    const product = cleanText(req.query.product || '', 80).toLowerCase();
    const service = cleanText(req.query.service || '', 80).toLowerCase();
    const agriTourism = req.query.agriTourism === 'true' || req.query.agriTourism === '1';
    const featured = req.query.featured === 'true' || req.query.featured === '1';
    const limit = Math.min(Math.max(Number(req.query.limit || 60), 1), 200);
    const offset = Math.max(Number(req.query.offset || 0), 0);

    const where = { status: 'approved' };
    const whereLowerEq = {};
    const whereIlike = {};
    const ilikeGroups = [];
    let orFilters = null;

    if (type && ['farmer', 'entrepreneur', 'organization'].includes(type)) {
      where.profile_type = type;
    }
    if (category) {
      if (category === 'agri-tourism') {
        orFilters = [
          { col: 'category_slug', op: 'eq', val: 'agri-tourism' },
          { col: 'is_agri_tourism', op: 'eq', val: true },
        ];
      } else {
        where.category_slug = category;
      }
    }
    if (district) {
      whereLowerEq.district = district;
    }
    if (product) {
      whereIlike.products = product;
    }
    if (service) {
      ilikeGroups.push({ cols: ['services', 'agri_tourism_services'], pattern: service });
    }
    if (agriTourism) {
      orFilters = [
        { col: 'is_agri_tourism', op: 'eq', val: true },
        { col: 'category_slug', op: 'eq', val: 'agri-tourism' },
      ];
    }
    if (featured) {
      where.featured = true;
    }
    if (q) {
      ilikeGroups.push({
        cols: [
          'name',
          'business_name',
          'products',
          'services',
          'district',
          'divisional_secretariat',
          'village',
          'description',
        ],
        pattern: q,
      });
    }

    const hasHierarchyFilter = Boolean(province || ds || town);
    const rows = await findMany('profiles', {
      where,
      whereLowerEq,
      whereIlike,
      ilikeGroups,
      orFilters,
      orderBy: [
        { col: 'featured', asc: false },
        { col: 'created_at', asc: false },
      ],
      limit: hasHierarchyFilter ? 500 : limit,
      offset: hasHierarchyFilter ? 0 : offset,
    });

    const filteredRows = hasHierarchyFilter
      ? filterProfilesByLocationHierarchy(rows, { province, district, ds, town }).slice(offset, offset + limit)
      : rows;
    res.json(await hydrateProfiles(filteredRows));
  })
);

// Single Public Profile (only approved, unless admin or owning producer)
router.get(
  '/profiles/:id',
  asyncHandler(async (req, res) => {
    const profile = await hydrateSingleProfile(req.params.id);
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found.' });
    }

    const isAdmin = req.user?.role === 'admin';
    const isOwner = req.user && profile.user_id && req.user.id === profile.user_id;

    if (profile.status !== 'approved' && !isAdmin && !isOwner) {
      return res.status(404).json({ error: 'Profile is not publicly available.' });
    }

    const [approvedComments, approvedProductRows] = await Promise.all([
      findMany('comments', {
        select: 'id,visitor_name,rating,comment,order_code,is_verified_order,created_at',
        where: { profile_id: profile.id, status: 'approved' },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
      findMany('products', {
        where: { profile_id: profile.id, status: 'approved' },
        orderBy: [{ col: 'created_at', asc: false }],
      }),
    ]);

    const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const c of approvedComments) {
      if (c.rating >= 1 && c.rating <= 5) {
        ratingDistribution[c.rating] += 1;
      }
    }

    res.json({
      ...profile,
      comments: approvedComments,
      ratingDistribution,
      productsList: await hydrateProducts(approvedProductRows),
    });
  })
);

// Farmer / Entrepreneur / Organization Registration (Always saves as PENDING)
router.post('/profiles/register', (req, res) => {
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
        return res.status(400).json({ error: 'Please select Farmer, Entrepreneur, or Organization.' });
      }
      if (!name || !village || !district || !divisionalSecretariat || !description) {
        return res.status(400).json({
          error: 'Name, village, district, divisional secretariat, and description are required.',
        });
      }
      if (!isValidSriLankanOrIntlPhone(rawPhone)) {
        return res.status(400).json({ error: 'Please provide a valid telephone number.' });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }

      const phone = normalizePhone(rawPhone);
      const existingProfile = await findOne('profiles', { where: { phone }, select: 'id' });
      if (existingProfile) {
        return res.status(409).json({
          error:
            'A farmer or business profile with this telephone number already exists. Please sign in to the Producer Portal to manage or edit your profile.',
        });
      }

      const linkCheck = sanitizeExternalLink(externalLinkRaw);
      if (!linkCheck.valid) {
        return res.status(400).json({ error: linkCheck.error });
      }

      if (portalPassword && portalPassword.length < 6) {
        return res.status(400).json({ error: 'Account password must be at least 6 characters.' });
      }

      const catExists = await findOne('categories', { where: { slug: categorySlug }, select: 'slug' });
      const finalCategorySlug = catExists ? categorySlug : 'other-agriculture-businesses';

      const phoneVerified = phoneVerificationToken
        ? await consumeVerificationToken({
            token: phoneVerificationToken,
            expectedPhone: phone,
            purpose: 'registration',
          })
        : false;

      uploadedUrls = await persistUploadedImages(validation.items, 'profiles');
      const profileId = crypto.randomUUID();

      await withTransaction(async () => {
        let userId = null;
        const existingUserByPhone = await findOne('users', { where: { phone }, select: 'id' });
        if (existingUserByPhone) {
          userId = existingUserByPhone.id;
          if (phoneVerified) {
            await updateRows('users', { where: { id: userId }, data: { phone_verified: true } });
          }
        } else {
          const emailConflict = email
            ? await findOne('users', { whereLowerEq: { email }, select: 'id' })
            : null;
          userId = crypto.randomUUID();
          const pwd = portalPassword || crypto.randomBytes(16).toString('hex');
          await insertRow('users', {
            id: userId,
            name,
            email: emailConflict ? null : email || null,
            phone,
            password_hash: hashPassword(pwd),
            role: 'producer',
            is_active: true,
            phone_verified: Boolean(phoneVerified),
          });
        }

        await insertRow('profiles', {
          id: profileId,
          user_id: userId,
          profile_type: profileType,
          name,
          business_name: businessName,
          category_slug: finalCategorySlug,
          is_agri_tourism: Boolean(isAgriTourism),
          agri_tourism_services: agriTourismServices,
          village,
          district,
          divisional_secretariat: divisionalSecretariat,
          phone,
          email,
          description,
          products,
          services,
          external_link: linkCheck.url,
          external_link_type: linkCheck.type,
          status: 'pending',
          featured: false,
          phone_verified: Boolean(phoneVerified),
        });

        for (let idx = 0; idx < uploadedUrls.length; idx += 1) {
          await insertRow('profile_images', {
            id: crypto.randomUUID(),
            profile_id: profileId,
            image_url: uploadedUrls[idx],
            sort_order: idx,
          });
        }

        await createNotification({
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
      await cleanupStoredUrls(uploadedUrls);
      console.error('Registration error:', err);
      res.status(500).json({ error: 'Unable to save registration. Please try again.' });
    }
  });
});

// Visitor Review & Rating (Always PENDING moderation)
router.post(
  '/profiles/:id/comments',
  asyncHandler(async (req, res) => {
    const profile = await findOne('profiles', {
      where: { id: req.params.id },
      select: 'id,name,business_name,status',
    });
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
    let isVerifiedOrder = false;

    if (rawOrderRef) {
      const order = await findOne('orders', {
        orFilters: [
          { col: 'order_code', op: 'lowerEq', val: rawOrderRef },
          { col: 'id', op: 'eq', val: rawOrderRef },
        ],
      });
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
      const existingForOrder = await findOne('comments', { where: { order_id: order.id }, select: 'id' });
      if (existingForOrder) {
        return res.status(409).json({ error: 'A review has already been submitted for this order.' });
      }
      linkedOrderId = order.id;
      linkedOrderCode = order.order_code;
      isVerifiedOrder = ['completed', 'accepted', 'processing'].includes(order.status);
    } else {
      const existingComments = await findMany('comments', {
        where: { profile_id: profile.id },
        select: 'id,visitor_name,comment',
      });
      const normName = visitorName.trim().toLowerCase();
      const normComment = comment.trim().toLowerCase();
      const dupReview = existingComments.find(
        (c) =>
          String(c.visitor_name || '').trim().toLowerCase() === normName &&
          String(c.comment || '').trim().toLowerCase() === normComment
      );
      if (dupReview) {
        return res.status(409).json({ error: 'A duplicate review has already been submitted.' });
      }
    }

    const commentId = crypto.randomUUID();
    const displayTarget = profile.business_name || profile.name;
    const starsText = '★'.repeat(rating) + '☆'.repeat(5 - rating);
    const dateStr = new Date().toLocaleDateString();

    await withTransaction(async () => {
      await insertRow('comments', {
        id: commentId,
        profile_id: profile.id,
        user_id: req.user?.id || null,
        visitor_name: visitorName,
        visitor_phone: visitorPhone,
        rating,
        comment,
        order_id: linkedOrderId,
        order_code: linkedOrderCode,
        is_verified_order: isVerifiedOrder,
        status: 'pending',
      });

      await createNotification({
        recipientRole: 'admin',
        type: 'new_comment',
        title: 'New Customer Review Pending Approval',
        message: `${displayTarget} • Rating: ${starsText} (${rating}/5) • Customer: ${visitorName} • ${dateStr}`,
        relatedType: 'comment',
        relatedId: commentId,
      });

      await createNotification({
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
  })
);

// Customer Inquiry to Profile (Notifies BOTH Producer AND Admin)
router.post(
  '/profiles/:id/inquiries',
  asyncHandler(async (req, res) => {
    const profile = await findOne('profiles', {
      where: { id: req.params.id },
      select: 'id,name,business_name,status',
    });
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
    const phone = normalizePhone(rawPhone);

    await withTransaction(async () => {
      await insertRow('messages', {
        id: msgId,
        message_type: 'profile_inquiry',
        profile_id: profile.id,
        sender_name: senderName,
        sender_phone: phone,
        sender_email: senderEmail,
        subject: `Inquiry for ${displayTarget}`,
        message,
        status: 'unread',
      });

      await createNotification({
        recipientRole: 'producer',
        recipientProfileId: profile.id,
        type: 'new_inquiry',
        title: 'New Customer Inquiry',
        message: `${senderName} (${phone}): "${message.slice(0, 120)}"`,
        relatedType: 'message',
        relatedId: msgId,
      });

      await createNotification({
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
  })
);

// Order / Service Request (Notifies BOTH Producer AND Admin directly)
router.post(
  '/profiles/:id/orders',
  asyncHandler(async (req, res) => {
    const profile = await findOne('profiles', {
      where: { id: req.params.id },
      select: 'id,name,business_name,status',
    });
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

    await withTransaction(async () => {
      await insertRow('orders', {
        id: orderId,
        order_code: orderCode,
        profile_id: profile.id,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        product_or_service: productOrService,
        quantity,
        required_date: requiredDate,
        delivery_location: deliveryLocation,
        message,
        status: 'pending',
      });

      await createNotification({
        recipientRole: 'producer',
        recipientProfileId: profile.id,
        type: 'new_order',
        title: `New Order Request (${orderCode})`,
        message: `${customerName} requested ${quantity} of ${productOrService} for ${requiredDate}.`,
        relatedType: 'order',
        relatedId: orderId,
      });

      await createNotification({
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
  })
);

// Customer Order Status Lookup (Requires matching Order Code + Customer Phone)
router.get(
  '/orders/track',
  asyncHandler(async (req, res) => {
    const orderCode = cleanText(req.query.orderCode || '', 40).toUpperCase();
    const phone = normalizePhone(req.query.phone || '');

    if (!orderCode || !phone) {
      return res.status(400).json({ error: 'Order code and telephone number are required.' });
    }

    const order = await findOne('orders', {
      whereLowerEq: { order_code: orderCode },
      where: { customer_phone: phone },
    });

    if (!order) {
      return res.status(404).json({ error: 'No matching order found for that order code and phone number.' });
    }

    const profile = await findOne('profiles', {
      where: { id: order.profile_id },
      select: 'name,business_name,district',
    });

    res.json({
      order_code: order.order_code,
      product_or_service: order.product_or_service,
      quantity: order.quantity,
      required_date: order.required_date,
      delivery_location: order.delivery_location,
      status: order.status,
      created_at: order.created_at,
      updated_at: order.updated_at,
      producer_name: profile?.name || '',
      producer_business_name: profile?.business_name || '',
      producer_district: profile?.district || '',
    });
  })
);

// Contact Page Form Submission
router.post(
  '/contact',
  asyncHandler(async (req, res) => {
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

    await withTransaction(async () => {
      await insertRow('messages', {
        id: msgId,
        message_type: 'contact_form',
        profile_id: null,
        sender_name: senderName,
        sender_phone: phone,
        sender_email: senderEmail,
        subject,
        message,
        status: 'unread',
      });

      await createNotification({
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
  })
);

// Published Announcements
router.get(
  '/announcements',
  asyncHandler(async (_req, res) => {
    const rows = await findMany('announcements', {
      select: 'id,title,category,content,media_url,created_at,updated_at',
      where: { status: 'published' },
      orderBy: [{ col: 'created_at', asc: false }],
    });
    res.json(rows);
  })
);

// Published Video Advertisements
router.get(
  '/advertisements',
  asyncHandler(async (_req, res) => {
    const rows = await findMany('advertisements', {
      select: 'id,title,category,video_url,description,created_at,updated_at',
      where: { status: 'published' },
      orderBy: [{ col: 'created_at', asc: false }],
    });
    res.json(rows);
  })
);

// Public Approved Products (ONLY approved products belonging to approved farmer/business profiles)
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const category = cleanText(req.query.category || '', 80);
    const q = cleanText(req.query.q || '', 120).toLowerCase();
    const cultivation = cleanText(req.query.cultivation || '', 30);
    const province = cleanText(req.query.province || '', 80);
    const district = cleanText(req.query.district || '', 80);
    const ds = cleanText(req.query.ds || '', 120);
    const town = cleanText(req.query.town || '', 120);
    const profileId = cleanText(req.query.profileId || '', 80);

    const profWhere = { status: 'approved' };
    if (profileId) profWhere.id = profileId;
    const rawApprovedProfiles = await findMany('profiles', {
      where: profWhere,
      whereLowerEq: district ? { district } : {},
      select: 'id,name,business_name,district,divisional_secretariat,village',
    });
    const approvedProfiles = filterProfilesByLocationHierarchy(rawApprovedProfiles, {
      province,
      district,
      ds,
      town,
    });
    if (!approvedProfiles.length) {
      return res.json([]);
    }
    const approvedProfileMap = new Map(approvedProfiles.map((p) => [p.id, p]));

    const prodWhere = { status: 'approved' };
    if (category) prodWhere.category_slug = category;
    if (cultivation && ['organic', 'natural', 'conventional'].includes(cultivation)) {
      prodWhere.cultivation_type = cultivation;
    }

    let rows = await findMany('products', {
      where: prodWhere,
      inFilters: { profile_id: approvedProfiles.map((p) => p.id) },
      orderBy: [{ col: 'created_at', asc: false }],
      limit: q ? 250 : 120,
    });

    if (q) {
      rows = rows
        .filter((pr) => {
          const prof = approvedProfileMap.get(pr.profile_id);
          return (
            String(pr.name || '').toLowerCase().includes(q) ||
            String(pr.description || '').toLowerCase().includes(q) ||
            String(prof?.name || '').toLowerCase().includes(q) ||
            String(prof?.business_name || '').toLowerCase().includes(q) ||
            String(prof?.district || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 120);
    }

    res.json(await hydrateProducts(rows));
  })
);

// Single Public Product Detail (strictly approved product of approved profile, unless admin or owning producer)
router.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await hydrateSingleProduct(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const profileRow = await findOne('profiles', {
      where: { id: product.profile_id },
      select: 'user_id,status',
    });
    const isAdmin = req.user?.role === 'admin';
    const isOwner = req.user && profileRow?.user_id && req.user.id === profileRow.user_id;

    if ((product.status !== 'approved' || profileRow?.status !== 'approved') && !isAdmin && !isOwner) {
      return res.status(404).json({ error: 'Product is not publicly available.' });
    }

    res.json(product);
  })
);

// Global Search across profiles, products, categories, and announcements
router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const q = cleanText(req.query.q || '', 120).toLowerCase();
    if (!q) {
      return res.json({ profiles: [], products: [], categories: [], announcements: [] });
    }

    const [profileRows, approvedProfileIdsRows, candidateProducts, categories, announcements] = await Promise.all([
      findMany('profiles', {
        where: { status: 'approved' },
        ilikeOr: {
          cols: [
            'name',
            'business_name',
            'products',
            'services',
            'district',
            'divisional_secretariat',
            'village',
            'description',
          ],
          pattern: q,
        },
        orderBy: [
          { col: 'featured', asc: false },
          { col: 'created_at', asc: false },
        ],
        limit: 24,
      }),
      findMany('profiles', { where: { status: 'approved' }, select: 'id' }),
      findMany('products', {
        where: { status: 'approved' },
        ilikeOr: { cols: ['name', 'description'], pattern: q },
        orderBy: [{ col: 'created_at', asc: false }],
        limit: 40,
      }),
      findMany('categories', {
        where: { is_active: true },
        ilikeOr: { cols: ['name_en', 'name_si', 'name_ta', 'description_en'], pattern: q },
      }),
      findMany('announcements', {
        select: 'id,title,category,content,created_at',
        where: { status: 'published' },
        ilikeOr: { cols: ['title', 'content'], pattern: q },
        orderBy: [{ col: 'created_at', asc: false }],
        limit: 10,
      }),
    ]);

    const approvedIdSet = new Set(approvedProfileIdsRows.map((p) => p.id));
    const productRows = candidateProducts.filter((pr) => approvedIdSet.has(pr.profile_id)).slice(0, 24);

    res.json({
      profiles: await hydrateProfiles(profileRows),
      products: await hydrateProducts(productRows),
      categories,
      announcements,
    });
  })
);

export default router;
