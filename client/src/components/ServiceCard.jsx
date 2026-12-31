import { localizedDesignText } from "@shared/websiteDesign.js";
import { useEffect, useRef, useState } from "react";
import "./subscription-glass.css";
import "./theme-customization.css";
import { useSettings } from "../context/SettingsContext.jsx";
import { normalizeCardTheme } from "@shared/themeCustomization.js";
import { cardAppearance } from "../lib/themeAppearance.js";
import ServiceIcon from "./ServiceIcon.jsx";
import OfferBadge from "./OfferBadge.jsx";
import { isOutOfStock } from "../data/catalog.js";
import { isActiveOffer, isExpiredOffer } from "@shared/offers.js";


// No hidden decorative SVG: the shared frosted renderer suppresses that legacy artwork in every theme.
let glowObserver;
function observeGlow(node) {
  // One observer for all storefront/preview cards. A hidden or unsupported
  // viewport never runs the animated perimeter.
  if (typeof IntersectionObserver !== "function") return () => {};
  glowObserver ||= new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.dataset.glowVisible=String(entry.isIntersecting);
  },{threshold:0.01});
  glowObserver.observe(node);
  return () => {glowObserver.unobserve(node);delete node.dataset.glowVisible;};
}
export default function ServiceCard({ service, lang, t, onViewPlans, themeOverride, appearanceWebsiteTheme, preview = false }) {
  const { settings } = useSettings();
  const designHome=settings.websiteDesign?.overrides?.home;
  const popularLabel=localizedDesignText(designHome,"popular",lang,t.popularBadge);
  const unavailableLabel=localizedDesignText(designHome,"outOfStock",lang,t.outOfStock);
  const theme = normalizeCardTheme(themeOverride ?? settings.cardTheme);
  const { style: themeStyle, ...themeAttributes } = cardAppearance(theme, appearanceWebsiteTheme ?? settings.websiteTheme);
  const [now, setNow] = useState(() => Date.now());
  const cardElement=useRef(null);
  const name = lang === "ar" ? service.nameAr : service.nameEn;
  const type =
    lang === "ar"
      ? service.typeAr || "مشترك / خاص"
      : service.typeEn || "Shared / Private";
  const currency = lang === "ar" ? "ر.ع." : "OMR";
  const offer = isActiveOffer(service, now);
  const oos = !offer && isOutOfStock(service);
  const startingPrice = oos
    ? 0
    : Math.min(
        service.prices.month ?? Infinity,
        service.prices.year ?? Infinity,
      );

  useEffect(() => {
    if (!service.offerExpiresAt) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [service.id, service.offerExpiresAt]);

  const expired=isExpiredOffer(service, now);
  const edgeEnabled=theme.glow&&theme.glowStrength>0;
  useEffect(()=>{
    if(!edgeEnabled||expired||!cardElement.current)return undefined;
    return observeGlow(cardElement.current);
  },[edgeEnabled,expired]);

  if (expired) return null;
  const stacked = service.popular || theme.layout === "horizontal";
  const statusBadge = offer ? (
    <OfferBadge service={service} t={t} lang={lang} inline={Boolean(stacked)} />
  ) : oos ? (
    <span className={`service-oos-badge${stacked ? " service-oos-badge--inline" : ""}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 5v6.59l4.2 4.2-1.41 1.41L11 14.41V7z" />
      </svg>
      {unavailableLabel}
    </span>
  ) : null;

  return (
    <article
      ref={cardElement}
      className={`card service-card neon-subscription${oos ? " service-card--oos" : ""}${offer ? " service-card--offer" : ""}`}
      id={preview ? undefined : service.id}
      {...themeAttributes}
      style={{ ...themeStyle, "--brand": service.accent || "#168bff" }}
    >
      {edgeEnabled&&<span className="card-edge-glow" aria-hidden="true"/>}
      {stacked && (service.popular || statusBadge) ? (
        <div className="service-badge-stack">
          {service.popular && <span className="service-popular-badge">🔥 {popularLabel}</span>}
          {statusBadge}
        </div>
      ) : statusBadge}
      <ServiceIcon service={service} eager={!preview} />
      <h3 className="service-card-name">{name}</h3>
      <p className="service-card-type">{type}</p>

      <div className="service-price-row neon-price">
        <div className="service-price-meta">
          <svg className="service-cal-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"
            />
          </svg>
          <span>{service.prices.month <= service.prices.year ? t.month : t.year}</span>
        </div>
        <div className="service-price-start">
          <span className="service-price-label">{oos ? "" : t.startingFrom}</span>
          <strong className="price-tag">
            {oos ? "—" : `${startingPrice} ${currency}`}
          </strong>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-view-plans"
        disabled={oos}
        onClick={() => onViewPlans?.(service)}
      >
        {oos ? unavailableLabel : `${t.viewPlans} →`}
      </button>
    </article>
  );
}
