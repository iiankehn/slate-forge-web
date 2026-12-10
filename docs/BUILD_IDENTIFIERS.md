# Web build identifiers

Current published build: **[20261210-0427.275](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-0427.275)**, from accepted main run 48472136346. Accepted source `9b6b8b09b99c2cd6340dc79110b49ca6113c46dc` passed PR CI 48470751900; runtime `e4456a9e1645ebfa89355010dac5189e682f5935` passed main CI 48472136346. Both passed 846 Node regressions, 20 tooling checks, all 400 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48473480506 promoted exact artifact 16364819326 (50,282,485 bytes), SHA-256 `effc4919a206aad2c05bcf91e59d80db94449e47b67236ba670fddbf8ef71884`; all 56 live shell/worker URLs and cache `0caf6d205c711df2` match.

The user selected **`YYYYMMDD-HHMM.<build number>`** on December 10, 2026. Use UTC. This supersedes semantic release numbering and the earlier proposed descriptive-only naming. Product releases/tags use this identifier without a `v` prefix; a short descriptive subtitle may follow it.

## Derivation and immutability

Use the accepted **main push Release checks run** that produced the promoted `static-site` artifact:

- Timestamp: that run's immutable `created_at`, formatted in UTC as `YYYYMMDD-HHMM`.
- Build number: that same workflow run's positive integer `run_number`, without zero padding.
- Source and archive: retain the exact commit, run ID, run attempt, artifact ID/digest and Pages/live proof alongside the identifier.

Do not use the current time, PR run number, Pages run number or a manually counted release number. Counter gaps are normal because the workflow also verifies PRs and documentation changes. Documentation-only runs produce no app artifact and therefore no new web build release.

Reruns retain the run identity, but a published identifier must never be reassigned to a different source/archive. Promotion or naming of an existing immutable artifact keeps its original identifier; it does not create another build. A replacement build needs fresh eligible verification and a new identifier. Preserve existing tags/releases rather than rewriting history.

GitHub's run metadata can be read with `gh api repos/iiankehn/slate-forge-web/actions/runs/RUN_ID`. Check `event: push`, `head_branch: main`, successful required gates and the artifact provenance before deriving a release identity. Continue following [GitHub verification](GITHUB_VERIFICATION.md) and [exact-artifact promotion](RELEASE_PIPELINE.md).

## Initial adopted build (history)

**[20261210-0212.271](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-0212.271)** identifies runtime `651519a19c90fbb0c32854d83428c224a4c03e44`, from Release checks run `48454546106`, run number `271`, attempt `1`, created at `2026-12-10T02:12:02Z`.

Pages `48456043545` promoted artifact `16357593036` (50,282,337 bytes), archive SHA-256 `04c89854e04be04d9d1fc2dbf2abadfed479d9fc83bb18a06266e2a8170dedcc`. All 56 live shell/worker URLs and cache `94fa7e2271cf85e3` matched. This is the same verified legacy-backup repair previously labelled v1.0.1; the earlier tag/release remains historical. The build-naming update changes no runtime bytes and requires no Pages rebuild or deployment.

## Package metadata and scope

Do not put this identifier into npm's `version` field: the requested dotted date/build format is not a valid npm semantic version. Existing package/lockfile version metadata remains internal tooling metadata, not the public web release identity. Do not increment it merely for a web release. Dependency maintenance must keep npm's required package/lockfile compatibility.

No cache prefixes, manifest/app IDs, storage/database/session identifiers, backup formats, fonts, origins or private Site identities change. The agreed GA support matrix remains the only product scope. Earlier semantic-version release records are historical evidence, not instructions to continue that scheme.
