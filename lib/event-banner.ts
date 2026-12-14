/** Banner bawaan event (public/image default/...) — dipakai bila admin belum mengunggah banner. */
export const DEFAULT_EVENT_BANNER = "/image%20default/Banner%20Default%20Event%2016x9.jpg";

export const isDefaultEventBanner = (url: string | null | undefined) => url === DEFAULT_EVENT_BANNER;
