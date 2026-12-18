import { build } from "esbuild";
import fs from "node:fs";
for(const newTab of [false,true]){
  const dir="dist-desktop/"+(newTab?"garden-newtab":"garden-popup");
  fs.mkdirSync(dir,{recursive:true});
  for(const name of ["garden.html","garden.css"])fs.copyFileSync("browser-extension/"+name,dir+"/"+name);
  const manifest=JSON.parse(fs.readFileSync("browser-extension/manifest.json","utf8"));
  if(newTab)manifest.chrome_url_overrides={newtab:"garden.html"};
  fs.writeFileSync(dir+"/manifest.json",JSON.stringify(manifest,null,2));
  await build({entryPoints:["browser-extension/main.js"],bundle:true,outfile:dir+"/garden.js"});
}
