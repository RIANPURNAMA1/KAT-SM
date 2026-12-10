export function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="10" fill="#365ADD" />
        <path d="M16 6 8 14l4 4 4-4 4 4 4-4-8-8Z" fill="#fff" />
        <path d="m12 18 4 4 4-4-4-4-4 4Z" fill="#C7D2FA" />
      </svg>
      {!compact && (
        <span className="leading-none">
          <span className="block text-[19px] font-bold tracking-tight text-ink">katsm</span>
          <span className="block text-right text-[9px] font-medium tracking-wide text-ink-500">business suite</span>
        </span>
      )}
    </div>
  );
}
