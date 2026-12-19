// Worker for the public site at buffy-put-together-3alyze.freebuff.site.
// It serves index.html from the main branch of the GitHub repo on every page
// request, so a push to main updates the live page without a new deploy.
// If GitHub cannot be reached, it falls back to the bundled copy in assets.
const SOURCE = "https://raw.githubusercontent.com/alishalachance-star/Newnew/main/index.html";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isPage =
      (request.method === "GET" || request.method === "HEAD") &&
      (url.pathname === "/" || url.pathname === "/index.html");

    if (isPage) {
      try {
        const res = await fetch(SOURCE, { cf: { cacheTtl: 0 } });
        if (res.ok) {
          const html = await res.text();
          return new Response(request.method === "HEAD" ? null : html, {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          });
        }
      } catch (err) {
        // Fall through to the bundled copy.
      }
      return env.ASSETS.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
