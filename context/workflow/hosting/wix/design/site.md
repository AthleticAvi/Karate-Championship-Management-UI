# Wix site: plans, domains, handover and services

Applies when: a custom domain on Wix, Premium plan, Connect Domain plan, Wix name servers, pointing method, A record, CNAME, DNS propagation, MX records, transferring a Wix site to a client, Transfer site, Co-Owner, collaborators, Roles & Permissions, Manage headless settings, a blog the client edits in Wix, @wix/blog, listPosts
Status: enforced
Builds on: `hosting/wix/tooling/cli.md`

## Index

- [plans] A custom domain needs a Premium plan
- [domains] Connect an external domain
- [handover] Transfer to the client, collaborators for the developer
- [blog] A blog the client edits in Wix
- [verify] Verify
- [sources] Sources

## [plans] A custom domain needs a Premium plan

- Building and running on the free Wix address costs nothing. A custom domain needs a Premium
  plan; the cheapest that connects one is Connect Domain (keeps Wix ads, no custom favicon, not
  sold in every country). Whether Wix ads appear on a headless frontend: unverified.

## [domains] Connect an external domain

- From the site's dashboard, one of two ways:
  - Name servers, which Wix recommends: Wix then hosts the DNS and imports the existing MX
    records, so email keeps working. Check the MX records after the switch.
  - Pointing: DNS stays at the registrar; an A record for the root and a CNAME for `www`, with the
    values the dashboard shows.
- Either takes up to 48 hours. "Set a Domain for Wix-Hosted Pages" is for a frontend hosted
  elsewhere; it does not apply to Wix-managed hosting.

## [handover] Transfer to the client, collaborators for the developer

- Only the owner transfers: Site Actions, Transfer site. The recipient needs a Wix account on that
  email and has 3 days to accept. "Keep my role as Co-Owner" keeps the old owner as a
  collaborator. The new owner pays renewals; some Premium subscriptions cannot move.
- Unverified: that the transfer works for a headless site, and that `appId` and `siteId` in
  `wix.config.json` stay the same after it. Check `wix env pull` and a preview after a transfer.
- A collaborator invited under Settings, Roles & Permissions can, after their own `wix login`,
  run `wix env pull`, `wix preview` and `wix release`. Headless settings (OAuth apps, API keys)
  need a custom role with "Manage headless settings". The code still comes from the repository.

## [blog] A blog the client edits in Wix

- Wix Blog has an SDK: `posts.listPosts` from `@wix/blog` returns published posts only, up to 100
  per request, newest first with pinned posts first. It needs the Read Blog scope. The client
  writes in the dashboard; the site renders the posts on request.
- Not yet used in practice: whether the Astro integration's visitor identity carries the read
  scope, and how Wix's pages integration routes post pages. Prove it on a preview first.

## [verify] Verify

- After a domain change: the site answers on the domain over HTTPS and email still arrives.
- After a transfer: the new owner sees the site, and a collaborator can pull env and preview.

## [sources] Sources

- wix.com/blog/how-much-does-wix-headless-cost and
  support.wix.com/en/article/connect-domain-premium-plan-overview: plans.
- support.wix.com/en/article/pointing-vs-name-servers-domain-connection-methods and
  support.wix.com/en/article/connecting-a-domain-to-wix-using-the-pointing-method: domains.
- support.wix.com/en/article/transferring-a-site-to-another-wix-account: transfer.
- dev.wix.com/docs/go-headless/project-management/invite-collaborators: collaborators.
- dev.wix.com/docs/sdk/backend-modules/blog/posts/list-posts: the blog SDK.
