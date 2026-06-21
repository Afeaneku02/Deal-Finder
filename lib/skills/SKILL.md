External Services and API Inventory

Before committing changes that affect external services, Codex must create or update a list of used external services.

Look for services such as:

Render
Vercel
Supabase
Firebase
Stripe
Google Sheets API
Google Drive API
Google Calendar API
SendGrid
Twilio
Clerk
Auth0
NextAuth
OpenAI
AWS
Azure
Databricks
MongoDB Atlas
PostgreSQL
MySQL
Neon
PlanetScale
Railway
Netlify
Cloudinary
Resend
GitHub Actions
ngrok
Any webhook provider

The user may accidentally say “Velcro” when they likely mean “Vercel.” Codex should interpret this as Vercel unless the project proves otherwise.



Codex must identify:

Service name
What it is used for
Files that call it
Required environment variables
Whether the env vars are documented
Whether the code handles errors
Whether the code handles missing env vars
Whether the code validates API responses
Whether the service is used on frontend, backend, or both
Whether secrets are exposed to the client by mistake

Codex should maintain this list in a project file if one does not exist:
docs/external-services.md




# External Services Inventory
##Example:
## Service: Supabase

Purpose:
- Database
- Authentication
- Storage

Used in:
- src/lib/supabase.ts
- app/api/bookings/route.ts

Required environment variables:
- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY

Client-side safe:
- SUPABASE_URL
- SUPABASE_ANON_KEY

Server-only:
- SUPABASE_SERVICE_ROLE_KEY

Checks:
- Env vars documented in `.env.example`
- Server-only keys are not exposed to frontend
- API calls have error handling
- Failed responses are handled safely

Status:
- Pass / Needs Review / Fail

Repeat this for each service.



Never expose private keys with public prefixes.




This skill is basically your **Git safety officer**.

The biggest things it will force Codex to do are:

1. **Check the diff before committing**
2. **Run tests/build/lint before committing**
3. **Catch secrets before they hit GitHub**
4. **Track external services like Render, Vercel, Supabase, Stripe, Google Sheets, etc.**
5. **Make sure API keys are used safely**
6. **Avoid pushing unless you clearly said to push**
7. **Use a stronger process once you have paying customers**

One small correction: when you said **“Velcro”**, I think you meant **Vercel**, the deployment platform. I included that in the skill.