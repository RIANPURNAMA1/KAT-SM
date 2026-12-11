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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-katsm/3-splash.png" alt="" width={960} height={751} className="splash-logo relative h-auto w-[210px] drop-shadow-[0_18px_30px_rgba(10,25,90,.45)]" />
          <div className="splash-text mt-8 h-1 w-28 overflow-hidden rounded-full bg-white/20 [animation-delay:.9s]">
            <div className="splash-bar h-full rounded-full bg-white" />
          </div>
        </div>
      </div>
    </>
  );
}
