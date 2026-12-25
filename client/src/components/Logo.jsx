export default function Logo({ className = "", showTagline = false }) {
  const src = `${import.meta.env.BASE_URL}logo.jpg`;
  return (
    <span className={`brand-logo ${className}`.trim()}>
      <span className="brand-mark-wrap" aria-hidden="true">
        <img className="brand-mark" src={src} alt="" />
      </span>
      <span className="brand-text">
        <span className="brand-wordmark">
          SOCIAL <span>HUB</span>
        </span>
        {showTagline ? (
          <span className="brand-tagline">Premium Subscriptions · Digital Services</span>
        ) : null}
      </span>
    </span>
  );
}
