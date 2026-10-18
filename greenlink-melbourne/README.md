# GreenLink Melbourne

A Vue application for exploring demonstration environmental projects, registering volunteer interest and reviewing registrations as an administrator.

- **Live website:** https://greenlink-melbourne-tanger74ing.pages.dev/
- **Email backend:** https://greenlink-email-api.yuukiasuna020227.workers.dev/
- **Repository:** https://github.com/cryptedcore/greenlink-melbourne

## Features

- Firebase email/password registration, login and logout.
- Protected Firestore user profiles and an administrator route.
- Volunteer registration saved to Firestore and displayed in the admin dashboard.
- Searchable and sortable project and registration tables, with ten records per page.
- Project ratings and averages held for the current page session.
- Administrator email composition with one PDF, CSV or TXT attachment, sent through a Cloudflare Worker and SendGrid.

Project listings are demonstration content. Ratings are not saved across page reloads or shared between users.

## Run locally

Use Node.js `^22.18.0` or `>=24.12.0`, as specified in `package.json`.

```sh
npm ci
npm run dev
```

The local app uses the Firebase project configured in `src/firebase.js`. Its browser configuration is public; access to data is controlled by Firebase Authentication and Firestore Security Rules. Do not put the SendGrid API key in Vue, a `VITE_` variable or the repository.

## Build and checks

```sh
npm run build
node --test tests/admin-email.test.mjs cloudflare/email/worker.test.mjs
```

The build output is `dist/`. The 22 email checks mock external requests and do not send email. The production build currently reports a bundle-size warning; it completes successfully.

## Frontend deployment

The live site was published on 18 October 2026 through a **Cloudflare Pages direct upload** project named `greenlink-melbourne-tanger74ing`.

To publish a later version:

1. Run `npm ci` and `npm run build` in this application directory.
2. Open Cloudflare **Workers & Pages → greenlink-melbourne-tanger74ing** and create a new production deployment.
3. Upload the contents of `dist/`, or a ZIP with `index.html`, `assets/` and the public files at the archive root.
4. Deploy and check the permanent website URL above.

Pushing to GitHub does **not** redeploy this direct-upload site. Upload a new build after frontend changes. Vue uses history routing; the deployed site has no top-level `404.html`, allowing Cloudflare Pages to serve the app for direct links such as `/projects` and `/login`.

## Email backend deployment

See [cloudflare/email/README.md](cloudflare/email/README.md) for deployment, authentication, attachment limits and provider setup. Its production `ALLOWED_ORIGINS` setting includes:

```text
http://localhost:5173,http://127.0.0.1:5173,https://greenlink-melbourne-tanger74ing.pages.dev
```

The sender is `greenlink@tanger74ing.me`, using the domain authenticated in SendGrid. The SendGrid key remains a Cloudflare secret. The Worker checks the Firebase user's protected administrator profile before sending.

## Verification and remaining checks

On 18 October 2026, the production build succeeded and the public home, project and registration views loaded. Project search, ten-row pagination and direct refresh of `/projects` worked. The email backend returned `204` for the hosted origin's preflight and `401` for an unauthenticated send request.

The user previously confirmed receipt of an email sent from the local admin form and opened its TXT attachment. That mailbox classified the email as spam. SendGrid's `202` response means accepted for delivery; it does not guarantee inbox placement.

The user also confirmed that signing in with the existing administrator account on the public website loads the Admin Dashboard. Before recording the submission demonstration, verify its registration table and send an email with an attachment from the hosted form. Use an existing account and enter its password only on the website.
