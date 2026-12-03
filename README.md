# ArkLoom Web

The Hebrew-first website of ArkLoom, an Israeli studio building free, open-source, local-first desktop applications. The catalogue includes **כתיבה / KTIVA**, **תבונה / TEVUNA**, **אסופה / ASUFA**, **מידע / MEIDA**, **אמירה / AMIRA**, and **תמליל / TAMLIL**.

## Local preview

Use Node.js 24.22.0, the version pinned in CI.

```sh
npm ci
npm run build
python3 -m http.server 4191 --bind 127.0.0.1 --directory dist
```

Open <http://127.0.0.1:4191/>. The build writes `/`, `/apps/`, the six product routes, `/about/`, `/support/`, `/privacy/` and a custom 404 page.

```sh
npm test
```

## Contact delivery

The About form submits directly to the public ArkLoom Contact endpoint `https://formspree.io/f/xbgyrgka`. The form address is pinned in the template and needs no build variables or credentials. The mailbox owner manages the recipient and CAPTCHA settings in Formspree. [Form setup](https://help.formspree.io/articles/building-your-form/building-an-html-form) · [CAPTCHA settings](https://help.formspree.io/articles/form-and-project-settings/recaptcha-settings/)

The browser posts directly over HTTPS. The form includes the `ArkLoom Web` subject, the visitor’s Reply-To address and a spam honeypot. Formspree handles the challenge and confirmation in Hebrew and shows submission errors. Its free tier includes 50 submissions per month. Formspree holds over-limit submissions in its dashboard and pauses email notifications for them. [Language support](https://help.formspree.io/articles/building-your-form/localization-and-translation) · [Free account limits](https://help.formspree.io/articles/account-management/account-limits/) · [Over-limit submissions](https://help.formspree.io/articles/form-and-project-settings/over-limit-submissions)

Every production deployment requires a uniquely marked inbox delivery test from the final public URL. Confirm the subject and Reply-To in the receiving inbox. Record the result in the [deployment readiness checklist](docs/IMPLEMENTATION_HANDOFF.md#deployment-readiness-checklist).

## Production launch

Deployment requires the S2 release gate and verified branch enforcement. See the [readiness checklist](docs/IMPLEMENTATION_HANDOFF.md#deployment-readiness-checklist).

### Setup and updates

1. Resolve the S2 gate findings and record the verified controls in `.security/profile.toml`. Require `security-gate` on `main` using an active GitHub ruleset and protect the production environment. Run the founder’s `verify_enforcement.py` and `prove_enforcement.py`. See the [threat model](docs/security/threat-model.md).
2. Confirm Workers Free in Cloudflare Billing, register the account’s free `workers.dev` subdomain, and create the dedicated Web Analytics site for the resulting `arkloom-web` host. Provision and test the separate analytics-read token. See [analytics](docs/ANALYTICS.md).
3. Configure repository variables `ARKLOOM_ORIGIN` (canonical HTTPS origin) and `ARKLOOM_RUM_TOKEN` (public beacon token). Set `CLOUDFLARE_ACCOUNT_ID` in the production environment and create `CLOUDFLARE_API_TOKEN` there with only the deployment permissions required by the approved account. Use a limited lifetime and rotate before expiry. Verify the final token grants with the account owner. Keep Cloudflare’s Git auto-deploy disconnected.
4. Set the repository variable `ARKLOOM_LAUNCH_APPROVED=1` after production preflight. Push or merge website changes to `main`. The [production workflow](https://github.com/yinon1995/arkloom-web/actions/workflows/deploy.yml) installs from the lockfile, runs the gate and tests, builds a Cloudflare artifact, dry-runs it, then deploys that artifact and smoke-tests HTTPS. The deployment job requires the gate, the build and the active branch rule. Preview builds omit production analytics.
5. Read the Actions run summary and the Worker’s **Deployments** history. Compare `/deployment.json` with the Git SHA in both. Complete the live analytics and inbox checks in the readiness checklist before declaring the release verified.

### Rollback and incidents

If a pre-deploy job fails, the working version stays active. Open the failing step’s logs and the attached security report. Correct the change and rerun through the same guarded workflow. If a new public version fails a critical check, the account owner should immediately revert to the last verified Cloudflare Worker version from **Deployments**, or disable the public route if the first release has no verified predecessor. Rerun the HTTPS smoke and verify the active version. This rollback procedure still needs a staging rehearsal before launch.

Report a vulnerability privately to the founder via the [approved contact form](https://formspree.io/f/xbgyrgka) using the About page. Review any accidentally exposed artifact and disable the affected release first. If credentials may be affected, revoke them at the provider, rotate the GitHub environment secret, and review provider audit logs. The founder owns investigation and notification to affected people where warranted. Triage critical issues immediately and remediate within seven days, high-severity issues within 30 days.

### Future software releases

Publish the signed or verified artifacts to an approved public GitHub Releases repository for the application. In `src/catalogue.mjs`, add the recommended file first in the platform’s `files` list and set `available` or `preview`. Supply filename, version, architecture, channel, format, size in bytes, SHA-256, direct versioned HTTPS URL and release notes. Include minimum OS, release date and signing or notarization information when verified. Verify the file anonymously, match the checksum against the downloaded bytes and run `npm test` before the normal guarded update. No installer files belong in this repository.

Provider download counts may be aggregated by product and platform using GitHub Releases asset IDs. See the [measurement guidance](docs/ANALYTICS.md#future-installer-downloads) before showing counts publicly.

## How it is built

- `src/catalogue.mjs` is the single source of truth for product stages, audience, story chapters, media and Windows/macOS availability. All six products currently have empty public release lists.
- `src/templates.mjs` renders every page; `src/sketches.mjs` draws the drafting-style concept sketches used for products that have no interface yet (always labelled **סקיצה רעיונית**).
- `public/assets/js/` holds small ES modules:
  - `hero.js` — Canvas 2D Archimedean drafting spiral (rotating guides, ticks, ink trails) with the Cabinet tiles as composited 3D DOM layers riding outward. Motion combines elapsed time with a reversible scroll term; pointer proximity slows the field and lifts the nearest tile; clicking opens that product. Stops when hidden or off screen; DPR capped at 1.75; a pause control is provided.
  - `rail.js` — the section rail, mirrored to the left edge for RTL: a 60 px ruler with one tick per 1 % of the document (drag, click, keyboard; `role="scrollbar"`), and section labels built from individual letters that fly between a bottom stack, a vertical label on the ruler at the section edge, and a large current label under the past sections.
  - `story.js` — scroll-driven product storytelling: steps on the right, a sticky media frame on the left with clip/scale crossfades and a segmented progress bar.
  - `reveal.js`, `chrome.js` (theme, menus, platform hint) and `app.js` (Lenis smooth scrolling, anchors, history).
- [Lenis](https://github.com/darkroomengineering/lenis) (MIT) is the only runtime dependency; the build vendors it into `dist/assets/vendor/` with its licence.
- Reduced-motion: no smooth scrolling, no reveals, a stationary hero and immediate rail updates. Without JavaScript every page is complete and readable.

## Asset provenance

- The KTIVA, TEVUNA and ASUFA tiles are approved renditions of the ArkLoom Cabinet icons.
- MEIDA uses the original purple Cabinet artwork. AMIRA and TAMLIL use the approved engravings from the same icon pack with red and golden backgrounds. Their full-resolution PNG masters are in `docs/artwork/`. The website serves versioned 132, 256 and 512 px WebP renditions.
- KTIVA screenshots come from the KTIVA development application. The workspace capture shows the original Hebrew calculus handout compiled in KTIVA. The [example source and reproduction notes](docs/examples/README.md) accompany the [exported PDF](public/assets/products/ktiva-example.pdf).
- Fonts (SIL OFL 1.1, licences in `public/assets/fonts/`): Rubik (Hebrew display and text), Archivo (Latin wordmark), Geist Mono (numerals and labels), Frank Ruhl Libre (serif accent).
- Parent identity: the founder-approved Renaissance A monogram, using the clean hand-traced SVG from `ArkLoom_Logo_Pack.zip` (ink-black geometry). `public/assets/brand/arkloom-mark.svg` is the navigation/footer mark; CSS supplies the active theme's ink color. `public/assets/favicon.svg` uses the same geometry with system-theme contrast. The Archivo wordmark and existing hero composition are preserved. The original engraving and other colorways remain in the supplied asset pack; only the web-ready mark is shipped.

The security gate includes the OWASP Application Security Verification Standard 5.0.0 requirements table. OWASP and the ASVS contributors publish it under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The table is redistributed unchanged from the gate distribution. [Upstream project and acknowledgements](https://github.com/OWASP/ASVS)

### Cache behavior on release

The normal build emits content-hashed copies under `/assets/v/`. Templates resolve asset names during the build, including responsive images, hero data, font preloads and social metadata. esbuild rewrites local CSS dependencies and bundles module imports, so changing a dependency changes its entry URL. Existing unversioned file links remain available for bookmarks and revalidate. HTML and missing files revalidate on each visit. Successful hashed assets can be reused for one year. The production smoke test checks both policies on the public host on every deployment.
