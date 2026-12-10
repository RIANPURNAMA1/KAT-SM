/** Splash screen mobile (< lg): tampil sekali per sesi tab, animasi murni CSS, lalu naik & menghilang. */
export function SplashScreen() {
  return (
    <>
      {/* Tandai sesi sudah melihat splash sebelum paint, supaya tidak berkedip saat pindah halaman / refresh ringan */}
      <script dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem("katsm_splash")){document.documentElement.classList.add("splash-seen")}else{sessionStorage.setItem("katsm_splash","1")}}catch(e){}` }} />
      <div className="splash fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-primary text-white lg:hidden" aria-hidden>
        <span className="splash-orb absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
        <span className="splash-orb absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-white/10 [animation-delay:.15s]" />
        <span className="splash-orb absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 [animation-delay:.3s]" />
        <div className="relative flex flex-col items-center">
          <div className="relative grid h-24 w-24 place-items-center">
            <span className="splash-ring absolute inset-0 rounded-[30px] border-2 border-white/50" />
            <span className="splash-ring absolute inset-0 rounded-[30px] border-2 border-white/40 [animation-delay:.5s]" />
            <svg viewBox="0 0 32 32" className="splash-logo relative h-24 w-24 drop-shadow-[0_18px_30px_rgba(10,25,90,.45)]">
              <rect width="32" height="32" rx="10" fill="#fff" />
              <path d="M16 6 8 14l4 4 4-4 4 4 4-4-8-8Z" fill="#365ADD" />
              <path d="m12 18 4 4 4-4-4-4-4 4Z" fill="#9DB0F5" />
            </svg>
          </div>
          <p className="splash-text mt-6 text-[30px] font-extrabold leading-none tracking-tight [animation-delay:.55s]">katsm</p>
          <p className="splash-text mt-2 text-[11px] font-medium uppercase tracking-[.28em] text-white/75 [animation-delay:.75s]">business suite</p>
          <div className="splash-text mt-9 h-1 w-28 overflow-hidden rounded-full bg-white/20 [animation-delay:.9s]">
            <div className="splash-bar h-full rounded-full bg-white" />
          </div>
        </div>
      </div>
    </>
  );
}
