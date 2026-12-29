export const SITE_ORIGIN = 'https://ade-says.vercel.app';
export const SITE_NAME = 'Ade Says';
export const SITE_AUTHOR = 'Ade Issawe';
export const SITE_LOGO_PATH = '/assets/dev.webp';

/** Turns a site path into a full address. Full addresses stay as they are. */
export function buildAbsoluteUrl(pathOrUrl: string) {
  if (/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(pathOrUrl)) return pathOrUrl;

  const path = pathOrUrl.replace(/^\/|\/$/g, '');
  return `${SITE_ORIGIN}/${path}`;
}

export function formatIsoDate(date: string) {
  const parsed = new Date(`${date} UTC`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}
