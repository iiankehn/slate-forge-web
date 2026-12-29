# Private Web connection preview

Disabled by default. The Server process accepts one FORGE_WEB_ORIGIN, the exact HTTPS origin of a trusted standalone Forge Web installation with no path, trailing slash, wildcard, credentials or query. Keep Web and Server on separate dedicated origins. Registration delegates embedding rights to every page and script on that Web origin. Review its hosting and release control first. No DNS, certificate, proxy or network permission change is made. Keep FORGE_WEB_ORIGIN in the protected compose.env alongside the installation metadata. Setup and updater preserve this optional key. It is outside the SQLite snapshot. Restore it only after checking the client remains trusted. Omit the key to disable new connections. Grants and consent codes are in memory and do not survive restart.

Choose File → Connect to Server in Web. Enter the trusted Server origin. Continue on Server opens the Server sign-in window. Check the address, account and requesting Web origin before approving. Choose one private library or one permitted Studio document in the Server window. Documents in use remain exclusive. Disconnect before choosing another. Creating Studio documents, shared resources and administration require the direct instance. Close the library or choose Disconnect to return to local work. This ends the grant, leaving the separate Server sign-in active. To change accounts, sign out on Server before approving the next connection.

Only the exact /editor/?inline document permits the registered frame ancestor. The Server popup at /?view=connect responds to the initiating Server frame using same-origin postMessage with source and state checks. A one-time code expires after 60 seconds and requires a SHA-256 PKCE verifier. The frame holds its own single-target grant in memory for at most 30 minutes, limited by the parent session. No bearer crosses the Web boundary. No CORS, relay, URL credentials or persistent grant. Separate lease ownership applies. A Web Lock coordinates tabs within a browser storage partition.

If a connection fails, open Server directly in its own tab. That route cannot see a draft in a different storage partition. Reconnect from the original browser profile, Web origin, Server origin and account to recover a pending encrypted draft. Do not clear site data. Blocked storage, browser eviction, private mode or network restrictions can prevent recovery. Closing the browser abruptly can leave a grant until expiry. Sign out directly on Server to revoke it before reconnecting. A conflicting revision requires reconciliation.

Synthetic HTTPS regression entry point is inline-journey.mjs with Web on 127.0.0.1:8444 and a disposable Server on localhost:8443. Supply a fresh invitation via stdin. BLOCKED=1 tests a Server without registration. VIRTUAL_KEY=1 uses a Chromium virtual authenticator for the second user. Tests require a trusted fixture certificate.

Use studio-inline-journey.mjs with the same disposable fixture for two writers. The Studio picker lists permitted titles on the Server origin. Conflict recovery never replaces a newer revision. Reopening a matching pending Studio draft requires confirmation before syncing.

## File and editor scope

| Operation | Private library, direct or connected | Studio document, direct or connected |
| --- | --- | --- |
| Edit, format, review and use version history | Within the leased library | Within the selected document |
| New, duplicate, document import, template-based creation and Recently deleted | Available within the library | Unavailable in this editor. Create a document in Studio directly on Server. |
| Save, edit, rename and remove custom templates | Library templates | Templates stored with this record only |
| Snippets, saved PDF forms and OCR work | Library files | Files stored with this record only |
| Export, print and download backups | Subject to Server export policy | Subject to the same policy. A workspace backup here covers the open record only. |

Opening Export may save a version history entry. Check the save indicator before disconnecting. A downloaded workspace backup does not include other Studio records, account access, installation configuration or drafts held only in other browser profiles. Keep separate verified Server backups.

Use the direct instance for the Studio list and creation, the separately leased migrated Studio resources entry where present, account security, and authorized stewardship. The consent picker can display permitted titles on Server. Selecting one never delegates access to the rest. A private connection leases the whole private library. The browser's standalone documents remain separate.
