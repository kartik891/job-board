import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadSavedJobs, writeSaved, removeSaved } from "../lib/saved.js";
import { createApp } from "../server.js";

// Create an isolated directory for each test.
async function setup() {
    const directory = await mkdtemp(join(tmpdir(), "job-board-test-"));

    const savedPath = join(directory, "saved.json");
    const jobsPath = join(directory, "jobs.json");

    await writeFile(savedPath, "[]");

    await writeFile(jobsPath, JSON.stringify([
        {
            id: "j1",
            title: "Software Engineer Intern",
            company: "ABC",
            location: "Pune"
        },
        {
            id: "j2",
            title: "Backend Developer",
            company: "XYZ",
            location: "Mumbai"
        }
    ]));

    return { directory, savedPath, jobsPath };
}

// Start the server on an available port.
async function startServer(options) {
    const server = createApp(options);

    await new Promise((resolve) => {
        server.listen(0, resolve);
    });

    const baseUrl = `http://localhost:${server.address().port}`;

    return { server, baseUrl };
}

async function closeServer(server) {
    await new Promise((resolve, reject) => {
        server.close((err) => {
            if (err) reject(err);
            else resolve();
        });
    });
}


// ---------------- STORAGE TESTS ----------------

test("loads an empty saved jobs file", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    assert.deepEqual(await loadSavedJobs(savedPath), []);
});

test("saves a job successfully", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    await writeSaved("j1", savedPath);

    assert.deepEqual(await loadSavedJobs(savedPath), ["j1"]);
});

test("does not save duplicate jobs", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    await writeSaved("j1", savedPath);
    await writeSaved("j1", savedPath);
    await writeSaved("j1", savedPath);

    assert.deepEqual(await loadSavedJobs(savedPath), ["j1"]);
});

test("saves multiple different jobs", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    await writeSaved("j1", savedPath);
    await writeSaved("j2", savedPath);

    assert.deepEqual(await loadSavedJobs(savedPath), ["j1", "j2"]);
});

test("removes a saved job", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    await writeSaved("j1", savedPath);
    await writeSaved("j2", savedPath);

    await removeSaved("j1", savedPath);

    assert.deepEqual(await loadSavedJobs(savedPath), ["j2"]);
});

test("removing an unsaved job does not affect other jobs", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    await writeSaved("j1", savedPath);
    await removeSaved("j2", savedPath);

    assert.deepEqual(await loadSavedJobs(savedPath), ["j1"]);
});

test("saved jobs persist in the JSON file", async (t) => {
    const { directory, savedPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    await writeSaved("j1", savedPath);

    // Read the file again, simulating a fresh server load.
    const saved = JSON.parse(await readFile(savedPath, "utf8"));

    assert.deepEqual(saved, ["j1"]);
});


// ---------------- API TESTS ----------------

test("saved jobs API supports POST, GET and DELETE", async (t) => {
    const { directory, savedPath, jobsPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    const { server, baseUrl } = await startServer({
        jobsPath,
        savedPath
    });

    t.after(() => closeServer(server));

    // Save a job.
    let response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j1" })
    });

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), ["j1"]);

    // Saving the same job again should not create duplicates.
    response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j1" })
    });

    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), ["j1"]);

    // Save another job.
    response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j2" })
    });

    assert.equal(response.status, 201);

    // Retrieve saved jobs.
    response = await fetch(`${baseUrl}/api/saved`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), ["j1", "j2"]);

    // Remove a saved job.
    response = await fetch(`${baseUrl}/api/saved/j1`, {
        method: "DELETE"
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), ["j2"]);

    // Verify the job was actually removed.
    response = await fetch(`${baseUrl}/api/saved`);

    assert.deepEqual(await response.json(), ["j2"]);
});

test("POST returns 404 for an unknown job ID", async (t) => {
    const { directory, savedPath, jobsPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    const { server, baseUrl } = await startServer({
        jobsPath,
        savedPath
    });

    t.after(() => closeServer(server));

    const response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "unknown" })
    });

    assert.equal(response.status, 404);

    const body = await response.json();

    assert.ok(body.error);
    assert.deepEqual(await loadSavedJobs(savedPath), []);
});

test("POST rejects missing or invalid job IDs", async (t) => {
    const { directory, savedPath, jobsPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    const { server, baseUrl } = await startServer({
        jobsPath,
        savedPath
    });

    t.after(() => closeServer(server));

    const invalidInputs = [
        {},
        { jobId: "" },
        { jobId: "   " },
        { jobId: 123 },
        { jobId: null }
    ];

    for (const input of invalidInputs) {
        const response = await fetch(`${baseUrl}/api/saved`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(input)
        });

        assert.equal(response.status, 400);
    }
});

test("POST rejects malformed JSON", async (t) => {
    const { directory, savedPath, jobsPath } = await setup();
    t.after(() => rm(directory, { recursive: true, force: true }));

    const { server, baseUrl } = await startServer({
        jobsPath,
        savedPath
    });

    t.after(() => closeServer(server));

    const response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{ invalid json"
    });

    assert.equal(response.status, 400);
});
