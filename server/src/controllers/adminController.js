import {
  authenticateAdmin,
  createSessionToken,
} from "../middleware/auth.js";
import fs from "fs";
import path from "path";
import {
  deleteService,
  insertService,
  listServices,
  replaceAllServices,
  updateService,
} from "../models/Service.js";
import { getAllSettings, replaceAllSettings, setSetting, updateSettings } from "../models/Settings.js";
import { persistAdminState, buildAdminStatePayload } from "../db/persist.js";
import { SERVICE_UPLOADS_DIR } from "../db/connection.js";
import { serviceImagePublicUrl } from "../middleware/upload.js";
import { translateEnglishToArabic } from "../services/translate.js";

function readUploadedImage(file) {
  if (!file) return { imageUrl: null, imageBlob: null };
  const abs = file.path || path.join(SERVICE_UPLOADS_DIR, file.filename);
  let imageBlob = null;
  try {
    imageBlob = fs.readFileSync(abs);
  } catch (err) {
    console.error("Failed to read uploaded service image", err?.message || err);
  }
  return {
    imageUrl: serviceImagePublicUrl(file.filename),
    imageBlob,
  };
}

function slugify(name) {
  const base = String(name || "service")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return base || "service";
}

function uniqueServiceId(name) {
  const taken = new Set(listServices().map((service) => service.id));
  let id = slugify(name);
  if (!taken.has(id)) return id;
  let i = 2;
  while (taken.has(`${id}-${i}`)) i += 1;
  return `${id}-${i}`;
}

function parseBodyPrices(body) {
  const prices = {};
  if (body.prices && typeof body.prices === "object") {
    if (body.prices.month !== undefined) prices.month = body.prices.month;
    if (body.prices.year !== undefined) prices.year = body.prices.year;
  }
  if (body.priceMonth !== undefined) prices.month = body.priceMonth;
  if (body.priceYear !== undefined) prices.year = body.priceYear;
  return prices;
}

function parseOutOfStock(body) {
  if (body.outOfStock === undefined && body.out_of_stock === undefined) {
    return undefined;
  }
  const raw = body.outOfStock ?? body.out_of_stock;
  if (typeof raw === "boolean") return raw;
  if (raw === "true" || raw === "1" || raw === 1) return true;
  if (raw === "false" || raw === "0" || raw === 0) return false;
  return undefined;
}

function parseOfferFields(body, { required = false } = {}) {
  const hasType = body.offerType !== undefined || body.offer_type !== undefined;
  const hasExpiry =
    body.offerExpiresAt !== undefined || body.offer_expires_at !== undefined;
  if (!required && !hasType && !hasExpiry) return {};
  return {
    offerType: body.offerType ?? body.offer_type ?? "none",
    offerExpiresAt: body.offerExpiresAt ?? body.offer_expires_at ?? null,
  };
}

export function login(req, res) {
  const { username, password } = req.body || {};
  if (!authenticateAdmin(username, password)) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }
  res.json({ token: createSessionToken() });
}

export function me(_req, res) {
  res.json({ ok: true, role: "admin" });
}

export function getAdminServices(_req, res) {
  try {
    res.json({ services: listServices() });
  } catch (err) {
    console.error("Admin services load failed:", err);
    res.status(500).json({ error: "Failed to load services" });
  }
}

export function createAdminService(req, res) {
  try {
    const body = req.body || {};
    const nameEn = String(body.nameEn || body.name || "").trim();
    if (!nameEn) {
      res.status(400).json({ error: "Service name is required" });
      return;
    }

    const prices = parseBodyPrices(body);
    if (prices.month === undefined || prices.year === undefined) {
      res.status(400).json({ error: "1-month and 1-year prices are required" });
      return;
    }

    const uploaded = readUploadedImage(req.file);
    const imageUrl = uploaded.imageUrl || body.imageUrl || null;

    const service = insertService({
      id: uniqueServiceId(nameEn),
      nameEn,
      nameAr: String(body.nameAr || nameEn).trim(),
      descriptionEn: String(body.descriptionEn || "").trim(),
      descriptionAr: String(body.descriptionAr || "").trim(),
      prices,
      outOfStock: parseOutOfStock(body),
      popular: body.popular,
      ...parseOfferFields(body, { required: true }),
      imageUrl,
      imageBlob: uploaded.imageBlob,
      icon: body.icon || "✨",
      accent: body.accent || "#38bdf8",
      typeEn: body.typeEn || "Shared / Private",
      typeAr: body.typeAr || "مشترك / خاص",
    });

    res.status(201).json({ service });
  } catch (err) {
    console.error("Service create failed:", err);
    res.status(400).json({ error: err.message || "Create failed" });
  }
}

