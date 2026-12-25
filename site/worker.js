// smart-cart-app.com: the website's own small Worker. /api/* goes to Smart Cart's data server (the API service binding in
// wrangler.jsonc); www. goes to the bare address; everything else is a file from this repository (the landing page, the
// web view at /account, the app at /app/).
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.hostname.startsWith("www.")) { url.hostname = url.hostname.slice(4); return Response.redirect(url.toString(), 301); }
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      if (!env.API) return new Response(JSON.stringify({ error: "The data server isn't connected yet (wrangler.jsonc → services)." }), { status: 503, headers: { "Content-Type": "application/json" } });
      return env.API.fetch(req);
    }
    return env.ASSETS.fetch(req);
  }
};
