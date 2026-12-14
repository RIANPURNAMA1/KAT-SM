/** Splash screen mobile (< lg): tampil setiap halaman portal dimuat penuh (buka pertama / refresh), animasi murni CSS.
 *  Urutan (±2,2 dtk): latar gradasi bergeser pelan → logo masuk (fade, blur → tajam, sedikit membesar) → kilau cahaya
 *  menyapu logo → bar loading terisi → logo & layar memudar keluar. Pindah halaman lewat menu tidak memunculkannya lagi. */
export function SplashScreen() {
  return (
    <div className="splash fixed inset-0 z-[100] grid place-items-center overflow-hidden text-white lg:hidden" aria-hidden>
      <div className="relative flex flex-col items-center">
        <div className="splash-logo relative w-[210px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/3-splash.png" alt="" width={960} height={751} className="block h-auto w-full opacity-[.88] drop-shadow-[0_16px_28px_rgba(10,30,90,.35)]" />
          {/* Kilau: pita cahaya yang dipotong mengikuti bentuk logo (mask), menyapu sekali dari kiri ke kanan */}
          <div className="splash-shine-mask absolute inset-0">
            <span className="splash-shine absolute inset-y-0 -left-1/2 w-1/2" />
          </div>
        </div>
        <div className="splash-track mt-9 h-[3px] w-24 overflow-hidden rounded-full bg-white/25">
          <div className="splash-fill h-full w-full origin-left rounded-full bg-white" />
        </div>
      </div>
    </div>
  );
}
