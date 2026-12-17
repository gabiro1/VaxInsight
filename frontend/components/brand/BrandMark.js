export function BrandMark({ inverse = false }) {
  return (
    <span className={`brandMark${inverse ? " inverse" : ""}`} aria-label="VaxInfo EAR VU">
      <span className="brandWords">
        <span className="brandName">VaxInfo</span>
        <span className="brandSignature">EAR VU</span>
      </span>
      <span className="brandDot" aria-hidden="true" />
    </span>
  );
}
