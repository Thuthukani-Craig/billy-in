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

## Local database

The default local configuration uses SQLite to keep the setup lightweight and easy for development.

## Database engines

SQLite is the default local database. The Django settings also support PostgreSQL through the `DB_ENGINE` and `DATABASE_*` environment variables. The production database and credentials are managed outside this repository.
