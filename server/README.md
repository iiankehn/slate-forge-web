# Forge Server • prerelease checkpoint

Dedicated HTTPS origin and build, one Linux Compose service and one SQLite writer. The server owns document revisions and access. Browser drafts are encrypted per account and tied to a specific installation, document and base revision. No service worker, Web storage migration, disconnected sign-in or local library mirror. After MFA, Forge opens your private editor. File → Studio documents opens the shared document picker. Stewards can manage invitations, Studio access, and the export policy in File → Manage Server while keeping the document open. People and permissions shows account enrollment separately from Studio access. Removing Studio access signs the writer out and releases their leases. The account and private documents are retained, and the writer can sign back in. Studio drafts stay in the original browser until the writer regains access. If the editor is unavailable, the Server account page opens the same Backstage management view without a document lease. File → Server account provides sign-out and authenticator management. The sign-in screen follows the system appearance and fits the device. Forge keeps its saved appearance preferences.

Provisional roles are writer and Space steward. A steward can invite writers into their Space, withdraw grants and set export policy. A steward needs an explicit grant to read the shared library. Each account also gets a private library. Infrastructure operators necessarily control host files. Export policy controls the product download, not screenshots or copying readable content.

**File → Manage Server → People and permissions** lets stewards revoke unused writer invitations and issue replacements. Clear **Grant access to shared Studio documents** when inviting a writer who only needs a private library. The option starts checked for compatibility. Replacement invitations retain the existing Studio permission. Only the replacement code works. Confirming writer suspension ends that account's sessions and leases and prevents sign-in and recovery until reactivation. Account credentials, MFA, private documents, Studio grants, and browser drafts are retained. Reactivated writers sign in again with their existing credentials. These controls apply only to writers.

Before a schema change require a verified offline backup and a restore drill. There is no migration or automatic database creation on startup. Later work includes additional Spaces and document management, independent recovery notifications and external operational monitoring.

In **File → Manage Server → Server diagnostics**, stewards can see the running build revision, the process start time, and the latest 50 changes to invitations, Studio access, notices and export policy. Refresh to check the latest activity. The server records event types and times in the same transaction as each change. The history survives restarts and verified backups and restores. Earlier in-memory activity is unavailable after upgrading.

## Server editor boundary

The Server image builds a temporary copy of the same Web source, styles, images, tools and pinned dependencies. Only that copy receives the bindings in `editor-build.mjs`. Review them on every upstream update. Unmatched or ambiguous substitutions stop the build. Server owns its login, administration, library picker and HTTPS routes. Web and Pages never load the bindings. The editor starts after a permitted open. Interface preferences remain browser preferences. Device library selection, PWA installation and standalone recovery are unavailable here.

**Studio** lists document titles for invited writers. Select or create a document there. A successful open leases that document to the authenticated session. Other writers can browse the list and work in other documents. Each Studio document has a separate revision, draft and history. Tool data (templates, snippets, PDFs and OCR drafts) created while editing belongs to that document. Use the private library for private work. Private libraries keep their existing whole-library lease, tools and revision. Studio import and deletion are unavailable in this preview. Saves remain bounded at 180 million characters and 200 MB per request.

**Storage compatibility**. New instances initialize storage version 2. Use the offline updater below for the earlier whole-library Server version 1. The serving process refuses to open version 1. Backups retain their original format.

### Announcements and maintenance

In File → Manage Server, stewards can create, update or withdraw plain-text notices. Enter start and end times in UTC. The form previews them in the device time zone. Announcements appear from start until end. Scheduled maintenance appears up to 24 hours ahead and remains visible during the window while the server is reachable. A notice never starts maintenance or triggers a reload. The editor checks for changes every 25 seconds while online. The server keeps up to 100 records and replaces the oldest ended or withdrawn record when that limit is reached.

