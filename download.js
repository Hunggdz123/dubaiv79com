
const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");

const BASE_URL = "https://v79govip.com/";
const OUTPUT = "source";

const downloaded = new Set();

function getLocalPath(url) {
    const parsed = new URL(url);
    let pathname = decodeURIComponent(parsed.pathname);

    if (pathname.endsWith("/")) pathname += "index.html";

    return path.join(OUTPUT, parsed.hostname, pathname);
}

async function downloadFile(url) {
    if (downloaded.has(url)) return;
    downloaded.add(url);

    try {
        const response = await axios.get(url, {
            responseType: "arraybuffer",
            timeout: 20000,
            headers: {
                "User-Agent": "Mozilla/5.0"
            }
        });

        const filePath = getLocalPath(url);
        fs.mkdirSync(path.dirname(filePath), {
            recursive: true
        });

        fs.writeFileSync(filePath, response.data);

        console.log("Đã tải:", url);
    } catch (error) {
        console.log("Lỗi:", url, error.message);
    }
}

async function main() {
    try {
        console.log("Đang tải website...");

        const response = await axios.get(BASE_URL, {
            headers: {
                "User-Agent": "Mozilla/5.0"
            },
            timeout: 30000
        });

        const html = response.data;
        const $ = cheerio.load(html);

        const resources = new Set();

        $("script[src], link[href], img[src]").each((i, el) => {
            const src =
                $(el).attr("src") ||
                $(el).attr("href");

            if (!src) return;

            try {
                const url = new URL(src, BASE_URL);

                if (url.protocol === "http:" ||
                    url.protocol === "https:") {
                    resources.add(url.href);
                }
            } catch {}
        });

        const htmlPath = path.join(
            OUTPUT,
            "v79govip.com",
            "index.html"
        );

        fs.mkdirSync(path.dirname(htmlPath), {
            recursive: true
        });

        fs.writeFileSync(htmlPath, html);

        console.log("Đã lưu HTML.");
        console.log("Tổng tài nguyên:", resources.size);

        for (const url of resources) {
            await downloadFile(url);
        }

        console.log("\nHOÀN TẤT!");
        console.log("Kiểm tra thư mục source.");
    } catch (error) {
        console.log("Không thể tải website:", error.message);
    }
}

main();
