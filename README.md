# Portafy

A builder for résumés, cover letters and simple portfolio pages. You fill in your details once, pick a template, and reuse them across documents.

## What's there

- Résumés: create, edit, duplicate and delete, from a set of templates
- Cover letters tied to a résumé, with a company, position and job description
- Portfolio pages with their own short name (slug), which you can publish or hide
- A dashboard with counts for each kind of document
- Email sign-in

## Status

Work in progress. The web app has the dashboard, templates and the résumé editor. The API also covers cover letters and portfolios, but their pages aren't built yet. "Generate with AI" for cover letters builds the prompt from the résumé and the job description, then saves placeholder text: it isn't connected to a model yet.

## Stack

Next.js for both the web app and the API, oRPC, PostgreSQL with Drizzle, and Better Auth, in a Turborepo monorepo.

```
apps/web      Next.js front end
apps/server   API: résumés, cover letters, portfolios, templates, users
```

## Running it

```bash
pnpm install
cp apps/server/.env.example apps/server/.env   # then fill it in
pnpm db:push
pnpm dev
```

The web app runs on http://localhost:3001 and the API on http://localhost:3000.
