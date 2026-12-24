// Shim khusus Cloudflare Workers (`wrangler.jsonc` alias): sharp memakai binary native C++ libvips
// yang tidak dapat berjalan di V8 isolate. Nilai `null` memicu jalur fallback pure-JS / pass-through.
export default null;
