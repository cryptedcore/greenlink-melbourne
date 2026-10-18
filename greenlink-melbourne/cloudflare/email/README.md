# GreenLink email backend

This standalone JavaScript file runs in a Cloudflare Worker. The Vue admin email form calls it using the current Firebase user's ID token. An administrator can compose an email and attach one PDF, CSV or TXT file of up to 256 KiB.

## Deploy through the Cloudflare editor

1. Open `worker.js` in this folder and copy its entire contents.
2. In Cloudflare, open **Workers & Pages → greenlink-email-api → Edit code**.
3. Replace the entire contents of Cloudflare's `worker.js` with this file and select **Deploy**.
4. Open `https://greenlink-email-api.yuukiasuna020227.workers.dev/` in a browser. Expect:

   ```json
   {"message":"GreenLink email API is running."}
   ```

That GET response checks the deployment. It does not send an email or verify SendGrid delivery. The admin dashboard includes the Vue email form; test actual delivery to an inbox you control.

## Worker settings

| Setting | Type | Value |
| --- | --- | --- |
| `SENDGRID_API_KEY` | Secret | The SendGrid credential with Mail Send permission; enter only in Cloudflare |
| `SENDGRID_FROM_EMAIL` | Text or Secret | `greenlink@tanger74ing.me`, using the domain authenticated in SendGrid |
| `ALLOWED_ORIGINS` | Text | `http://localhost:5173,http://127.0.0.1:5173,https://greenlink-melbourne-tanger74ing.pages.dev` |

The default origins are `http://localhost:5173` and `http://127.0.0.1:5173`. The production setting also includes the hosted Vue origin shown above. When changing the frontend hostname, update this exact origin without a trailing slash. CORS restricts browsers; it does not replace authentication.

The Firebase project ID is the public project identifier already used by GreenLink: `greenlink-melbourne-a3-92680`. No Firebase service-account credential is needed.

## How admin access is checked

1. The browser sends `Authorization: Bearer <Firebase ID token>`.
2. The Worker decodes the token's `sub` field only to choose the user's profile document path. Decoding a JWT does not authenticate it.
3. The Worker sends that same token to the fixed GreenLink project's Firestore REST API. Firestore verifies the token and applies the existing `/users/{userId}` owner-read Security Rules.
4. The Worker checks `role` from the authenticated server response. Only `admin` may send; a role supplied by the browser is never trusted.
5. SendGrid receives the server-configured sender, one validated recipient, plain-text subject/body and validated attachment. The SendGrid key is never returned to Vue.

This relies on the existing protected user profiles: users may create only a `user` profile and cannot update their own role. Admin assignment remains a trusted operation in the Firebase console.

## API contract for the Vue form

`POST /send-email`, JSON body:

```json
{
  "to": "an-inbox-you-control@example.com",
  "subject": "GreenLink volunteer information",
  "message": "Please see the attached project information.",
  "attachment": {
    "filename": "project-guide.txt",
    "content": "R3JlZW5MaW5rIHZvbHVudGVlciBndWlkZQ=="
  }
}
```

Attachment content is Base64 without a `data:` prefix. Its MIME type is derived from the extension. Filenames must use letters, numbers, spaces, dots, underscores or hyphens. Subject length is at most 150 characters and message length is at most 5,000 characters.

A `202` response means SendGrid accepted the message for delivery, not that it reached the recipient's inbox. Check the inbox/spam folder and SendGrid Activity to demonstrate delivery. An uncertain network result is not automatically retried, to avoid duplicate messages.

## Validation

The companion checks use Node's built-in test runner and mock every external fetch. They send no real emails and use no real credentials.

From the GreenLink project directory:

```sh
node --test tests/admin-email.test.mjs cloudflare/email/worker.test.mjs
```

The 22 checks cover admin access, token rejection by Firestore, CORS, attachment validation and size limits, bounded JSON requests, SendGrid payload mapping, provider failures, safe redirect handling, client/server integration, form submission state and account changes. All external requests are mocked; these checks do not prove live inbox placement.

## Live verification

On 18 October 2026, the user verified `tanger74ing.me` in SendGrid, deployed the Worker with `greenlink@tanger74ing.me` as its sender, and sent an email from the GreenLink admin form. The recipient received the message, downloaded `test-attachment.txt` and opened it with the expected contents. The mailbox subsequently classified the message as spam, so check the spam/junk folder during demonstrations.

The previous Monash sender address was rejected because the university domain had not authorised SendGrid under its DMARC policy. Use the authenticated project domain for the sender; the recipient may be another address. Domain authentication improves deliverability but does not guarantee inbox placement.

## Official references

- [Firebase: Firestore REST authentication and Security Rules](https://firebase.google.com/docs/firestore/use-rest-api#authentication_and_authorization)
- [SendGrid: Mail Send and attachment format](https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send)
- [Cloudflare: private Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
