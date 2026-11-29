# Uroo Database Design

## Core entities

### Tenant and membership

Tenant is the workspace ownership boundary. Membership associates a user with a tenant and a role.

### Business

Stores business profile details, branding, accounting configuration, and document numbering state.

### Customer

Stores customer names, contact details, customer type, and the business association.

### Document

Supports quotation, invoice, and receipt records with line items and financial totals.

### Payment

Represents a recorded real payment and links to the receipt or invoice context.

## Key constraints

- A document must be associated with a valid business.
- A customer must belong to the same business as the document.
- Business numbering is tracked independently for quotation, invoice, and receipt sequences.
- Historical document data is retained even if a customer profile is edited later.

## Database engines

SQLite remains the default for local development. Production deployments must use PostgreSQL; Django settings deliberately reject SQLite when `DEBUG=False` so a serverless deployment cannot silently fall back to a non-persistent local database.

The backend supports PostgreSQL through these environment variables:

| Variable | Purpose |
| --- | --- |
| `DB_ENGINE` | Set to `postgresql` |
| `DATABASE_NAME` | Database name supplied by the PostgreSQL provider |
| `DATABASE_USER` | Database role/user |
| `DATABASE_PASSWORD` | Database password; keep it in hosting secrets |
| `DATABASE_HOST` | Database hostname only, without scheme or port |
| `DATABASE_PORT` | Usually `5432` |
| `DATABASE_SSLMODE` | Defaults to `require`; use the provider's recommended TLS mode |
| `DATABASE_CONNECT_TIMEOUT` | Connection timeout in seconds; defaults to `10` |

For Neon, use the connection details for the project database and keep SSL enabled. Do not commit a connection string, password, or any production credential to the repository.

## Production setup

1. Create a managed PostgreSQL database and obtain its connection details.
2. Add the variables above to the backend hosting project's Production environment. Set `DB_ENGINE=postgresql` and `DATABASE_SSLMODE=require`.
3. Redeploy the backend so the new environment is loaded.
4. Run Django migrations against that production database using the repository's deployment/migration procedure.
5. Verify the database connection and authentication endpoints before enabling normal use.

The database schema is created by Django migrations. Creating a hosted database alone does not create the application's tables. If the application previously used a local SQLite database, its records are not automatically copied to PostgreSQL.
