import Link from "next/link";

export default function BrandLogo({ className = "", imageClassName = "", onDark = false, width = 220 }) {
  return (
    <Link href="/" aria-label="CareSphere UK home" className={`cs-brand-link ${onDark ? "cs-brand-on-dark" : ""} ${className}`}>
      <img src="/images/caresphere-approved-logo.png" alt="CareSphere UK - Care with confidence" width={width} style={{ width, maxWidth: "100%", height: "auto" }} className={`cs-brand-image ${imageClassName}`} />
    </Link>
  );
}
