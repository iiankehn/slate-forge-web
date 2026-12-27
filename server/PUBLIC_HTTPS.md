# Optional public HTTPS on Linux

Private setup remains the default. Choose **3** only for a dedicated stable DNS name that you control. Clients will use HTTPS on port 443. The installer creates a separate self-signed backend certificate and publishes Forge only on 127.0.0.1 at the chosen backend port. It verifies the backend, leaves the public listener stopped and makes no DNS, firewall, forwarding or certificate authority requests. Never distribute that backend certificate to public clients.

## Before allowing traffic

Use a trusted, single-tenant Linux host, Docker Engine 28+ with standard bridge networking, Compose v2 and a supported NGINX image. Do not enable direct routing to containers or attach untrusted containers to the Forge network. Verify that only the proxy interface and TLS port will be reachable. Do not publish the backend port. Review [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/) and restrict traffic at the network boundary. The reference proxy is the first hop. Other proxies, CDNs and forwarded client identity are unsupported.

Obtain your own publicly trusted full chain and matching unencrypted PEM key for the exact hostname. Plan renewal and DNS independently. No HTTP listener or ACME automation is provided. Protect the dedicated installation directory and keep it outside source control. Under it, create an owner-only directory named **edge** containing only **fullchain.pem** and **key.pem** (mode 0600 for the key). The proxy mounts this directory read-only, separately from operator credentials, backend private key, backups and data.

## Operator workflow

From the reviewed checkout, use the installation owner account. Set INSTALL to the absolute installation directory and LISTEN to one specific IPv4 interface on the host. Start on loopback with restricted client routing for verification. Never use a wildcard address. With the backend running, prepare the separate Compose project.

```sh
python3 server/edge.py --installation-dir "$INSTALL" --listen "$LISTEN"
```

Review the generated files and the pinned image before use. The configuration verifies the public certificate against the host trust store and pins the separate upstream certificate for TLS verification. It uses host networking for loopback access. The NGINX master reads the key and binds the chosen port, then runs unprivileged workers. Keep the image patched and review the digest with each upgrade. Use only the generated edge project for these operations.

```sh
docker compose -f "$INSTALL/edge/compose.yaml" run --rm edge -t -c /edge/nginx.conf
docker compose -f "$INSTALL/edge/compose.yaml" up -d
```

Before opening traffic, verify the public hostname with normal TLS validation, confirm the backend port is unreachable externally, enroll the steward using the private invitation, save the backup codes and remove the invitation file. Check login, MFA and document save. Test a backup and separate restore. When ready, restrict inbound traffic to the intended HTTPS endpoint and arrange DNS. Changing LISTEN requires regenerating the configuration and recreating the edge container. Stop the edge project to withdraw access. The backend and data remain in the separate Forge project.

The proxy rejects unknown TLS names and Host values, hides the backend health endpoint and trusts no forwarded headers. Passkey sign-in starts have a separate limit of 120 per minute with a burst of 90 per connecting address. Other authentication flows and verification submissions use limits of 30 per minute with a burst of 18, alongside application limits. Users behind shared NAT share that allowance. No query access logging is enabled. See [NGINX upstream TLS](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) and [request limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html). Assess external traffic controls independently. This configuration cannot guarantee availability against traffic floods.

## Maintenance and existing installations

When updating an older proxy, regenerate the edge configuration using the current edge.py and recreate the edge before reopening access. The generated configuration and tls/edge.key contain a shared random quota credential. Keep both private and avoid logging headers or printing the effective configuration. Only the reference proxy supplies X-Forge-Edge over verified backend TLS. This authenticates its connecting address solely for rate limits. It never authenticates an account. Old proxies without the header share the direct peer limit. After moving hosts or replacing TLS material, regenerate the edge using the restored installation.

For routine updates, keep the same URL and preserve the edge directory. The updater verifies the private backend with the exact client Host and Origin, checks the backup and stages a separate candidate. During verification application requests are blocked. Stop edge traffic during maintenance and check the public path before resuming. For either certificate rotation, stop the edge first. Renew the operator chain separately. Backend renewal uses the existing installer renewal flow. Regenerate the edge files and recreate the proxy after either change. Preserve protected configuration, operator credentials, storage and the last verified recovery copy.

A named installation already on loopback can use this same workflow **at its existing HTTPS hostname and port**. Bind the proxy on a different interface from the backend. First verify a backup, close edits and sync local drafts. Keep installation.json, initialized, compose.env and database identity unchanged. Older private installs using manual DNS certificates retain system trust for upstream verification.

For an existing private IPv4 installation use the [offline origin migration](ORIGIN_CHANGE.md). Other hostname or port changes remain unsupported. Never edit the database or installation markers to change an address. Public mode never enables open registration or password-only access.

## Access without inbound ports

Behind carrier-grade NAT (CGNAT), choose a path that your network permits outbound. Neither option requires a public IP at the installation, inbound port forwarding or a central Forge relay. Operators manage the network service and its credentials separately. Forge still requires invitations and direct authentication with a verified passkey or password and authenticator.

**Private access (recommended).** Use private setup with a stable private DNS name resolving to the server's LAN address. Verify the public certificate fingerprint over a trusted channel and establish browser trust on each device before signing in. Raw IP access lacks passkeys. Keep an existing trusted URL unchanged where possible.

- With [Tailscale](https://tailscale.com/docs/features/subnet-routers), advertise only the required LAN host through a subnet router. Approve the route, restrict access to the intended users and HTTPS port, and configure client DNS. Bind Forge to the LAN address.
- With [Twingate](https://www.twingate.com/docs/how-twingate-works), place a Connector where it can reach the LAN service and limit the Resource to that name, port and approved group.

Use the appropriate client on remote devices. Confirm name resolution, TLS trust, sign-in and save/reopen from an authorized device before relying on remote access.

**Public named HTTPS through an operator-managed [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/).** This is a custom deployment outside the tested first-hop configuration. Cloudflare terminates browser TLS and can see traffic. Use option 3, a domain you control, a dedicated outbound connector and a loopback-only edge listener such as 127.0.0.2 on port 443. Keep the backend private. Protect connector credentials, bypass caching and content transformations, and check plan upload limits against the largest actual save. Optional Access policies add an outer gate.

Do not point the tunnel directly at Forge. Cloudflare adds [forwarding headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/) that the reference edge rejects. Use a dedicated local ingress accessible only to the connector that drops all forwarded and client identity headers including X-Forge-Edge, Forwarded, X-Forwarded-*, X-Real-IP and CF-Connecting-IP. Allow only the configured hostname, retain the browser Origin and exact Host, and verify HTTPS with matching SNI and trusted certificates on both local hops. Keep [TLS validation](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/origin-parameters/) enabled. The edge shares its rate limits across that ingress. If these constraints cannot be met, use private access. Verify the operator configuration in isolation before enabling traffic.

Changing an existing URL affects passkeys and browser drafts. Sync every client first and use only the supported [origin migration](ORIGIN_CHANGE.md).