The updater prepares missing notices, administrative activity, and account access tables on a separate version 2 candidate while writes are disabled. It retains earlier history when expanding the supported activity event types. The earlier database is retained. Server backups verify and preserve these tables when present.

### Update an existing installation

From an updater-enabled checkout, run as the installation owner:

```sh
python3 server/setup.py --update FULL_APPROVED_COMMIT --installation-dir "$HOME/.local/share/forge-server"
```

Use the actual installation directory and an explicitly approved 40-character commit. If the existing container is stopped, the updater shows the matching docker start command before proceeding. First-time bootstrap for an earlier checkout requires fetching an updater-enabled commit into a review worktree. Subsequent updates can use the same updater. It fetches an absent commit by exact ID from canonical GitHub and builds its tracked files. After building the pinned image, the updater measures available space on the installation filesystem for parallel backup, candidate and SQLite work, including the source database and any journal files. It reserves at least 64 MiB and more than 5% of the filesystem. It checks again after confirmation and keeps the running service online if the estimate does not fit. Free space can still change during the update. Ask writers to save and close, then confirm.

The update stops Compose, waits for remaining leases to expire, and creates a protected backup and checksum. The earlier store and image are retained. A separate candidate is restored or converted, then verified at the existing trusted HTTPS origin with application requests disabled. Successful verification allows promotion. The same command recovers an interrupted pre-promotion attempt or finishes an interrupted promotion. A repeated update to the active commit verifies the existing service.

During conversion the original Studio documents keep their editor IDs, content and history. The **Studio resources** entry, protected by a separate lease, keeps the previous workspace's templates, PDFs, OCR, snippets and deleted records. Deleted records remain available in backups when export policy permits. Flush pending Studio drafts before updating. Drafts keyed to the old shared library stay on that browser and need the old version and original storage to be recovered. Private libraries retain their original revision and receipts.

After the candidate begins serving writes, restoring old storage requires reconciling new changes. Automatic rollback is limited to the pre-promotion phase. Keep the earlier data, local image and checksum-protected backup until you verify the new installation and make an independent backup.

For a planned move between a private IPv4 installation and a named proxy, follow [Changing the Server address](ORIGIN_CHANGE.md).

## Guided Linux setup

For optional public hosting, choose **3** and follow [Public HTTPS](PUBLIC_HTTPS.md) instead of the private network steps below. Only the separate operator-started proxy can accept public traffic.

