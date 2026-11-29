# Production media storage

Vercel's function filesystem is read-only and ephemeral. Do not use Django's
local FileSystemStorage for production uploads.

## Configure Cloudinary

1. Create or open a Cloudinary account and copy its API environment URL from
   the Cloudinary dashboard.
2. In the **Vercel project that deploys the Django backend**, add an environment
   variable named `CLOUDINARY_URL`.
3. Set its value to the Cloudinary URL in the form
   `cloudinary://<API_KEY>:<API_SECRET>@<CLOUD_NAME>`. Keep this value secret;
   do not commit it or add it to the frontend project.
4. Enable it for Production (and Preview if those deployments need uploads),
   save the variable, and redeploy the backend.

When `CLOUDINARY_URL` is configured, Django uses the Cloudinary-backed storage
class for uploaded media. Business logo URLs remain served through the
authenticated business-logo endpoint, preserving workspace membership checks.

Local development without `CLOUDINARY_URL` continues to use Django's local
filesystem storage. On Vercel, logo uploads are rejected with a clear HTTP 400
validation message if Cloudinary is not configured; business creation without
a logo remains available. This prevents the previous HTTP 500 caused by
attempting to write beneath the read-only `/var/task` directory.

No database migration is required: the existing ImageField stores the
Cloudinary public ID in the same database column previously used for the
filesystem path.
