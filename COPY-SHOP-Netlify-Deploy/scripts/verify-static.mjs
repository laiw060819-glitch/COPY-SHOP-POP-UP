import { readFile, stat } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const info = await stat(new URL("../public/index.html", import.meta.url));

if (!html.includes("COPY SHOP") || !html.includes("/api/photos")) {
  throw new Error("public/index.html is missing the COPY SHOP page or gallery API paths.");
}
if (!html.includes("FOURBUCKS 贴纸") || !html.includes("快闪商店")) {
  throw new Error("public/index.html is not the latest six-product version.");
}
if (info.size > 8 * 1024 * 1024) {
  throw new Error("public/index.html is unexpectedly larger than 8 MiB.");
}

console.log("Netlify static output verified.");
