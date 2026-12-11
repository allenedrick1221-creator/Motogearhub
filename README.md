# MotoGearHub

Plain HTML, CSS, and JavaScript e-commerce storefront, admin dashboard, and owner portal connected to Supabase.

## Run on Localhost

1. Make sure [Node.js](https://nodejs.org/) is installed.
2. Open a terminal in this folder (`MotoGearHub-Vanilla`) and run:

```bash
node server.js
```

3. Open your browser to:

```
http://localhost:3000
```

## Environment Configuration

Copy `js/env.example.js` to `js/env.js` (gitignored) and fill in your Supabase keys, or set Vercel environment variables:
- `SUPABASE_URL` — Your Supabase Project URL
- `SUPABASE_ANON_KEY` — Your Supabase Publishable (`anon`) Key

Never commit the Supabase `service_role` or secret key.
