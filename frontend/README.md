# Uroo web application

This folder contains Uroo's Next.js frontend. Application routes are in `src/app`; shared navigation and authentication UI are in `src/components`; the same-origin Django API helper is in `src/lib/api.ts`. The product wordmark is currently served from `public/uroo-logo.svg`.

## Run locally

Start Django on `127.0.0.1:8000`, then run:

```bash
npm install
npm run dev
```

The app is available at `http://localhost:3000`. Local API calls use the Next.js rewrite to Django. Set `NEXT_PUBLIC_API_URL` only when the frontend and API are intentionally hosted on separate origins.

## Validate

```bash
npm run lint
npx tsc --noEmit
npm run build
```

For the GitHub Pages preview, the build reads `GITHUB_REPOSITORY` to derive the project path. The repository name and hosted domain remain external deployment settings.
