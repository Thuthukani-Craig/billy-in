# Uroo

Uroo is a business management and invoicing workspace for small businesses. It brings business profiles, customer records, quotations, invoices, payments, and financial summaries together while keeping each workspace's records separate.

## Technology

- Frontend: Next.js, React, TypeScript, Tailwind CSS
- Backend: Django and Django REST Framework
- Database: SQLite for local development; PostgreSQL configuration is supported
- Documents: server-rendered invoice and quotation PDFs

## Project structure

```text
.
├── backend/
│   ├── uroo/             Django project settings and entry points
│   ├── accounts/         Accounts, workspaces, and access control
│   ├── businesses/       Business profiles and uploaded business logos
│   ├── customers/        Customer records
│   ├── documents/        Quotations, invoices, snapshots, and PDFs
│   ├── payments/         Payment records and allocations
│   ├── reporting/        Workspace reporting endpoints
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── public/            Uroo wordmark and static assets
│   └── src/app/           Next.js application routes
├── docs/
└── README.md
```

## Local development

Use two terminals from the project root.

### Backend

```cmd
cd backend
..\.venv\Scripts\python.exe -m pip install -r requirements.txt
if not exist .env copy .env.example .env
..\.venv\Scripts\python.exe manage.py migrate
..\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

### Frontend

```cmd
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:3000` and proxies API requests to the local Django server. Keep local secrets and environment files out of source control.

## Environment

Create `backend/.env` from `backend/.env.example` for local development. SQLite is the default. PostgreSQL can be selected with `DB_ENGINE=postgresql` and the `DATABASE_*` settings. Production hostnames, secrets, and service configuration must be set in the hosting environment; this repository's examples contain placeholders only.

## Tests and checks

From `backend/`:

```cmd
..\.venv\Scripts\python.exe manage.py check
..\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
..\.venv\Scripts\python.exe manage.py test
```

From `frontend/`:

```cmd
npm run lint
npx tsc --noEmit
npm run build
```

## Branding and document handling

Uroo provides the product interface and a small PDF attribution. Invoice headers continue to use the selected business's own name, details, and uploaded logo; Uroo branding does not replace a business's identity on its documents.

The frontend GitHub Pages preview derives its URL base from the repository name. Production domains and the GitHub repository name are managed outside this codebase and must be updated separately if they are renamed. The Django project package is `uroo`; historic migrations and compatibility keys are kept where changing them would risk existing data or browser state.

Email delivery, password-reset flows, and PWA installation are not currently implemented.
