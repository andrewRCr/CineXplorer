# ADR-058: Set a Content Security Policy on the App's Pages

## Status

Accepted (2026-12-07)

## Context

The app keeps its access token in Web storage, where any script running on the site's origin can read it. React
escapes what it renders, and the backend validates input, but nothing limits what a page runs or loads if a script
ever gets in. The authentication strategy lists a Content Security Policy among its defenses against cross-site
scripting, and none was set: the production server sends `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy` and `Cross-Origin-Opener-Policy`, and nothing else limits a page.

The production server, Caddy, serves the built app's static files: one `index.html` for every page route, and hashed
files under `/assets/`. What the app needs from a policy:

- **Scripts.** The built modules come from the site. `index.html` also runs two inline scripts before the app loads:
  one sets the page background from the stored theme to prevent a flash, the other shows a loading cover on return
  from Google or GitHub sign-in. The color-mode library's own bootstrap script is written as inert text and never
  runs.
- **Styles.** Chakra's styling inserts style elements as the app renders, and `index.html` has one inline style
  block.
- **Images.** Posters and backdrops come from TMDB's image servers. The build inlines small images, such as TMDB's
  logo, as `data:` addresses.
- **Sign-in.** Google and GitHub sign-in posts a form to the site, whose answer redirects to the provider. Chromium
  checks `form-action` against that redirect, so a policy listing only the site blocks both providers.
- **Connections.** The app calls only the site's own API.

The other pages on the origin come from the backend: the API, its documentation, the admin area and the sign-in
endpoints, which carry Django's headers.

Alternatives considered:

- **A nonce for scripts and styles**: each response would need a fresh value written into `index.html` and the
  policy, which a static file server doesn't do without templating every page, and Chakra's styling would need the
  value passed to its style cache.
- **Moving the inline scripts into files**: the policy would need no hashes, but the background script would wait
  for a request before the first paint it exists to protect.
- **Report-only first**: the browser would report violations without blocking. Before launch there are no users to
  report from, a reporting address would collect visitors' data, and switching to enforcement would take a second
  change.
- **One policy for every response on the origin**: the API documentation loads its scripts and styles from a CDN
  with an inline script, and the admin area is Django's own; one policy would either break them or loosen the app's.
- **Enforced on the app's pages, inline scripts by hash (chosen)**.

## Decision

We will send this enforced policy with every response the production server answers from `index.html`:

```text
default-src 'self'; script-src 'self' 'sha256-fLMBxYEcaNuS7Wy5EQPcWLrkYrgukyHS0akjkZaZ5C0='
'sha256-oSJoyOfB/lzcGUXbpsR5qZ85SFS+lGEA0QvnBOQvjnM='; style-src 'self' 'unsafe-inline';
img-src 'self' data: https://image.tmdb.org; object-src 'none'; base-uri 'none'; frame-ancestors 'none';
form-action 'self' https://accounts.google.com https://github.com
```

- **Scripts** run only from the site, plus `index.html`'s two inline scripts, allowed by the SHA-256 hashes of their
  text. A test of the production server's configuration hashes the inline scripts a browser runs and fails unless
  `script-src` lists exactly the site and those hashes, with no `script-src-elem` or `script-src-attr` beside it.
- **Styles** may be inline, since Chakra's styling inserts them as it renders.
- **Images** come from the site, `data:` addresses and TMDB's image servers.
- **Plugins** and a `<base>` element are refused, the pages can't be framed, and forms post only to the site or to
  the two sign-in providers; the configuration test holds `form-action` to those three.
- **Everything else**, such as connections and fonts, comes only from the site.
- **Scope.** The policy applies to the app's pages only. Responses from the backend keep the headers they have.
- **Checks.** The browser tests fail on any violation, and on staging a page opened directly must carry the committed
  policy. Locally the policy isn't set, so neither has anything to check; the staging run of the whole suite tests
  the policy on the deployed site.

## Consequences

### Positive

- A script injected into an app page doesn't run unless it comes from the site or matches one of the two hashes,
  and the page's own requests (`fetch`, XHR, WebSocket) reach only the site.
- The site's pages can't be framed by another site, through `frame-ancestors` as well as `X-Frame-Options`.
- A missed resource fails the staging run instead of breaking a page quietly.

### Negative

- The policy doesn't protect the token from a script that does run on the origin: it can read Web storage, then
  carry what it read away by leaving the page for another address, loading a TMDB image or posting a form to a
  sign-in provider. Its protection is keeping injected scripts from running.
- Inline styles stay allowed, so an injected style element could still change how a page looks.
- Changing either inline script in `index.html` means updating its hash in the production server's configuration;
  the configuration test names the mismatch.
- A new image host, font or sign-in provider needs the policy changed first.

### Risks

- The automated checks run Chromium only, so Firefox and WebKit first meet the policy when someone uses staging in
  them.
- The API documentation still loads its scripts from a CDN on the same origin, which this policy doesn't cover. It
  is tracked as its own change.

**Amendment (2026-12-10):** The risk from the API documentation is closed on deployed sites: its page is served only in
development, so staging and production no longer load scripts from a CDN.

**Amendment (2026-12-14):** [ADR-065](adr-065-put-marquees-pale-cream-on-the-page-and-fill-fields.md) changes the
first-paint background in `index.html`'s first inline script, so that script's hash in the Decision's policy is now
`'sha256-1xGku9OzBDb3ioDmbeJtTdbSYBJ5paWL8wOuf4bLOKQ='` in place of
`'sha256-fLMBxYEcaNuS7Wy5EQPcWLrkYrgukyHS0akjkZaZ5C0='`. The hashes follow the inline scripts' text, as the
configuration test checks.

**Amendment (2026-12-26):** The first inline script now chooses between the saved palette's light and dark
backgrounds, so its hash in the policy is now `'sha256-OJpSTcfWNZSjppbnY5rMte9s3Wuq2nQ5pl9g8sLTiSU='` in place of
`'sha256-1xGku9OzBDb3ioDmbeJtTdbSYBJ5paWL8wOuf4bLOKQ='`.
