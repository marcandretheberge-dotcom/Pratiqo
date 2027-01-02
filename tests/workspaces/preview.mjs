// Local review only. No Next server, credentials, network API, or database.
import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import path from "node:path";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";

const root = process.cwd();
const output = path.join(root, ".next", "workspace-review");
if (process.argv.includes("--build")) {
  await mkdir(output, { recursive: true });
  const bundle = await build({
    entryPoints: ["tests/workspaces/fixture.jsx"], platform: "browser", jsx: "automatic",
    write: false, bundle: true, minify: true, define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    plugins: [{ name: "test-only", setup(builder) {
      builder.onResolve({ filter: /^(next\/(image|link|navigation)|.*\/(AuthProvider|locale-context|supabase|CreditsWidget|NotificationCenter|messaging|auth))$/ },
        () => ({path: path.join(root, "tests/workspaces/fixture-ports.jsx")}));
    }}],
  });
  const globals = await readFile(path.join(root,"app/globals.css"),"utf8");
  const css = await postcss([tailwind()]).process(
    globals.replace('@import "tailwindcss";','@import "tailwindcss" source(none); @source "../components"; @source "./(app)"; @source "../tests/workspaces";'),
    {from:path.join(root,"app/globals.css")});
  await writeFile(path.join(output,"app.js"), bundle.outputFiles[0].contents);
  // System fonts only: the isolated preview serves no external media.
  css.root.walkAtRules("font-face", rule => { rule.remove(); });
  await writeFile(path.join(output,"app.css"), css.root.toString());
} else {
  const host = process.argv[2] || "127.0.0.1";
  const port = 55638;
  if (host !== "127.0.0.1" && (!/^192\.168\.\d+\.\d+$/.test(host) ||
    !Object.values(networkInterfaces()).flat().some(i=>i.address===host))) throw Error("Use a local private address");
  const files = new Map([
    ["/app.js", [path.join(output,"app.js"),"text/javascript"]],
    ["/app.css", [path.join(output,"app.css"),"text/css"]],
    ...["icon","logo"].map(name=>["/branding/pratiqo-"+name+".png",["public/branding/pratiqo-"+name+".png","image/png"]]),
  ]);
  const server = createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'");
    if (!["GET","HEAD"].includes(req.method) || req.headers.host!==host+":"+port) return res.writeHead(403).end();
    const pathname = req.url.split("?")[0];
    if (files.has(pathname)) {
      const [file,type] = files.get(pathname);
      try { const data=await readFile(file); res.writeHead(200,{"Content-Type":type}); return res.end(data); }
      catch { return res.writeHead(404).end(); }
    }
    if (!["/","/dashboard","/learn","/teach","/cafe","/student/choose-companion","/profile","/messages","/teacher/profile/language"].includes(pathname)) return res.writeHead(404).end();
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
    res.end(`<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Pratiqo · Aperçu privé</title>
    <link rel="stylesheet" href="/app.css"><style>body{--p-text-muted:#505d59;--p-text:#172f2a;--p-border-light:#dde7e5;font-family:system-ui,sans-serif;background:white;color:#153f38}button,a{touch-action:manipulation}button{cursor:pointer}body{padding-top:40px}#root>div{max-height:calc(100dvh - 40px)}.teacher-bottom-nav,.student-bottom-nav{background:white}</style>
    <div id="root"></div><script src="/app.js"></script></html>`);
  });
  server.listen(port,host,()=>console.log("Workspace review: http://"+host+":"+port));
  setTimeout(()=>server.close(),24*60*60*1000).unref();
}
