// web/index.html 한 파일로 묶습니다: node build.mjs   (LOCAL=1 → 서버 없이 이 기기 전용 web/local.html)
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
const local = !!process.env.LOCAL;
const out = await build({
  entryPoints: ["src/store.js"], bundle: true, minify: true, format: "iife", target: ["es2020"], write: false, legalComments: "none",
  plugins: local ? [{ name: "local", setup(b) { b.onLoad({ filter: /config\.js$/ }, () => ({ contents: "export const FIREBASE_CONFIG = null;", loader: "js" })); } }] : [],
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = readFileSync("src/index.template.html", "utf8").replace("/*BUNDLE*/", () => js);
mkdirSync("web/lib", { recursive: true });
const outFile = local ? "web/local.html" : "web/index.html";
writeFileSync(outFile, html);
for (const [from, to] of [["node_modules/pdfjs-dist/legacy/build/pdf.min.mjs", "pdf.min.js"], ["node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pdf.worker.min.js"], ["node_modules/fflate/esm/browser.js", "fflate.js"]]) copyFileSync(from, "web/lib/" + to);
for (const f of ["maumm-reader.js", "maumm-ai.js", "maumm-export.js", "maumm-share.js"]) copyFileSync("lib/" + f, "web/lib/" + f);
for (const f of readdirSync("public")) copyFileSync("public/" + f, "web/" + f);
console.log(outFile, Math.round(html.length / 1024), "KB");
