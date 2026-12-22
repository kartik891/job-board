const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved-jobs");
const message = document.getElementById("message");

let saved = new Set();

async function api(path, option) {
	try {
		const response = await fetch(path, option);
		const data = await response.json();
		if (!response.ok) {
			message.textContent = data.error ?? "Something went wrong";
			return null;
		}
		message.textContent = "";
		return data;
	} catch (err) {
		console.log(err);
		message.textContent = "Could not reach the server";
		return null;
	}
}

function findJob(jobs, id) {
	return jobs.find(j => j.id === id) ?? null;
}

async function removeSaved(jobId) {
	const result = await api(`/api/saved/${encodeURIComponent(jobId)}`, {
		method: "DELETE"
	})

	if (result !== null) {
		saved.delete(jobId);
		await showSaved();
		await show(search.value);
	}
}


function addButton(title, onClick) {
	const butt = document.createElement("button");
	butt.type = "button";
	butt.textContent = title;
	butt.addEventListener("click", onClick)
	return butt;
}

async function addToSaved(jobId) {
	const result = await api("/api/saved", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ jobId })
	})

	if (result !== null) {
		await showSaved();
		await show(search.value);
	}
}

async function show(query = "") {
	const res = await fetch(`/api/jobs?q=${encodeURIComponent(query)}`);
	const jobs = await res.json();
	list.innerHTML = "";
	for (const job of jobs) {
		const li = document.createElement("li");
		li.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
		const isPresent = saved.has(job.id);
		const button = addButton(isPresent ? "Saved" : "Save", () => addToSaved(job.id));
		button.disabled = isPresent;
		li.appendChild(button);
		list.append(li);
	}
}

async function showSaved() {
	const savedResponse = await fetch("/api/saved");
	const availableResponse = await fetch("api/jobs");

	const savedIds = await savedResponse.json();
	const availableJobs = await availableResponse.json();

	let jobs = [];

	for(const id of savedIds){
		const job = findJob(availableJobs, id);

		if(job !== null){
			jobs.push(job);
		}
	}

	savedList.innerHTML = "";

	if (jobs.length === 0) {
		savedList.innerText = "No saved Jobs Yet";
	}

	for (const job of jobs) {
		saved.add(job.id);
		const li = document.createElement("li");
		li.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
		const button = addButton("Remove", () => removeSaved(job.id));
		li.appendChild(button);
		savedList.append(li);
	}
}

search.addEventListener("input", () => show(search.value));
await showSaved();
await show();