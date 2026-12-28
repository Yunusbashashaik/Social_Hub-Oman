import ServiceCard from "./ServiceCard.jsx";
import { useSettings } from "../context/SettingsContext.jsx";
import { cardGridAppearance } from "../lib/themeAppearance.js";

export default function ServicesSection({
  services,
  lang,
  t,
  onViewPlans,
}) {
  const { settings } = useSettings();
  return (
    <div
      className="services-grid all-services-grid catalog-expanded"
      data-count={services.length}
      {...cardGridAppearance(settings.cardTheme)}
    >
      {services.map((service, index) => (
        <ServiceCard
          key={service.id}
          service={service}
          lang={lang}
          t={t}
          onViewPlans={onViewPlans}
          revealDelay={Math.min(index, 14) * 55}
        />
      ))}
    </div>
  );
}
