import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DEFAULT_PATH = fileURLToPath(new URL("../saved.json", import.meta.url));

export async function loadSavedJobs(path = DEFAULT_PATH) {
    try {
        return JSON.parse(await readFile(path, "utf8"));
    } catch (err) {
        if (err.code === "ENOENT") return [];
        throw err;
    }
}

async function updateFile(ids, path){
    const tmp = `${path}.tmp`;
    await writeFile(tmp, JSON.stringify(ids, null, 2));
    await rename(tmp, path);
}

async function readSaved(path = DEFAULT_PATH){
    try{
        const ids = await loadSavedJobs(path);
        return Array.isArray(ids) ? ids : [];
    } catch (err) {
        throw err;
    }
}

let queue = Promise.resolve();
async function change(path, updatedSaved){
    const run = queue.then(async () => {
        const curr = await readSaved(path);
        const after = updatedSaved(curr);

        if(after.length !== curr.length){
            await updateFile(after, path);
        }

        return after;
    })

    queue = run.catch(() => {});
    return run;
} 

export function writeSaved(jobId, path = DEFAULT_PATH) {
    return change(path, (ids) => (ids.includes(jobId) ? ids : [...ids, jobId]));
}

export function removeSaved(jobId, path = DEFAULT_PATH) {
    return change(path, (ids) => (ids.filter(id => id !== jobId)));
}

export function findSavedJob(jobs, id) {
  return jobs.find((job) => job.id === id) ?? null;
}
