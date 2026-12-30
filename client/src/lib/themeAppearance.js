import { CARD_THEMES, DEFAULT_CARD_THEME, normalizeCardTheme, normalizeFooterTheme, isOriginalTheme } from "@shared/themeCustomization.js";

// Only the established background/visual controls activate a separate card
// theme. New appearance, border glow and geometry controls apply independently.
const backgroundFields=["theme","animation","speed","intensity","brightness","blur","color","colorValue","transparency","hover","button"];
const metricVariables={
  cardRadius:"--card-radius-custom",cardBorderWidth:"--card-border-custom",cardPadding:"--card-padding-custom",
  imageSize:"--card-image-size",imageRadius:"--card-image-radius",titleSize:"--card-title-size",
  descriptionSize:"--card-type-size",priceSize:"--card-price-size",buttonRadius:"--card-button-radius",
  buttonHeight:"--card-button-height",buttonFontSize:"--card-button-font",badgeRadius:"--card-badge-radius",badgeFontSize:"--card-badge-font",
};
function explicitMetrics(theme) {
  return Object.fromEntries(Object.entries(metricVariables).filter(([key])=>theme[key]>0).map(([key,variable])=>[variable,theme[key]+"px"]));
}
function contrastInk(hex) {
  const channels=hex.slice(1).match(/.{2}/g).map(value=>parseInt(value,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return (.2126*channels[0]+.7152*channels[1]+.0722*channels[2])>.179?"#07111d":"#ffffff";
}
export function cardVisualChanged(value, previous = DEFAULT_CARD_THEME) {
  const next = normalizeCardTheme(value);
  const before = normalizeCardTheme(previous);
  return backgroundFields.some(key => next[key] !== before[key]);
}
export function cardAppearance(value, websiteTheme = {}) {
  const theme = normalizeCardTheme(value);
  const palette = CARD_THEMES.find(item => item.id === theme.theme).colors;
  const changed = cardVisualChanged(theme);
  // An old Original override containing only the default visual values has the
  // same appearance as the current Original site. Real custom choices stay intact.
  const independent = websiteTheme.cardOverride === true && (changed || websiteTheme.theme !== "original");
  const accent = theme.color === "theme" ? theme.colorValue : "var(--brand)";
  const p1 = theme.theme === "original" ? accent : palette[0];
  const p2 = theme.theme === "original" ? accent : palette[1];
  return {
    "data-card-custom": String(changed), "data-card-theme": theme.theme,
    "data-card-appearance": independent ? "independent" : "website",
    "data-card-layout": theme.layout, "data-card-size": theme.sizeMode,
    "data-card-motion": String(theme.animation), "data-card-glow": String(theme.glow),
    "data-card-hover": String(theme.hover), "data-card-button": theme.button,
    "data-card-glow-style":theme.glowStyle,"data-card-glow-color-mode":theme.glowColorMode,"data-card-glow-speed":theme.glowSpeed,
    "data-card-padding-custom":String(theme.cardPadding>0),"data-card-shadow-custom":String(theme.cardShadowStrength>0),
    "data-card-image-size-custom":String(theme.imageSize>0),"data-card-image-radius-custom":String(theme.imageRadius>0),
    "data-card-image-fit":theme.imageFit,"data-card-image-bg-custom":String(theme.imageBackgroundOpacity>0),
    "data-card-text-align":theme.textAlign,"data-card-title-size-custom":String(theme.titleSize>0),
    "data-card-type-size-custom":String(theme.descriptionSize>0),"data-card-price-size-custom":String(theme.priceSize>0),
    "data-card-text-color-mode":theme.textColorMode,"data-card-price-color-mode":theme.priceColorMode,
    "data-card-button-height-custom":String(theme.buttonHeight>0),"data-card-button-font-custom":String(theme.buttonFontSize>0),
    "data-card-button-color-mode":theme.buttonColorMode,"data-card-badge-radius-custom":String(theme.badgeRadius>0),
    "data-card-badge-font-custom":String(theme.badgeFontSize>0),
    style: {
      "--custom-card-width": theme.width + "px", "--custom-card-height": theme.height + "px",
      "--theme-card-accent": accent, "--theme-card-primary": p1, "--theme-card-secondary": p2,
      "--theme-card-duration": { slow: "24s", normal: "13s", fast: "6s" }[theme.speed],
      "--theme-card-intensity": Math.min(1, theme.intensity / 100) * (0.35 + theme.brightness / 150),
      "--theme-card-brightness": Math.round(8 + theme.brightness * 0.33) + "%",
      "--theme-card-blur": theme.blur + "px",
      "--theme-card-glow": theme.glowStrength / 100,
      "--theme-card-glow-radius": 3 + theme.glowStrength * 0.22 + "px",
      "--theme-card-transparency": (100-theme.transparency) / 500,
      "--theme-card-frost-opacity": Math.round(42 - theme.transparency * .28) + "%",
      ...explicitMetrics(theme),
      "--card-edge-color":theme.glowColorMode==="custom"?theme.glowColor:"var(--frost-a,var(--t-a))",
      "--card-edge-secondary":theme.glowColorMode==="custom"?theme.glowColor2:"var(--t-b,var(--frost-b))",
      "--card-edge-third":theme.glowColorMode==="custom"?theme.glowColor3:"var(--theme-glow-third,#64f0c2)",
      "--card-edge-intensity":theme.glowStrength/100,
      "--card-edge-duration":{slow:"12s",normal:"7s",fast:"4s"}[theme.glowSpeed],
      "--card-shadow-strength":theme.cardShadowStrength/100,
      "--card-image-bg-opacity":theme.imageBackgroundOpacity+"%",
      "--card-text-alignment":theme.textAlign,
      "--card-price-alignment":{left:"flex-start",center:"center",right:"flex-end"}[theme.textAlign]||"center",
      "--card-text-ink":theme.textColor,"--card-price-ink":theme.priceColor,
      "--card-button-color":theme.buttonColor,"--card-button-ink":contrastInk(theme.buttonColor),
    },
  };
}
export function cardGridAppearance(value) {
  const theme = normalizeCardTheme(value);
  return {
    "data-card-layout": theme.layout, "data-card-size": theme.sizeMode,
    "data-card-gap-x-custom":String(theme.cardGapX>0),"data-card-gap-y-custom":String(theme.cardGapY>0),
    style: { "--custom-card-width": theme.width + "px", "--custom-card-height": theme.height + "px",
      "--card-gap-x":theme.cardGapX+"px","--card-gap-y":theme.cardGapY+"px" },
  };
}
export function footerAppearance(value) {
  const theme = normalizeFooterTheme(value);
  return {
    "data-footer-custom": String(!isOriginalTheme("footerTheme", theme)),
    "data-footer-theme": theme.theme, "data-footer-motion": String(theme.animation),
    "data-footer-density": theme.density, "data-footer-developer": String(theme.developer),
    style: {
      "--footer-theme-primary": theme.primary, "--footer-theme-secondary": theme.secondary,
      "--footer-theme-duration": { slow: "22s", normal: "11s", fast: "6s" }[theme.speed],
      "--footer-theme-intensity": theme.intensity / 100,
      "--footer-theme-glow": theme.glow / 10 + "px",
      "--footer-theme-brightness": 8 + theme.brightness * 0.36 + "%",
      "--footer-theme-size": { small: .76, medium: 1, large: 1.25 }[theme.size],
    },
  };
}
