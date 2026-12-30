import { DEFAULT_WEBSITE_DESIGN } from "../../../shared/websiteDesign.js";
import { DEFAULT_WEBSITE_THEME } from "../../../shared/websiteTheme.js";
import { DEFAULT_BUTTON_HOVER } from "../../../shared/buttonHover.js";
import { DEFAULT_CARD_THEME, DEFAULT_FOOTER_THEME } from "../../../shared/themeCustomization.js";
import { DEFAULT_SEASONAL } from "../../../shared/seasonal.js";
/** Default site settings seeded into the database on first run. */

export const DEFAULT_SETTINGS = {
  websiteDesign: structuredClone(DEFAULT_WEBSITE_DESIGN),
  seasonal: { ...DEFAULT_SEASONAL },
  cardTheme: { ...DEFAULT_CARD_THEME },
  footerTheme: { ...DEFAULT_FOOTER_THEME },
  buttonHover: DEFAULT_BUTTON_HOVER,
  websiteTheme: { ...DEFAULT_WEBSITE_THEME },
  complaintEmail: "global2stor2@gmail.com",
  whatsappNumbers: ["923254308205", "933274596027"],
  aboutEn:
    "At Social Hub, we bring world-class entertainment right to your screen without breaking the bank. We offer instant access to top premium OTT subscriptions in Oman at reasonable, budget-friendly prices—making streaming simple, affordable, and seamless.",
  aboutAr:
    "في Social Hub، نقدم لك ترفيهاً عالمياً على شاشتك دون إرهاق ميزانيتك. نوفر وصولاً فورياً إلى أفضل اشتراكات OTT المميزة في عُمان بأسعار معقولة وصديقة للميزانية—لتجعل البث بسيطاً وميسور التكلفة وسلساً.",
  ownersEn: "M Zuhaib Tariq, M Fareed Tariq",
  ownersAr: "م. زهيب طارق وم. فريد طارق",
  socialLinks: {
    whatsapp: "https://whatsapp.com/channel/0029Vb8CHOHJf05iTMmChh1U",
    instagram: "https://www.instagram.com/globalstoreold?igsh=MW1yZjdvZTYwODg1NQ==",
    tiktok: "https://www.tiktok.com/@globalstoreshub?_r=1&_t=ZS-98c4ZtYmpmR",
    youtube: "https://youtube.com/@globalstore-k7m?si=N-FuMtagfU6Z5Spa",
    facebook: "https://www.facebook.com/share/1C137NoNxY/",
  },
};
