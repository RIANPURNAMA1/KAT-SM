/** Logo Sukses Mendunia. Terang: versi berwarna (hitam+biru); mode gelap: versi putih (5-login-white.png). */
export function BrandLogo({ className = "h-8" }: { className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-katsm/5-login.png" alt="Sukses Mendunia — Digital Support System" width={959} height={274} className={`brand-logo-light w-auto ${className}`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-katsm/5-login-white.png" alt="" aria-hidden width={959} height={274} className={`brand-logo-dark w-auto ${className}`} />
    </>
  );
}
