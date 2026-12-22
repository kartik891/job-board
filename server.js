// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";
import { loadSavedJobs, removeSaved, writeSaved } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(body));
}

async function readJson(req) {
    let body = "";

    for await (const chunk of req) {
        body += chunk;
    }

    try {
        const resp = JSON.parse(body);
        if (resp !== null) {
            return resp;
        }
    } catch {
        return null;
    }

}

export function createApp() {
    return createServer(async (req, res) => {
        try {
            const url = new URL(req.url ?? "/", "http://localhost");
            if (req.method === "GET" && url.pathname === "/api/jobs") {
                const jobs = await loadJobs();
                return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
            }

            if (req.method === "GET" && url.pathname === "/api/saved") {
                const saved = await loadSavedJobs();
                return sendJson(res, 200, saved);
            }

            if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
                const file = url.pathname === "/" ? "index.html" : "app.js";
                const type = file.endsWith(".html") ? "text/html" : "text/javascript";
                const body = await readFile(new URL(`./public/${file}`, import.meta.url));
                res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
                return res.end(body);
            }

            if (req.method === "POST" && (url.pathname === "/api/saved")) {
                const { jobId } = (await readJson(req)) ?? {};

                if (typeof jobId !== "string" || !jobId.trim()) {
                    return sendJson(res, 400, { error: "jobId is required" });
                }

                const jobs = await loadJobs();
                const job = await findJob(jobs, jobId);

                if (!job) {
                    return sendJson(res, 404, {
                        error: `JobId: ${jobId} Not Found`
                    })
                }

                await writeSaved(jobId);

                return sendJson(res, 201, await loadSavedJobs());
            }

            if (req.method === "DELETE" && url.pathname.startsWith("/api/saved/")) {
                let jobId;
                try {
                    jobId = decodeURIComponent(url.pathname.slice("/api/saved/".length));
                } catch {
                    return sendJson(res, 400, { error: "Invalid job id" });
                }
                await removeSaved(jobId);
                return sendJson(res, 200, await loadSavedJobs());
            }

            sendJson(res, 404, { error: "Not found" });
        } catch (err) {
            console.error(err);
            sendJson(res, 500, { error: "Something went wrong" });
        }
    });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
