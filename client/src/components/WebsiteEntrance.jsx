import { useEffect } from "react";

export default function WebsiteEntrance({ active, onFinish, lang }) {
  useEffect(() => {
    if (!active) return;
    const dismiss = event => {
      if (event.type !== "keydown" || event.key === "Escape") onFinish();
    };
    // A short welcome effect is never a loading gate: customers can skip it.
    const timer = window.setTimeout(onFinish, 2400);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("wheel", dismiss, { passive: true });
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => { if (motion.matches) onFinish(); };
    motion.addEventListener("change", onMotion);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("wheel", dismiss);
      motion.removeEventListener("change", onMotion);
    };
  }, [active, onFinish]);
  if (!active) return null;
  return (
    <button type="button" className="website-entrance" onClick={onFinish}
      aria-label={lang === "ar" ? "تخطي المقدمة" : "Skip website introduction"}
      onAnimationEnd={event => { if (event.target === event.currentTarget && event.animationName === "oman-welcome-exit") onFinish(); }}>
      <span className="website-entrance-copy" aria-hidden="true">
        <span className="website-entrance-logo">
          <i/><i/><i/>
          <img src={`${import.meta.env.BASE_URL}logo.jpg`} alt="" width="154" height="154"/>
        </span>
        <strong>SOCIAL HUB</strong>
        <small>PREMIUM DIGITAL ENTERTAINMENT · OMAN</small>
      </span>
    </button>
  );
}
