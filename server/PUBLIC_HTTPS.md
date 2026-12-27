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

The proxy rejects unknown TLS names and Host values, hides the backend health endpoint and trusts no forwarded headers. It limits authentication starts and verification submissions separately to 30 per minute per connecting address with a burst of 18 each, alongside application limits. Users behind shared NAT share that allowance. No query access logging is enabled. See [NGINX upstream TLS](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) and [request limiting](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html). Assess external traffic controls independently. This configuration cannot guarantee availability against traffic floods.

## Maintenance and existing installations

For routine updates, keep the same URL and preserve the edge directory. The updater verifies the private backend with the exact client Host and Origin, checks the backup and stages a separate candidate. During verification application requests are blocked. Stop edge traffic during maintenance and check the public path before resuming. For either certificate rotation, stop the edge first. Renew the operator chain separately. Backend renewal uses the existing installer renewal flow. Regenerate the edge files and recreate the proxy after either change. Preserve protected configuration, operator credentials, storage and the last verified recovery copy.

A named installation already on loopback can use this same workflow **at its existing HTTPS hostname and port**. Bind the proxy on a different interface from the backend. First verify a backup, close edits and sync local drafts. Keep installation.json, initialized, compose.env and database identity unchanged. Older private installs using manual DNS certificates retain system trust for upstream verification.

An IP origin, LAN-bound backend or new hostname or port cannot be converted by editing configuration or changing DNS alone. Keep the installation private until a reviewed migration is available. Do not reinitialize it. A changed origin isolates browser drafts and settings. A changed relying party hostname requires passkey enrollment again. Register the exact HTTPS origin plus /signin/apple or /signin/google only when using optional [linked sign-in](README.md#optional-apple-and-google-sign-in). Public mode never enables provider credentials, open registration or password-only access.
