# Uroo Architecture

## Overview

Uroo is organized as a modular monorepo with a Django REST API backend and a Next.js frontend. The design keeps domain logic in the backend and separates data, validation, and presentation.

## Backend modules

- `accounts`: authentication and user-related service support
- `businesses`: business records and operational configuration
- `customers`: customer records and relationship validation
- `documents`: quotations, invoices, receipts, and document numbering logic
- `payments`: payment records and associated financial movement
- `reporting`: summary and analytical endpoints

## Frontend modules

The frontend is structured around business-oriented pages:

- Dashboard
- Businesses
- Customers
- Quotations
- Invoices
- Receipts
- Payments
- Reports
- Settings

## Design principles

- Tenant-scoped workspaces with membership roles and explicit selection for multi-workspace users
- Business profiles and their customers, documents, and payments remain inside the owning workspace
- Decimal-based monetary calculations on the backend
- API versioning under `/api/v1/`
- Validation of workspace and business relationships at API and model boundaries
- SQLite for local development and PostgreSQL configuration support

## Security posture

- Secret values are loaded from environment variables
- CORS and CSRF are configured explicitly
- The system encourages Django admin authentication for administrative access
- Document access is authenticated, workspace-scoped, and validated against the issued snapshot

## Current status

The application includes registration and session authentication, workspace-scoped business and customer management, quotations, invoices, payment allocation, PDF generation, and dashboard reporting. Email delivery, password reset, expenses, a general ledger, and PWA installation are not implemented.
