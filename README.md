# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.
Added the 'Saved Jobs' section that allows user to mark the existing job listing for specific jobs.

## What is here

- Save the job listing by clicking the button present adjavent ot the job listing.
- View all the available jos and saved jobs on same page in their respective sections.
- Duplicate enteries are omitted from the saved list, displaying only the unqiue saved job listings based on jobIds.
- Persistant storage for saved jobs on server so they remain even after the page refresh (data is stored in saved.json file).
- Message in case of invalid requets and unavailable jobIds.

# API Endpoints
- `/api/saved` (POST Method): Save the job listing based on the jobId.
- `/api/saved` (GET Method): Retrieve all the saved job listings.
- `/api/saved/:jobId` (DELETE Method): Remove jobId from the saved list. 

## How to run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## Implementation Decision

Storing only the jobIds in the saved.json file instead of storing all the information about the jo listing. This prevents the stale enteries from the saved.json to being displayed to user in accordance with the actual job listings as jobIds are matched with available jobs for retrieving the information about job listing.
Helps keep the application lighweight too.

## Future Improvements

- Add user-specific saved jobs with authentication.
- Use database to map the userId and saved jobId for scalability and enhance user experience.
- Add filtering and searching for saved Jobs

## Tool usage

Used AI tools to assist with structuring the test case and better edge case handling.