From the checkout run `python3 server/setup.py` as a regular user. Use a Linux host of your choice with Python 3.10+, OpenSSL, synchronized time, a local Docker Engine with BuildKit, Buildx and Compose v2. No domain is required. On a clean Ubuntu 24.04 or 26.04 machine, setup offers [docker.io](https://packages.ubuntu.com/resolute/docker.io), [docker-compose-v2](https://packages.ubuntu.com/resolute/docker-compose-v2) and [docker-buildx](https://packages.ubuntu.com/resolute/docker-buildx). It asks before using sudo and never changes Docker group membership. For existing Ubuntu installations it only offers missing plugins matching the installed CLI and engine. [Docker CE](https://docs.docker.com/engine/install/ubuntu/) uses docker-compose-plugin and docker-buildx-plugin. Unknown or mixed installations need manual provider-specific setup. Working installations skip package operations. For other distributions follow [Docker’s installation guide](https://docs.docker.com/engine/install/).

Before asking for a directory, setup checks the CLI plugins, engine access and a running BuildKit builder. If stopped at this stage, check `docker compose version`, `docker buildx version`, `docker info` and `docker buildx inspect` as your regular user. After correcting the prerequisite, rerun setup with the same directory.

1. Choose a dedicated private directory outside Git. The default is `~/.local/share/forge-server`. Keep its entire contents protected. Rerun setup with the same directory to resume or restart. Setup reuses the installed image and data. It is not a software updater.
2. Press Enter for a self-signed server certificate. The default interface is loopback for local use or a private tunnel. To connect from other devices, enter a stable private IPv4 address assigned to the server. Restrict access to trusted clients at the network boundary. Docker published ports can bypass host firewall rules.
3. Accept the IP as the client address or enter the hostname clients already resolve to that interface. Choose an unused port. Check the exact HTTPS URL before confirming. Never change the origin in place. Browser drafts and account storage are bound to that address.
4. For self-signed HTTPS, follow the trust steps below. Then open the verified address. Read the file named `steward-invitation` privately on the host. Use the final token under **Set up account** with the account **steward** and a new password. Enroll TOTP, save the backup codes separately and confirm one code. Remove the invitation file after enrollment. Wait for a fresh authenticator code before signing in. Invitations expire after 24 hours. Setup never resets an existing account or reprints the token.

**File → Manage Server → People and permissions** issues invitations for named writers. On the sign-in screen, enter the account and password, then choose an enrolled authenticator and verify its code within three minutes. Five unsuccessful attempts end the challenge. A second TOTP authenticator is optional. Password plus one unused backup code allows enrollment only, revokes sessions and records an account notice. No SMS or email fallback. Forgot password requires a current code from either enrolled authenticator and an unused recovery code. It consumes both proofs, ends all sessions, keeps the authenticators and records an account notice and an anonymous activity entry. Sign in again with the next code. A saved code alone cannot reset a password or replace an authenticator.

### Optional passkeys

After invitation setup and MFA, open **File → Server account → Security · Passkeys**. Within five minutes of signing in, give the device a recognizable name and choose **Add passkey**. At the next sign-in, choose **Sign in with a passkey** and verify with your device PIN or biometric. Forge keeps a public credential and its label. The private key stays with the authenticator or its passkey provider. Keep your password, TOTP authenticator and recovery codes.

Passkeys require a supported browser and a trusted, stable HTTPS hostname. The configured hostname is the relying party ID. The exact origin, including port, is checked. Private IP installations continue using password and authenticator. No public domain is required. Do not change an installation URL to enable passkeys.

Each account can have ten passkeys. Challenges last two minutes and allow one submission. Up to 60 starts per minute are shared across the instance. Password sign-in remains available separately. Removing a passkey ends all sessions for that account. Password reset and starting lost-authenticator recovery remove all its passkeys. Re-enroll after recovery. Remove stale entries from the device separately. Restoring a backup restores the registrations at the time of backup, so review any removals made since that snapshot before reopening access.

The offline updater adds the passkey table only to its separate candidate. The Server build includes SimpleWebAuthn and locked dependency notices at **Server account → Server software licenses**. The disposable Chromium test in `passkey-journey.mjs` requires a fresh HTTPS fixture at forge.test mapped to loopback, a test CA trusted only by that fixture and the invitation on stdin. It uses a virtual CTAP2 authenticator.

### Optional Apple and Google sign-in

Enroll a Forge account and authenticator first. Within five minutes of a strong sign-in, choose **File → Server account → Security · Linked sign-in**. Choose **Link Apple** or **Link Google** and authorize only an account you control. Future sign-ins still require your Forge authenticator. Forge matches the verified provider subject and configured client, never an email address. Unlinking signs out all sessions. Password reset and starting lost-authenticator recovery remove all links. Unlinking in Forge does not delete your provider account or withdraw authorization at the provider.

No provider is enabled by default. Keep IP installations on local sign-in. Each operator needs a stable, trusted HTTPS domain accepted by the provider, outbound HTTPS to its identity endpoints, accurate system time and their own registration. The browser must reach the exact registered return URL. This feature does not change DNS, ports or the installation origin. Do not change the URL of an existing installation to enable it.

**Apple eligibility.** [Apple’s “Enable an App ID” requirements](https://developer.apple.com/documentation/signinwithapple/configuring-your-environment-for-sign-in-with-apple) require an existing app in the App Store that already uses Sign in with Apple. A web-only Forge installation does not meet that prerequisite on its own. Leave Apple disabled unless your service qualifies. A developer membership or Services ID alone is insufficient. Google sign-in, passkeys and local password plus TOTP work independently.

**Verification scope.** Disposable browser tests used synthetic Apple and Google endpoints and test signing keys to verify linking, callbacks, Forge MFA and unlinking. They did not verify live provider registration, approval or sign-in with real accounts.

* [Apple web configuration](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web) requires a Services ID associated with an eligible primary App ID enabled for Sign in with Apple, a registered domain and return URL, Team ID, key ID and private Sign in with Apple key. Apple Developer Program membership generally requires payment. Register the exact origin followed by `/signin/apple`. Forge uses the [authorization code flow](https://developer.apple.com/documentation/signinwithapple/incorporating-sign-in-with-apple-into-other-platforms) with query response, no profile scopes and a short-lived signed client secret.
* [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) requires a Web application client, its secret, consent configuration, any required authorized domains and test users or publication approval. Register the exact origin followed by `/signin/google`. Forge requests openid only and uses S256 PKCE.

Provision a private `providers.json` in the installation's existing `tls` directory outside the checkout. Use a regular file owned by the installation user with mode 0600. Keep the directory private. Supply the exact origin including any nonstandard port and omit unused provider objects. This example shows field names only. Store the Apple .p8 contents as a JSON string with escaped line breaks.

```json
{
  "origin": "https://forge.example.org:8443",
  "apple": {"clientId":"SERVICES_ID","teamId":"TEAM_ID","keyId":"KEY_ID","privateKey":"PKCS8_PEM"},
  "google": {"clientId":"WEB_CLIENT_ID","clientSecret":"WEB_CLIENT_SECRET"}
}
```

Keep secrets and previous TLS directories protected in operator backups. The service reads the file at startup. Restart during a maintenance window after changes. Check permissions, origin and required fields if buttons are absent. Revoke obsolete provider keys separately. Do not log callback queries at proxies. Forge retains the linked subject and client ID in its database, discards returned tokens and requires a fresh login after a restart. Restore the same private configuration with the data and review links that may have been removed since the backup. Use the offline updater for the new identities table.

### Trust the local certificate

Copy **only** `forge-public.crt` from the installation directory to the client over a trusted channel. Compare the SHA-256 fingerprint with the one shown on the server using `openssl x509 -in forge-public.crt -noout -fingerprint -sha256`. Never distribute the key, invitation, entire TLS folder or installation directory. Do not proceed through browser warnings.

For Linux Chromium with an existing NSS profile, close Chromium and use `certutil -A -d sql:"$HOME/.pki/nssdb" -n "Forge Server" -t "P,," -i forge-public.crt` if this is the profile’s NSS database. The P flag trusts this exact peer. For other clients, use their certificate manager to trust this specific TLS server certificate only. If a client cannot trust an individual server certificate, use the publicly trusted option. A local certificate lasts one year. Run `python3 server/setup.py --renew` before expiry and repeat the fingerprint and trust steps for the replacement certificate. Schedule a maintenance window for the restart.

### Optional Let’s Encrypt

Choose option 2 only if you control public DNS for a registered hostname. Install [Certbot](https://certbot.eff.org/) on the host first. Allow outbound HTTPS and arrange private resolution to the chosen interface. Certificate names are public. Confirm the request when prompted, then follow Certbot’s instructions to publish and verify the TXT record. Manual DNS verification needs no public web listener. The installer neither edits DNS nor requests firewall changes. It never falls back to a self-signed certificate if the order fails.

Renewal is manual. Set a reminder at least 30 days before the displayed expiry, run `python3 server/setup.py --renew`, choose the same directory and complete Certbot’s DNS prompts. Verify the new expiry. Keep the ACME account files private. If issuance fails, correct the DNS or Certbot issue before retrying.

## Recovery drill

From server/ set INSTALL to the setup directory and RESTORED to a protected recovery copy of its configuration, keys and metadata. Adjust the absolute bind paths in the copied compose.env for the new host. Preserve the identity and URL. Keep host volumes encrypted. The database includes password hashes, authenticator secrets and draft keys. Treat the protected configuration, certificate renewal configuration, data backup and checksum as a recovery set. The checksum detects corruption and does not authenticate untrusted backups. Keep a separate offline copy. Never share writable storage between instances. Stop the sole writer and use an empty backup directory for each snapshot.

```
docker compose --env-file "$INSTALL/compose.env" down
docker compose --env-file "$INSTALL/compose.env" run --rm -T forge backup
# On a clean instance with identical origin and installation ID,
# point STATE_DIR at an empty directory and BACKUP_DIR at the saved pair.
docker compose --env-file "$RESTORED/compose.env" run --rm -T forge restore
docker compose --env-file "$RESTORED/compose.env" up -d
```

Verify the instance identity, grants and revisions before admitting writers. Backup verification compares rows and hashes the file in bounded reads. Both files are flushed before the backup pair is published. Restore never replaces an existing database. Sessions and leases do not survive a restart. A rollback can invalidate draft history. Retain the prior volume. Never migrate, reset storage or initialize on a missing mount to resolve a startup failure.

## Protocol and checks

Session cookies are Secure, HttpOnly and SameSite Strict. Every API operation requires a same-origin JSON POST. SQLite transactions check ownership or Space membership, session-bound lease, revision and prior write receipt. The 90-second lease renews every 25 seconds. Disconnects cannot revoke text already visible. Other writers cannot fetch the shared document until lease release or expiry. A changed or revoked grant blocks subsequent access. At 10% available on the data filesystem the steward sees a warning upon refresh. At 5% document saves pause. File → Manage Server → Storage & recovery shows free space on the data filesystem and the presence of backup files in the configured folder. Choose **Check backup checksum** to compare the mounted database with its adjacent SHA-256 file. The time shown is when the check finished. A match establishes byte consistency only. It cannot establish authenticity, installation identity, backup age or restorability. Large files may require offline checking. Run the offline backup and restore drill above to verify recovery. Only stewards see capacity and backup details. Tier tests inject availability into the service without filling the host.

The draft store is a separate IndexedDB database. The server provides each account’s AES-GCM draft key after a permitted open. A browser lock serializes tabs. Only completed browser transactions earn the saved-draft message. Closing with a draft requires the current editor change to be durably staged and tools to have finished. A late lease check cannot invalidate a newer acknowledged save. Reopen after reconnection or sign-in to resume. Conflicting drafts stay encrypted and blocked pending a future comparison workflow. Keep the browser profile intact. Browser storage can be cleared or evicted. There is no offline launch. Application exports use editor contents and require an online policy and lease check. Downloaded copies cannot be recalled.

With the repository dependencies and server lockfile installed via npm ci, run node --test *.test.mjs from server/. For the destructive-to-fixtures-only browser journey use a new localhost installation with dedicated empty volumes. Have a trusted CA issue a localhost certificate and install its root in an isolated test browser profile and point NODE_EXTRA_CA_CERTS at that public root PEM for the response-loss test. Feed the init output privately on stdin to ORIGIN=https://localhost:8443 node journey.mjs after starting Compose. This takes several minutes because it waits for an expired lease. Stop the fixture and perform the backup drill above. For enrollment, cancellation, password reset and authenticator replacement, run node auth-journey.mjs on its own fresh fixture with the same HTTPS and stdin setup. The focused mobile journey uses the same invitation and HTTPS prerequisites with node mobile-journey.mjs and requires the test CA to be trusted by both Chromium and WebKit. Its phone profiles emulate touch and viewport sizes.

Review before deployment. Process-local sessions and rate limits assume one process. Synchronous password hashing and SQLite operations limit throughput. An independent security review, production notification delivery, a stable VM URL and a second-host restore remain release gates.
