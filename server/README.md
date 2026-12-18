# Forge Server • prerelease checkpoint

Dedicated HTTPS origin and build, one Linux Compose service and one SQLite writer. The server owns document revisions and access. Browser drafts are encrypted per account and tied to a specific installation, document and base revision. No service worker, Web storage migration, disconnected sign-in or local library mirror. The first standalone screen uses the shared writing engine and HTML exchange. Full Web tool parity is outside this checkpoint.

Provisional roles are writer and Space steward. A steward can invite writers into their Space, withdraw grants and set export policy. A steward needs an explicit grant to read the shared document. Each account also gets a private document. Infrastructure operators necessarily control host files. Export policy controls the product download, not screenshots or copying readable content.

Before a schema change require a verified offline backup and a restore drill. There is no migration or automatic database creation on startup. Later work includes additional Spaces and document management, scheduled notices, independent recovery notifications and operational monitoring.

## Isolated Linux evaluation

Use a dedicated private Linux VM with Docker Engine and Compose v2. Provision a stable HTTPS name and an externally managed, trusted certificate with that name. This build only publishes on loopback. For remote access use a private tunnel preserving the name, port and TLS connection. Never expose the container directly. Use a dedicated origin with no other web apps. Keep the VM clock synchronized.

Create three separate, private directories outside the checkout. The data and backup directories must be writable by the non-root service UID (default 1000). The certificate directory contains readable fullchain.pem and key.pem. Save a protected Compose environment file outside Git, for example:

```
ORIGIN=https://forge.example:8443
PORT=8443
INSTALLATION=replace-with-output-of-openssl-rand-hex-16
STATE_DIR=/srv/forge/state
BACKUP_DIR=/srv/forge/backup
TLS_DIR=/srv/forge/certs
```

From server/ run the following with the actual environment file. Only initialize deliberately empty storage. The single-use invitation is sensitive. Deliver invitations privately. They expire after 24 hours.

```
docker compose --env-file /srv/forge/config build
docker compose --env-file /srv/forge/config run --rm -T forge init
docker compose --env-file /srv/forge/config up -d
```

Open the configured URL and accept the invitation as steward. Set a unique password, enroll TOTP and save the recovery codes separately. Confirming one code consumes it. Wait for a fresh authenticator code before signing in. Manage Studio issues invitations for named writers. A second TOTP authenticator is optional. Password plus one unused backup code allows enrollment only, revokes sessions and records an account notice. No SMS or email fallback. Recovery cannot replace a lost password.

## Recovery drill

Keep host volumes encrypted. The database includes password hashes, authenticator secrets and draft keys. Treat the protected configuration, certificate renewal configuration, data backup and checksum as a recovery set. The checksum detects corruption and does not authenticate untrusted backups. Keep a separate offline copy. Never share writable storage between instances. Stop the sole writer and use an empty backup directory for each snapshot.

```
docker compose --env-file /srv/forge/config down
docker compose --env-file /srv/forge/config run --rm -T forge backup
# On a clean instance with identical origin and installation ID,
# point STATE_DIR at an empty directory and BACKUP_DIR at the saved pair.
docker compose --env-file /srv/forge/restored run --rm -T forge restore
docker compose --env-file /srv/forge/restored up -d
```

Verify the instance identity, grants and revisions before admitting writers. Restore never replaces an existing database. Sessions and leases do not survive a restart. A rollback can invalidate draft history. Retain the prior volume. Never migrate, reset storage or initialize on a missing mount to resolve a startup failure.

## Protocol and checks

Session cookies are Secure, HttpOnly and SameSite Strict. Every API operation requires a same-origin JSON POST. SQLite transactions check ownership or Space membership, session-bound lease, revision and prior write receipt. The 90-second lease renews every 25 seconds. Disconnects cannot revoke text already visible. Other writers cannot fetch the shared document until lease release or expiry. A changed or revoked grant blocks subsequent access. At 10% available on the data filesystem the steward sees a warning upon refresh. At 5% document saves pause. Tier tests inject availability into the service, without filling the host.

The draft store is a separate IndexedDB database. The server provides each account’s AES-GCM draft key after a permitted open. A browser lock serializes tabs. Only committed transactions earn the saved-draft message. Reopen after reconnection or sign-in to resume. Conflicting drafts stay encrypted and blocked pending a future comparison workflow. Keep the browser profile intact. Browser storage can be cleared or evicted. There is no offline launch. Export downloads the latest server revision, excluding pending local edits.

With the repository dependencies and server lockfile installed via npm ci, run node --test store.test.mjs from server/. For the destructive-to-fixtures-only browser journey use a new localhost installation with dedicated empty volumes. Have a trusted CA issue a localhost certificate and install its root in an isolated test browser profile. Feed the init output privately on stdin to ORIGIN=https://localhost:8443 node journey.mjs after starting Compose. This takes several minutes because it waits for real TOTP windows and an expired lease. Stop the fixture and perform the backup drill above.

Review before deployment. Process-local sessions and rate limits assume one process. Synchronous password hashing and SQLite operations limit throughput. An independent security review, production notification delivery, a stable VM URL and a second-host restore remain release gates.
