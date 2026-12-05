// Removes Claude attribution from the Pull Request, issue or comment that started the workflow run.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { stripAttribution } from '../attribution/index.mjs';

/** The API object an event is about, and the method that edits it. */
export function target(event) {
  if (event.review) return { url: `${event.pull_request.url}/reviews/${event.review.id}`, method: 'PUT' };
  const subject = event.comment ?? event.pull_request ?? event.issue;
  return { url: subject.url, method: 'PATCH' };
}

/** The fields of `subject` that need cleaning, with their clean values. */
export function changes(subject) {
  return Object.fromEntries(
    ['title', 'body']
      .filter((field) => subject[field] && stripAttribution(subject[field]) !== subject[field])
      // GitHub refuses an empty comment or review.
      .map((field) => [field, stripAttribution(subject[field]) || '(removed)']),
  );
}

async function request(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${url}: ${response.status}`);
  return response.json();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { url, method } = target(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
  // Read it again: the event payload can be older than the last edit.
  const update = changes(await request(url));
  if (Object.keys(update).length > 0) {
    await request(url, { method, body: JSON.stringify(update) });
    console.log(`Removed Claude attribution from ${Object.keys(update).join(', ')} of ${url}`);
  }
}