export function updateAdminService(req, res) {
  try {
    const body = req.body || {};
    const patch = {
      nameEn: body.nameEn,
      nameAr: body.nameAr,
      descriptionEn: body.descriptionEn,
      descriptionAr: body.descriptionAr,
      icon: body.icon,
      accent: body.accent,
      typeEn: body.typeEn,
      typeAr: body.typeAr,
      prices: parseBodyPrices(body),
      outOfStock: parseOutOfStock(body),
      popular: body.popular,
      ...parseOfferFields(body),
    };

    if (req.file) {
      const uploaded = readUploadedImage(req.file);
      patch.imageUrl = uploaded.imageUrl;
      patch.imageBlob = uploaded.imageBlob;
    } else if (typeof body.imageUrl === "string" && body.imageUrl.trim()) {
      patch.imageUrl = body.imageUrl.trim();
    }

    if (Object.keys(patch.prices).length === 0) {
      delete patch.prices;
    }

    const updated = updateService(req.params.id, patch);
    if (!updated) {
      res.status(404).json({ error: "Service not found" });
      return;
    }
    res.json({ service: updated });
  } catch (err) {
    console.error("Service update failed:", err);
    res.status(400).json({ error: err.message || "Update failed" });
  }
}

export function deleteAdminService(req, res) {
  try {
    const removed = deleteService(req.params.id);
    if (!removed) {
      res.status(404).json({ error: "Service not found" });
      return;
    }
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    console.error("Service delete failed:", err);
    res.status(400).json({ error: err.message || "Delete failed" });
  }
}

export async function translateAdmin(req, res) {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) {
      res.status(400).json({ error: "Text is required" });
      return;
    }
    const translated = await translateEnglishToArabic(text);
    res.json({ text: translated });
  } catch (err) {
    console.error("Translate failed:", err);
    res.status(502).json({ error: err.message || "Translation failed" });
  }
}

export function getAdminSettings(_req, res) {
  try {
    res.json({ settings: getAllSettings() });
  } catch (err) {
    console.error("Settings load failed:", err);
    res.status(500).json({ error: "Failed to load settings" });
  }
}

export function putAdminSettings(req, res) {
  try {
    const settings = updateSettings(req.body || {});
    res.json({ settings });
  } catch (err) {
    console.error("Settings update failed:", err);
    res.status(400).json({ error: err.message || "Update failed" });
  }
}

export function exportAdminCatalog(_req, res) {
  try {
    persistAdminState();
    const payload = buildAdminStatePayload({
      services: listServices().map((service) => {
        const rest = { ...service };
        delete rest.imageSrc;
        return rest;
      }),
      settings: { ...getAllSettings(), catalogSeeded: true },
    });
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="admin-state.json"',
    );
    res.send(`${JSON.stringify(payload, null, 2)}\n`);
  } catch (err) {
    console.error("Catalog export failed:", err);
    res.status(500).json({ error: "Failed to export catalog" });
  }
}

export function importAdminCatalog(req, res) {
  try {
    const snapshot = req.body || {};
    const services = Array.isArray(snapshot.services) ? snapshot.services : null;
    if (!services) {
      res.status(400).json({ error: "admin-state.json must include a services array" });
      return;
    }
    replaceAllServices(services);
    if (snapshot.settings && typeof snapshot.settings === "object") {
      replaceAllSettings(snapshot.settings);
    }
    setSetting("catalogSeeded", true);
    persistAdminState({ protectCustom: false });
    res.json({
      ok: true,
      services: listServices().length,
      savedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Catalog import failed:", err);
    res.status(400).json({ error: err.message || "Import failed" });
  }
}

