// simbolul GreenApp: barele unui grafic în formă de minge
export default function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="7 7 86 86" aria-hidden="true">
      <clipPath id="ball"><circle cx="50" cy="50" r="42" /></clipPath>
      <g clipPath="url(#ball)">
        <rect x="8" y="66" width="18" height="34" fill="#FFFFFF" />
        <rect x="30" y="50" width="18" height="50" fill="#FFFFFF" />
        <rect x="52" y="32" width="18" height="68" fill="#FFFFFF" />
        <rect x="74" y="8" width="18" height="92" fill="#25E06B" />
      </g>
    </svg>
  );
}
