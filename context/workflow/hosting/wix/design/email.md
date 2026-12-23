# Wix email: form notifications and automations

Applies when: a lead notification email on Wix, Wix Automations, Send an email action, email template, reply-to the visitor, sender name, notifications@wix-forms.com, a visitor confirmation email, emails in the visitor's language, Email Marketing quota, OUT_OF_QUOTA, @wix/email-transmissions, triggered emails, a global email design, lead notifications stopped, quota used up by spam
Status: enforced
Builds on: `hosting/wix/design/forms.md`

## Index

- [owner-email] The owner's notification is an automation, designed in the dashboard
- [visitor-email] A confirmation to the visitor is a second automation
- [quota] The free plan sends 200 automated emails a month
- [code] Sending from code is a new package with an unverified scope
- [verify] Verify
- [sources] Sources

## [owner-email] The owner's notification is an automation, designed in the dashboard

- Wix Forms emails the owner through Wix Automations. Change it in the dashboard: Automations,
  the form's automation, Send an email. No code is involved.
- In that action: recipients, subject and text, layout and images (the Email Builder), dynamic
  fields placed in the text, sender name, preview and test. A recipient who is not a collaborator
  is added as a contact first.
- Reply-to set to the visitor (Dynamic reply-to, Contact email) needs an email field in the form.
- The sender address is fixed: `notifications@wix-forms.com`. Once the sender details change they
  cannot go back to the Wix default.
- There is no global design: each automation's email is styled on its own. Colour settings:
  unverified.

## [visitor-email] A confirmation to the visitor is a second automation

- Needs an email field in the form. Automations, Create Automation, trigger Form submitted (the
  new Wix Forms), Send an email, recipients from the trigger.
- In the visitor's language, neither way stated by Wix: one form per language with its own
  automation (uses the free plan's forms), or one form with a hidden language field and a
  Condition step that picks the email.

## [quota] The free plan sends 200 automated emails a month

- The free Email Marketing balance is 200 a month, reset on the first; triggering an automated
  email counts. Whether the default owner notification counts: unverified.
- A lead form with no captcha or rate limit lets a flood of valid leads use up the quota, and
  lead notifications stop. The choice: `[endpoint]` in `hosting/wix/design/forms.md`. Learned in
  practice.

## [code] Sending from code is a new package with an unverified scope

- `emailTransmissions.sendEmailTransmission` from `@wix/email-transmissions` sends HTML the code
  builds, needs the Manage Email Marketing scope (so `auth.elevate` on the server), a verified
  sender address, and counts against the same quota (`OUT_OF_QUOTA`). Whether the Astro
  integration's elevation carries that scope: unverified.
- Triggered emails do not fit a headless site: from the SDK they email only the current visitor.
- Code sends a second email: the form's automation keeps sending unless turned off.
- Prefer the dashboard: it covers text, layout, logo, fields and reply-to, keeps the template in
  the owner's hands after handover, and leaves CI unable to send email. An agent never changes
  dashboard settings; the owner does.

## [verify] Verify

- One real submission sends the owner's email with the designed template.
- With a confirmation, the visitor gets it in their language.

## [sources] Sources

- support.wix.com/en/article/receiving-email-notifications-for-form-submissions: recipients,
  reply-to, the fixed sender.
- support.wix.com/en/article/the-new-automation-builder-customizing-automated-emails: template,
  layout, sender name.
- support.wix.com/en/article/email-marketing-request-setting-a-global-design-for-all-automated-emails:
  no global design.
- support.wix.com/en/article/wix-forms-creating-automated-responses-for-form-submissions: the
  visitor confirmation.
- support.wix.com/en/article/about-your-monthly-email-marketing-balance: the quota.
- dev.wix.com/docs/api-reference/business-management/marketing/emails/email-transmission-v1/introduction:
  the code path.
