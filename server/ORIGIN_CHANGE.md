# Changing the Server address

Use this planned outage for an existing private IPv4 installation (mode 1, IP equals listening address) moving to a named HTTPS proxy (mode 3, public port 443), or for a mode 3 backend returning to a private IPv4 address. The backend port and installation ID stay the same. Other transitions, including hostname-to-hostname changes, are unsupported.

A private IP installation can also move to a stable local DNS name on the same interface using `--to-private-host forge.home.arpa` instead of `--to-host`. Prepare private DNS first. Use `--to-ip` with the original interface to return. The same backup and draft rules apply.

## Before stopping the service

* Every enrolled account, including suspended writers, must have a fallback password before any move that removes passkeys. Each writer sets their own under File → Server account after recent sign-in. Verify password and TOTP access before confirming. A missing fallback blocks the move. Never bypass this check.

* Run the approved pinned updater first if the installation has no recorded image revision or predates the current schema. Use the matching reviewed checkout, Docker Engine 28+ and the regular installation owner. Verify a separate protected backup and restore before beginning. Keep the entire installation directory, including keys, metadata and prior update directories.
* Announce maintenance. Have every writer reconnect **at the old URL in the original browser profile on each device**. Open each affected document, wait for a server revision and verify the text after reopening. “Private draft saved” means the server has not acknowledged that edit. Close all documents and sessions. Confirm that passwords, TOTP and recovery material work independently of linked sign-ins.
* The server cannot discover every offline client. Do not confirm the move if anyone is unreachable, a browser still has a pending draft or a revision conflict is unresolved. Keep that profile, site storage and old URL intact. Reconnect and revalidate the original account and grant. If a newer revision prevents replay, keep the encrypted draft separate and obtain recovery help before moving. Do not clear storage or force an overwrite. No automatic draft or browser preference transfer is attempted.
* Confirm the target address belongs to you. Prepare the public DNS and trusted certificate separately for a named destination. For a private destination verify the interface and firewall. Stop and take down the entire edge Compose project and any other proxies before proceeding. Retain their protected configuration. Do not change the host environment, start containers independently or run parallel maintenance.

## Cutover

From the reviewed checkout set INSTALL to the existing absolute installation directory. Select exactly one direction. Use a real operator-controlled address in place of the example.

```sh
python3 server/origin.py --installation-dir "$INSTALL" --to-host forge.example.org
```

For the reverse direction, use the currently authoritative installation, including all writes since the last move.

```sh
python3 server/origin.py --installation-dir "$INSTALL" --to-ip 192.168.1.20
```

The first prompt requires the exact old URL. The utility stops the writer, refuses active leases, snapshots the old state, restores into a separate candidate, compares rows, verifies the candidate backup and tests HTTPS, the editor and maintenance refusal. Review the new URL carefully. Cancel at the second prompt to return to the old service. Before promotion, failure restarts the original backend when possible. Recheck it and restore the old proxy separately if needed.

Typing the exact new URL at the second prompt authorizes promotion. Once recorded, recovery only completes promotion. **Never restart an archived database after this point.** A later return to the previous address must migrate the latest authoritative state again. For an interrupted change with origin-pending.json present, use the same checkout and directory.

```sh
python3 server/origin.py --installation-dir "$INSTALL" --resume
```

If checks fail, preserve all files and investigate. Never delete a pending journal to force setup. The origin directory retains original-backup, previous configuration and TLS files, and the new state and backup. Earlier state stays at its original location. These directories can include live data and private keys. Never run both copies.

## After promotion

For public mode follow [Public HTTPS](PUBLIC_HTTPS.md) to prepare a new edge directory and verify the trusted public route. The utility verifies only the backend. For private mode compare and trust the **new** public certificate as in [the setup guide](README.md#trust-the-local-certificate). Previously issued certificates, bookmarks and open tabs are not proof of the new service.

Sign in with local MFA. Verify private and Studio revisions, grants, suspension, notices and backup status before admitting writers. Sessions and leases have ended. Passkeys are removed in both directions. Keep existing device entries separate until the move succeeds. Register new passkeys on a supported named origin. Private IP sign-in uses password and TOTP.

If an overlooked offline client appears later, retain the original browser profile and do not reactivate a stale server. Returning to the old address with a new migration can let that browser revalidate against current revisions. It cannot guarantee recovery of a conflicting, expired or erased local draft.
