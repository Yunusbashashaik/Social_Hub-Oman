import { normalizePopular } from "../../../shared/themeCustomization.js";
import { getDb, SERVICE_UPLOADS_DIR } from "../db/connection.js";
import { persistAdminState } from "../db/persist.js";
import fs from "fs";
import path from "path";
import {
  isExpiredOffer,
  normalizeOfferType,
  OFFER_TYPES,
  parseOfferExpiry,
} from "../../../shared/offers.js";

function rowToService(row, inlineImage = true) {
  if (!row) return null;
  const outOfStock = Boolean(row.out_of_stock);
  const month = outOfStock ? 0 : Number(row.price_month);
  const year = outOfStock ? 0 : Number(row.price_year);
  const offerType = normalizeOfferType(row.offer_type);
  return {
    id: row.id,
    icon: row.icon || "",
    accent: row.accent || "#38bdf8",
    typeEn: row.type_en,
    typeAr: row.type_ar,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    descriptionEn: row.description_en,
    descriptionAr: row.description_ar,
    prices: { month, year },
    imageUrl: row.image_url || null,
    imageSrc: inlineImage
      ? blobToDataUrl(row.image_blob)
      : (row.image_blob ? `/api/services/${encodeURIComponent(row.id)}/image` : null),
    hasCustomImage: Boolean(row.image_url || row.image_blob),
    outOfStock,
    popular: Boolean(row.popular),
    offerType,
    offerExpiresAt: offerType === OFFER_TYPES.NONE ? null : row.offer_expires_at || null,
    sortOrder: row.sort_order,
  };
}

export function normalizeOfferFields(data, current = null) {
  const offered =
    data.offerType !== undefined || data.offerExpiresAt !== undefined;
  if (!offered && current) {
    return {
      offerType: normalizeOfferType(current.offerType),
      offerExpiresAt: current.offerExpiresAt || null,
    };
  }
  const offerType = normalizeOfferType(
    data.offerType !== undefined ? data.offerType : current?.offerType,
  );
  if (offerType === OFFER_TYPES.NONE) {
    return { offerType: OFFER_TYPES.NONE, offerExpiresAt: null };
  }
  const rawExpiry =
    data.offerExpiresAt !== undefined ? data.offerExpiresAt : current?.offerExpiresAt;
  const offerExpiresAt = parseOfferExpiry(rawExpiry);
  if (!offerExpiresAt) {
    throw new Error("Offer expiry date and time is required");
  }
  return { offerType, offerExpiresAt };
}

function deriveOutOfStock(prices, explicit) {
  if (typeof explicit === "boolean") return explicit;
  const month = Number(prices?.month);
  const year = Number(prices?.year);
  return (
    (Number.isFinite(month) && month === 0) ||
    (Number.isFinite(year) && year === 0)
  );
}

function sanitizePrice(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error("Invalid price");
  }
  return Math.round(n * 1000) / 1000;
}

function asBuffer(value) {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  if (typeof value === "string") return Buffer.from(value, "base64");
  return Buffer.from(value);
}

function blobMime(buf) {
  if (!buf || buf.length < 12) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x47 && buf[1] === 0x49) return "image/gif";
  if (buf[0] === 0x52 && buf[8] === 0x57 && buf[9] === 0x45) return "image/webp";
  return "image/jpeg";
}

function blobToDataUrl(value) {
  const buf = asBuffer(value);
  if (!buf || !buf.length) return null;
  return `data:${blobMime(buf)};base64,${buf.toString("base64")}`;
}

function serviceRows() {
  const rows = getDb()
    .prepare("SELECT * FROM services ORDER BY sort_order ASC, name_en ASC")
    .all();
  return rows;
}

export function listServices() {
  return serviceRows().map(row => rowToService(row));
}

export function listPublicServices(now = Date.now()) {
  return serviceRows().map(row => rowToService(row, false))
    .filter(service => !isExpiredOffer(service, now));
}

export function getServiceById(id) {
  const row = getDb().prepare("SELECT * FROM services WHERE id = ?").get(id);
  return rowToService(row);
}

export function getServiceImageBlob(id) {
  const row = getDb().prepare("SELECT * FROM services WHERE id = ?").get(id);
  return asBuffer(row?.image_blob);
}

export function imageFilenameFromUrl(imageUrl) {
  const raw = String(imageUrl || "");
  if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return "";
  const parts = raw.split("/").filter(Boolean);
  const name = parts[parts.length - 1] || "";
  if (!name || name.includes("..") || name.includes("\\") || name.length > 180) return "";
  return name;
}

export function writeServiceImageFile(imageUrl, imageBlob) {
  const name = imageFilenameFromUrl(imageUrl);
  if (!name || !imageBlob) return;
  fs.mkdirSync(SERVICE_UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(SERVICE_UPLOADS_DIR, name), imageBlob);
}

export function countServices() {
  return getDb().prepare("SELECT COUNT(*) AS n FROM services").get().n;
}

