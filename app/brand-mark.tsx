/** Provisional Connected Orbit mark pending reviewed vector master. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M34 20a14 14 0 1 1-14-14"
        stroke="#7045D8"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect x="14" y="14" width="12" height="12" rx="3" fill="#00A98F" />
      <circle cx="20" cy="5" r="3.2" fill="#7045D8" />
      <circle cx="34" cy="20" r="3.2" fill="#7045D8" />
      <circle cx="20" cy="35" r="3.2" fill="#7045D8" />
    </svg>
  );
}
