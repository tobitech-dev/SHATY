# SHATY Corporate Website

A responsive corporate website for SHATY with a Node/Express backend and a password-protected content dashboard.

## Included
- Corporate homepage with company, technology, product, capability, innovation, principles, developer, newsroom, careers and contact sections.
- Responsive navigation, mega menus, search overlay, scroll reveal effects and reduced-motion support.
- LINKA product showcase.
- Contact form with server-side validation and rate limiting.
- Admin dashboard for creating, editing and deleting newsroom articles.
- Admin inbox for viewing enquiries and marking them read.
- Draft privacy and terms pages.
- Basic security headers, session cookie settings and login rate limiting.

## Requirements
- Node.js 18 or newer (Node 20 LTS recommended).
- npm.

## Run locally
1. Extract the ZIP.
2. Open the `SHATY` folder in VS Code.
3. Open a terminal in that folder.
4. Run `npm install`.
5. Copy `.env.example` to `.env`.
6. Change `ADMIN_PASSWORD` and `SESSION_SECRET` in `.env`.
7. Run `npm start`.
8. Visit `http://localhost:3000`.
9. Admin: `http://localhost:3000/admin`.

## Important security setup
Do not deploy with the example admin password or development session secret. Use a long unique password and a cryptographically random session secret. Set `NODE_ENV=production` on HTTPS hosting. The default Express MemoryStore is suitable only for local development/testing; configure a persistent session store before production. Add a real email delivery provider if you want contact submissions forwarded to an inbox. The current form stores messages in the server data file and displays them in the admin inbox.

## Deployment
The project can be deployed as a Node web service on Render:
- Build command: `npm install`
- Start command: `npm start`
- Add environment variables from `.env.example`.
- Use a persistent disk mounted at a suitable path or replace the JSON file store with a managed database. Without persistent storage, JSON content may be lost when the service restarts or redeploys.
- Configure a custom domain and HTTPS.

## Before public launch
- Replace any draft company statements with verified company information.
- Add official social media URLs and approved brand assets.
- Review privacy and terms pages with appropriate legal guidance.
- Add a production database, durable session store, email delivery and backup policy.
- Test the admin portal, contact form and mobile layouts on target devices.

## Project structure
- `index.html`: public homepage.
- `src/css/`: design tokens, layout, components and responsive rules.
- `src/js/main.js`: navigation, search, animations and contact form.
- `admin/`: admin interface.
- `server/index.js`: API and server.
- `server/data/`: runtime JSON data.
- `public/assets/`: brand assets.