export function insertService(data, options = {}) {
  const db = getDb();
  // Place newly added services at the top so special offers are seen first.
  const minOrder =
    db.prepare("SELECT COALESCE(MIN(sort_order), 0) AS m FROM services").get().m -
    1;

  const outOfStock = deriveOutOfStock(data.prices, data.outOfStock);
  const month = outOfStock ? 0 : sanitizePrice(data.prices?.month ?? 0);
  const year = outOfStock ? 0 : sanitizePrice(data.prices?.year ?? 0);
  const offer = normalizeOfferFields(data);
  const imageUrl =
    data.imageUrl && !String(data.imageUrl).startsWith("data:")
      ? data.imageUrl
      : data.imageBlob
        ? `/api/uploads/services/${data.id}.jpg`
        : null;

  db.prepare(
    `INSERT INTO services (
      id, icon, accent, type_en, type_ar, name_en, name_ar,
      description_en, description_ar, price_month, price_year,
      image_url, image_blob, out_of_stock, popular, offer_type, offer_expires_at,
      sort_order, updated_at
    ) VALUES (
      @id, @icon, @accent, @typeEn, @typeAr, @nameEn, @nameAr,
      @descriptionEn, @descriptionAr, @priceMonth, @priceYear,
      @imageUrl, @imageBlob, @outOfStock, @popular, @offerType, @offerExpiresAt,
      @sortOrder, datetime('now')
    )`,
  ).run({
    id: data.id,
    icon: data.icon || "✨",
    accent: data.accent || "#38bdf8",
    typeEn: data.typeEn || "Shared / Private",
    typeAr: data.typeAr || "مشترك / خاص",
    nameEn: data.nameEn,
    nameAr: data.nameAr || data.nameEn,
    descriptionEn: data.descriptionEn || "",
    descriptionAr: data.descriptionAr || "",
    priceMonth: month,
    priceYear: year,
    imageUrl,
    imageBlob: data.imageBlob || null,
    outOfStock: outOfStock ? 1 : 0,
    popular: normalizePopular(data.popular) ? 1 : 0,
    offerType: offer.offerType,
    offerExpiresAt: offer.offerExpiresAt,
    sortOrder: data.sortOrder ?? minOrder,
  });

  const created = getServiceById(data.id);
  if (data.imageBlob && imageUrl) {
    writeServiceImageFile(imageUrl, data.imageBlob);
  }
  if (options.persist !== false) persistAdminState();
  return created;
}

export function updateService(id, patch, options = {}) {
  const current = getServiceById(id);
  if (!current) return null;

  const nextPrices = {
    month:
      patch.prices?.month !== undefined
        ? sanitizePrice(patch.prices.month)
        : current.prices.month,
    year:
      patch.prices?.year !== undefined
        ? sanitizePrice(patch.prices.year)
        : current.prices.year,
  };

  const outOfStock = deriveOutOfStock(
    nextPrices,
    typeof patch.outOfStock === "boolean" ? patch.outOfStock : undefined,
  );
  const offer = normalizeOfferFields(patch, current);

  const next = {
    nameEn: typeof patch.nameEn === "string" ? patch.nameEn : current.nameEn,
    nameAr: typeof patch.nameAr === "string" ? patch.nameAr : current.nameAr,
    descriptionEn:
      typeof patch.descriptionEn === "string"
        ? patch.descriptionEn
        : current.descriptionEn,
    descriptionAr:
      typeof patch.descriptionAr === "string"
        ? patch.descriptionAr
        : current.descriptionAr,
    icon: typeof patch.icon === "string" ? patch.icon : current.icon,
    accent: typeof patch.accent === "string" ? patch.accent : current.accent,
    typeEn: typeof patch.typeEn === "string" ? patch.typeEn : current.typeEn,
    typeAr: typeof patch.typeAr === "string" ? patch.typeAr : current.typeAr,
    imageUrl:
      patch.imageUrl !== undefined ? patch.imageUrl : current.imageUrl,
    imageBlob:
      patch.imageBlob !== undefined ? patch.imageBlob : getServiceImageBlob(id),
    priceMonth: outOfStock ? 0 : nextPrices.month,
    priceYear: outOfStock ? 0 : nextPrices.year,
    outOfStock: outOfStock ? 1 : 0,
    popular: normalizePopular(patch.popular, current.popular) ? 1 : 0,
    offerType: offer.offerType,
    offerExpiresAt: offer.offerExpiresAt,
  };

  getDb()
    .prepare(
      `UPDATE services SET
        name_en = @nameEn,
        name_ar = @nameAr,
        description_en = @descriptionEn,
        description_ar = @descriptionAr,
        icon = @icon,
        accent = @accent,
        type_en = @typeEn,
        type_ar = @typeAr,
        image_url = @imageUrl,
        image_blob = @imageBlob,
        price_month = @priceMonth,
        price_year = @priceYear,
        out_of_stock = @outOfStock,
        popular = @popular,
        offer_type = @offerType,
        offer_expires_at = @offerExpiresAt,
        updated_at = datetime('now')
      WHERE id = @id`,
    )
    .run({ ...next, id });

  if (next.imageBlob && next.imageUrl) {
    writeServiceImageFile(next.imageUrl, next.imageBlob);
  }

  const updated = getServiceById(id);
  if (options.persist !== false) persistAdminState();
  return updated;
}

export function deleteService(id) {
  const existing = getServiceById(id);
  if (!existing) return false;
  getDb().prepare("DELETE FROM services WHERE id = ?").run(id);
  persistAdminState();
  return true;
}

export function replaceAllServices(services) {
  const db = getDb();
  const rows = Array.isArray(services) ? services : [];
  const replace = db.transaction((list) => {
    db.prepare("DELETE FROM services").run();
    list.forEach((service, index) => {
      insertService(
        {
          ...service,
          sortOrder: service.sortOrder ?? index,
          imageUrl: service.imageUrl || null,
          imageBlob:
            service.imageBlob ||
            (service.imageBase64
              ? Buffer.from(service.imageBase64, "base64")
              : null),
        },
        { persist: false },
      );
    });
  });
  replace(rows);
  persistAdminState();
  return listServices();
}

export function seedServicesIfEmpty(_defaults) {
  // Boot-time factory fill lives only in seedDatabase() for true first boot.
  return false;
}
