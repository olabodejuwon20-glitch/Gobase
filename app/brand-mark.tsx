/** Connected Orbit redraw based on page 3 of the brand guide. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="24" cy="25" r="19" stroke="#7045D8" strokeWidth="3.2" />
      <rect
        x="16.6"
        y="17.6"
        width="14.8"
        height="14.8"
        rx="4"
        fill="#00A98F"
      />
      <g fill="currentColor">
        <circle cx="24" cy="6" r="4.65" />
        <circle cx="7.55" cy="34.5" r="4.65" />
        <circle cx="40.45" cy="34.5" r="4.65" />
      </g>
    </svg>
  );
}
