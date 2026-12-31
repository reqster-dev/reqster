# Changelog

All notable changes to Reqster are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and versions follow [Semantic Versioning](https://semver.org/): new features bump the minor version, fixes and
dependency updates the patch version. Türkçesi: [CHANGELOG.tr.md](CHANGELOG.tr.md).

## [Unreleased]

### Added
- Open tabs survive a restart: unsaved requests and unsaved changes to saved requests come back as you left them when the app is closed and reopened, with the same tab order and active tab. Responses are not kept.

### Security
- Dependency updates, including security releases of the HTTP client (undici) and the local server (fastify).

## [1.5.1] - 2026-12-31

### Fixed
- Switching request tabs no longer carries editor state over: bulk edit opened in one tab used to show that tab's headers in the other tab too. Each tab now also remembers its own open section (Params, Headers, Body…).
- Tabs with the same name can be told apart: the tab shows the collection (and folder, if needed) in front of the name, and the request's location is shown above its name.

## [1.5.0] - 2026-12-07

### Added
- Request tab in the response panel: shows the request exactly as it was sent, after scripts, inherited auth and headers, and variable resolution: method, final URL, every header with where it came from (request, collection or folder name, auth, script, automatic) and the body, plus "Copy as cURL". Secret values are shown unmasked here; history still stores them masked.
- Preview tab in the response panel: images and PDFs are shown right in the app instead of only being offered for download, and HTML responses are rendered as a page. HTML preview is isolated: scripts and links do not work and external resources are not loaded.
- The "Saved" notification in the desktop app now has "Open" and "Show in folder" buttons for the file you just saved.
- Hover a field in a JSON response to copy its value without selecting it: a "Copy: field" button appears over the field name or its value (strings are copied without the quotes).

### Fixed
- Updates can now be checked by hand: Settings > Updates has a "Check for updates" button (desktop app). Until now the only way to trigger a check was to quit and reopen the app.

## [1.3.1] - 2026-12-04

### Fixed
- Script autocomplete: `rq.collectionVariables.get('…')` and `rq.globals.get('…')` now also suggest a variable that a higher-priority scope (environment or collection) defines under the same name; it used to be missing from the list.

## [1.3.0] - 2026-12-04

### Added
- Default headers for collections and folders: a new Headers tab in collection/folder settings; every request below inherits them. A header with the same name on a closer level (folder, then request) wins, and the request's Headers tab lists inherited headers with their source and lets you turn one off for that request.
- Autocomplete in the pre-request and post-response script editors: `rq.` and `pm.` list the available members with a short description, `expect(…)` chains, variable names inside `get('…')` / `set('…')`, and ready-made snippets (status code test, response JSON to variable, add header, `sendRequest`).
- Variable suggestions in single-line fields (URL, params, headers, form fields, auth): typing `{{` lists the available variables with their scope and value (secret values stay masked); arrow keys or the mouse pick one, Enter/Tab inserts it.

### Fixed
- Variables created or changed by a script are now recognised right away: `{{var}}` highlighting and the hover tooltip used to stay on the old state (showing the variable as undefined) until variables were saved by hand.

## [1.2.0] - 2026-11-30

### Added
- Update channel in Settings > Updates: choose "Preview" to also receive test releases (rc); the default stays "Stable".
- The update dialog has a "Release notes" button that opens the full notes in your browser; the summary in the dialog is no longer cut mid-sentence.

### Changed
- Opening a history entry now opens it in a new tab with the request as it was sent (URL, params, headers, body) next to its response, instead of replacing the response of the tab you were working in.

## [1.1.2] - 2026-11-28

### Changed
- Cancelling a request now also stops a script that is still running; the next request no longer waits for it to finish.
- The application identifier is now `dev.reqster.desktop` (was `tr.talhacigdem.reqly`). Your data and updates are unaffected; the old identifier's WebView cache is removed on first start.

### Fixed
- Copying a request as cURL (cmd) or pasting a cURL command no longer stalls on very long runs of backslashes or `;type=` suffixes.
- Turkish wording: the suffixes after the app name follow its pronunciation ("Reqster'ı").

## [1.1.1] - 2026-11-28

### Changed
- The website, downloads and the update check moved to **reqster.dev**. The previous address redirects there, so existing installs keep updating.

## [1.1.0] - 2026-11-26

### Added
- **Save response:** the full response body can be saved to a file with **Save…** (desktop) / **Download** (browser), without sending the request again. This includes zip and other binary responses and bodies larger than the 1 MB shown in the response panel. The file name is suggested from `Content-Disposition` or the URL.
- **Binary responses** (zip, PDF, images…) show a card with the content type, size and file name instead of garbled text.
- **File picker** for form-data file fields in the desktop app (**Choose file**), so the path no longer has to be typed.

### Changed
- The body of a binary response is no longer written to history; a short note with its type and size is kept instead. Post-response scripts see an empty body for binary responses.

## [1.0.2] - 2026-11-25

### Added
- TLS verification now also trusts the operating system's certificate store (Windows certificate store, macOS keychain, OpenSSL directories on Linux). A corporate or internal CA installed on the machine works without turning verification off. Restart the app after installing a new CA.

## [1.0.1] - 2026-11-25

### Security
- Dependency updates that clear every `npm audit` advisory (17, one of them critical): zod 4, @fastify/static 10, adm-zip 0.6, undici 7.30.2, vite 6.4.6, fastify 5.12.8 and others.
- This is a mandatory update: desktop installs older than 1.0.1 must install it before the app opens.

## [1.0.0] - 2026-11-24

First stable release.
