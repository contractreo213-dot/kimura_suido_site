import fs from "node:fs/promises";
import path from "node:path";
const raw = process.env.SITE_URL;
if (!raw) throw new Error("Set SITE_URL, for example https://www.example.jp");
const siteUrl = new URL(raw).href.replace(/\/$/, "");
const siteDir = path.join(process.cwd(),"site");
const urls=[];
async function walk(dir) {
  for(const ent of await fs.readdir(dir,{withFileTypes:true})) {
    const full=path.join(dir,ent.name);
    if(ent.isDirectory()) await walk(full);
    else if(ent.name.endsWith(".html")) {
      const rel=path.relative(siteDir,full).split(path.sep).join("/");
      if(rel==="404.html") continue;
      const url=rel==="index.html"?`${siteUrl}/`:`${siteUrl}/${rel}`;
      urls.push(url);
      let html=await fs.readFile(full,"utf8");
      const tag=`<link rel="canonical" href="${url}">`;
      html=html.replace(/<\/head>/i,`${tag}\n</head>`);
      await fs.writeFile(full,html,"utf8");
    }
  }
}
await walk(siteDir);
const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.sort().map(url=>`  <url><loc>${url}</loc></url>`).join("\n")}\n</urlset>\n`;
await fs.writeFile(path.join(siteDir,"sitemap.xml"),xml,"utf8");
await fs.writeFile(path.join(siteDir,"robots.txt"),`User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`,"utf8");
console.log(`Generated canonical URLs, sitemap.xml and robots.txt for ${siteUrl}`);
