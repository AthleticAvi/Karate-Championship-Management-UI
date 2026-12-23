# Wix Forms: leads from a headless site

Applies when: a contact or lead form on Wix Headless, Wix Forms, @wix/forms, submissions.createSubmission, formId, field target, wix.form_app.form, SUBMISSION_VALIDATION, errorPath, errorType, CONFIRMED, PENDING submission, auth.elevate, a form not visible in the dashboard, free plan form limits, a honeypot, spam on a lead endpoint, a lead flood, no rate limit, captchaToken, lead notifications stopped
Status: enforced
Builds on: `design/layers.md`, `design/logging.md`, `design/web-ui.md`

## Index

- [app] Use the New Wix Forms app
- [config] The form ID and field targets are configuration
- [submit] The call, and who it runs as
- [errors] Errors and status
- [endpoint] The site's endpoint in front of Wix
- [unverified] Settle with one real submission
- [verify] Verify
- [sources] Sources

## [app] Use the New Wix Forms app

- Wix Forms has an Old and a New app; only the New one (app ID
  `225dd912-7dea-4738-8688-4b8c6955ffc2`) takes these submissions. Add it from the dashboard,
  Apps, App Market.
- The form lives in Wix: built in the dashboard under Forms & Submissions, or by API in the
  namespace `wix.form_app.form`. A form in any other namespace is invisible in the dashboard.
- The free plan allowed 4 forms and 10 input fields per form. Count forms before planning one per
  language or per page.

## [config] The form ID and field targets are configuration

- The site sends the form's ID and each field's `target`, its fixed storage key. Targets are not
  shown in the dashboard; read them with the Get Form API.
- Keep the ID and targets in a config file, not in code. Empty means not configured: the endpoint
  answers "not configured" without calling Wix, so the site builds and tests before the form
  exists.

## [submit] The call, and who it runs as

- `submissions.createSubmission` from `@wix/forms`, with
  `{ formId, submissions: { <target>: <value> } }` and an optional `captchaToken`.
- In the Astro integration the SDK is already authenticated, as the visitor. A call that needs more
  runs on the server inside `auth.elevate` from `@wix/essentials`. Wix's own docs disagree on
  whether a visitor may create a submission: if the first real submission logs a permission
  error, elevate.
- Fields of the `CONTACTS_*` types (phone is `CONTACTS_PHONE`, first name
  `CONTACTS_FIRST_NAME`) also create or update a contact in Contacts.

## [errors] Errors and status

- A rejected value fails the whole submission: `400 SUBMISSION_VALIDATION`, one entry per value
  with `errorPath` (the field `target`) and `errorType`. A key that is not a field `target` is
  rejected.
- Show messages from `errorType`, never `errorMessage`. Log Wix's error code only: its message
  can repeat what the visitor typed (`[never-log]` in `design/logging.md`).
- Wix Forms records its own submissions as `CONFIRMED`. Count only `CONFIRMED` as success: Wix
  deletes a `PENDING` submission that is never confirmed.

## [endpoint] The site's endpoint in front of Wix

- The browser posts to the site's own server route, which calls Wix; the Wix keys never reach the
  browser. Keep the checks and the mapping to targets apart from the Wix call, so tests pass a
  fake.
- The route repeats the browser's checks and refuses anything else: not JSON, over a small size
  limit read as a stream, an unknown key, a value out of range.
- A honeypot field, hidden from people and named so autofill does not fill it, drops naive bots:
  answer success, drop, log the drop. Nothing else limits a script that posts valid leads unless
  a captcha or rate limit is added; Wix Forms' own spam handling is the rest.
- A flood of valid leads uses up the monthly email quota and stops lead notifications: `[quota]`
  in `hosting/wix/design/email.md`. The choice: Wix Forms' captcha (`captchaToken` on
  `createSubmission`), or Wix's spam handling alone. Learned in practice.
- A POST-only route and a static test build: `[test-build]` in
  `web-frameworks/astro/tooling/build.md`.

## [unverified] Settle with one real submission

Unverified until one real submission on a preview, after the form exists:

- That a visitor-level call may create the submission (`[submit]`).
- Which status comes back.
- That a submission sent through the API, not a form Wix renders, starts the owner's email
  automation (`hosting/wix/design/email.md`).

## [verify] Verify

- The submission shows under the form's submissions in the dashboard, and the email arrives.
- The endpoint's log holds no visitor value, only Wix error codes.
- With the config empty, the site builds and the endpoint answers "not configured".

## [sources] Sources

- dev.wix.com/docs/api-reference/crm/forms/skills/create-form: the app, namespace, targets, field
  types, free plan limits.
- dev.wix.com/docs/api-reference/crm/forms/form-submissions/create-submission and
  .../introduction: the call, validation errors, statuses.
- dev.wix.com/docs/go-headless/wix-managed-headless/full-integration-astro/about-the-astro-integration:
  the SDK runs as the visitor.
- Learned in practice: the endpoint served by Wix hosting on a preview, the config-driven form ID.
