/**
 * Testumgebung vs. Produktion – entschieden über den Hostnamen.
 * Nur die Produktions-Domains dürfen von Suchmaschinen indexiert werden;
 * jede andere Adresse (workers.dev, Staging-Domain, localhost) bekommt noindex.
 */
export const PRODUCTION_HOSTS = ["www.thepeaklab.com", "thepeaklab.com"];

export const isProductionHost = (hostname: string) => PRODUCTION_HOSTS.includes(hostname.toLowerCase());

export const NOINDEX = "noindex, nofollow, noarchive, nosnippet, noimageindex";
