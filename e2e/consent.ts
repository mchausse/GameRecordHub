/** Storage of a browser that already declined statistics cookies, so the banner does not cover the page. */
export function declinedCookies(baseURL: string) {
  return {
    cookies: [],
    origins: [{
      origin: new URL(baseURL).origin,
      localStorage: [{ name: 'game-record-hub-consent', value: JSON.stringify({ analytics: 'denied', at: Date.now() }) }],
    }],
  };
}
