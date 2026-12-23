import fs from "node:fs/promises";
import path from "node:path";
const root=path.join(process.cwd(),"site");
let errors=0,warnings=0,count=0;
async function walk(dir) {
  for(const ent of await fs.readdir(dir,{withFileTypes:true})) {
    const full=path.join(dir,ent.name);
    if(ent.isDirectory()) await walk(full);
    else if(ent.name.endsWith(".html")) {
      count++;
      const html=await fs.readFile(full,"utf8");
      const rel=path.relative(root,full);
      const checks=[
        ["title",/<title>[^<]+<\/title>/i],
        ["meta description",/<meta\s+name="description"\s+content="[^"]+"/i],
        ["h1",/<h1\b/i]
      ];
      for(const [name,pattern] of checks) if(!pattern.test(html)){console.error(`ERROR ${rel}: missing ${name}`);errors++;}
      if(/仮会社名|株式会社 清水設備工業|掲載例・差し替え用/.test(html)){console.warn(`WARN ${rel}: placeholder text`);warnings++;}
    }
  }
}
await walk(root);
console.log(`Checked ${count} HTML pages. Errors: ${errors}; warnings: ${warnings}.`);
if(errors) process.exit(1);
