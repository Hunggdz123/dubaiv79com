
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");

const BASE = "https://v79govip.com/";
const ROOT = path.resolve("source");
const HOST = new URL(BASE).hostname;

const visited = new Set();
const queue = [BASE];

const client = axios.create({
    timeout: 25000,
    maxRedirects: 5,
    headers: {
        "User-Agent": "Mozilla/5.0"
    }
});

function localPath(url) {
    const u = new URL(url);
    let pathname = decodeURIComponent(u.pathname);

    if (pathname.endsWith("/")) pathname += "index.html";

    return path.join(ROOT, u.hostname, pathname);
}

function addUrl(url) {
    try {
        const u = new URL(url, BASE);

        if (!["http:", "https:"].includes(u.protocol)) return;

        if (u.hostname === HOST && !visited.has(u.href)) {
            queue.push(u.href);
        }
    } catch {}
}

async function download(url) {
    if (visited.has(url)) return;
    visited.add(url);

    try {
        const res = await client.get(url, {
            responseType: "arraybuffer"
        });

        const file = localPath(url);

        fs.mkdirSync(path.dirname(file), {
            recursive: true
        });

        fs.writeFileSync(file, res.data);

        console.log("Đã tải:", url);

        const contentType = res.headers["content-type"] || "";
        const isHtml = contentType.includes("text/html");
        const isCss = contentType.includes("text/css");

        if (isHtml) {
            const html = Buffer.from(res.data).toString("utf8");
            const $ = cheerio.load(html);

            $("script[src], img[src], source[src], video[src], audio[src], iframe[src], link[href]").each((i, el) => {
                const attr = $(el).is("link") ? "href" : "src";
                const value = $(el).attr(attr);

                if (value) addUrl(value);
            });

            $("a[href]").each((i, el) => {
                const href = $(el).attr("href");
                if (href) addUrl(href);
            });

            const inline = html.match(/url\(['"]?([^'")]+)['"]?\)/g) || [];

            for (const item of inline) {
                const match = item.match(/url\(['"]?([^'")]+)['"]?\)/);
                if (match) addUrl(match[1]);
            }
        }

        if (isCss || url.endsWith(".css")) {
            const css = Buffer.from(res.data).toString("utf8");
            const matches = css.match(/url\(['"]?([^'")]+)['"]?\)/g) || [];

            for (const item of matches) {
                const match = item.match(/url\(['"]?([^'")]+)['"]?\)/);
                if (match) addUrl(new URL(match[1], url).href);
            }

            const imports = css.match(/@import\s+['"]([^'"]+)['"]/g) || [];

            for (const item of imports) {
                const match = item.match(/@import\s+['"]([^'"]+)['"]/);
                if (match) addUrl(new URL(match[1], url).href);
            }
        }

    } catch (err) {
        console.log("Lỗi:", url, err.message);
    }
}

async function main() {
    console.log("Bắt đầu crawler:", BASE);

    while (queue.length > 0) {
        const url = queue.shift();

        if (!visited.has(url)) {
            await download(url);
        }
    }

    console.log("\nHOÀN TẤT");
    console.log("Đã kiểm tra:", visited.size, "URL");
    console.log("Thư mục:", ROOT);
}

main();
