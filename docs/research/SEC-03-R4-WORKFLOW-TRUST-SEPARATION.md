# SEC-03-R4 — Workflow trust separation for data publication

**Status:** RESEARCH FINDING / DESIGN REQUIRED — NOT IMPLEMENTED  
**Branch:** `research/sec-03-immutable-publication`  
**Production status:** SEC-03 remains OPEN  
**Scope:** `.github/workflows/indice-data.yml`, `indice/package.json`, GitHub Actions publication boundary

## 1. Executive finding

The current `indice-data.yml` workflow performs dependency installation, tests, data ingestion, and GitHub write operations in a single job:

1. `actions/checkout@v4`
2. `npm ci && npm test` in `indice/`
3. executes the ingestion scripts
4. later creates and pushes a data branch and opens a PR, with job permissions `contents: write` and `pull-requests: write`.

The checkout step does not set `persist-credentials: false`. The documented default for `actions/checkout@v4` is to persist the token in local Git configuration so later Git commands can authenticate. The action's own documentation states that v4 stores the auth token in local Git config and that `persist-credentials: false` opts out.

The `npm ci` step executes dependency installation lifecycle scripts. The current `indice/package.json` includes Next.js, React, React DOM, and TypeScript dependencies. This report does **not** claim a malicious dependency or lifecycle script was found. It records the exposure boundary: any compromised dependency lifecycle script or code executed in that job can run under the same OS identity while the checkout token is persisted in the workspace.

Because the job has write-capable token permissions, a compromised install/test/ingest step could potentially access the persisted credential and use the job's repository write authority before the final PR step. Restricting `GH_TOKEN` to the final shell step does not by itself remove the credential already persisted by checkout.

## 2. Evidence from the repository

### Workflow

At the current branch revision, `.github/workflows/indice-data.yml` declares job-level permissions:

- `contents: write`
- `pull-requests: write`

The job runs `actions/checkout@v4` without an explicit `persist-credentials` input, then executes `npm ci && npm test`, ingestion scripts, optional export/snapshot work, and finally `git push` / `gh pr create`.

### Dependency entry point

`indice/package.json` declares:

- `build`: `node scripts/check-data.mjs && next build`
- `test`: Node's built-in test runner
- dependencies: Next.js, React, React DOM
- dev dependency: TypeScript

The workflow's `npm ci` is therefore an execution boundary for dependency-provided install hooks. This is a threat-model observation, not evidence that any present dependency is compromised.

### Official checkout behavior

The official `actions/checkout` documentation states that for v4 the auth token is persisted in local Git config by default and removed during post-job cleanup. It explicitly documents `persist-credentials: false` as the opt-out.

Reference: https://github.com/actions/checkout/blob/main/README.md

## 3. Relationship to SEC-03 native publication

The Rust helper deliberately does not defend against a process with the same effective identity and direct write permission to the publication tree. The Linux DAC tests now demonstrate why the parent directory must be protected independently of the child.

The current GitHub Actions ingest job uses one runner identity across checkout, npm lifecycle scripts, tests, ingestion, and branch publication. A native helper running in that same job cannot establish a security boundary against a compromised process with that identity. Handle-relative filesystem operations prevent pathname re-resolution races; they do not revoke ambient process credentials or prevent same-identity code from bypassing the helper.

Therefore, a secure publication design needs **workflow privilege separation** as well as the native filesystem primitive.

## 4. Required target architecture

### Job A — ingest and produce data (unprivileged)

- Set job permissions to `contents: read` only.
- Set `actions/checkout` to `persist-credentials: false`.
- Do not expose repository write tokens, deployment credentials, or unrelated secrets to this job.
- Run `npm ci`, tests, ingestion, and data validation here.
- Treat downloaded public datasets and generated outputs as untrusted data until validated.
- Package only the expected data directories and a machine-readable manifest; do not package executable scripts or workspace metadata.
- Upload the result as an artifact with a unique run/attempt identity and a recorded digest.

### Job B — publish a reviewed data branch (privileged, fresh runner)

- Depend on Job A and start on a separate fresh GitHub-hosted runner.
- Grant only the permissions needed for the PR operation: `contents: write` and `pull-requests: write`.
- Do not run `npm ci`, project scripts, build hooks, or executable content from the artifact.
- Check out only the trusted target base revision. Prefer `persist-credentials: false`; provide the short-lived job token only to the exact Git push/API step that needs it.
- Download the artifact as data. Validate archive paths, allowed filenames, file types, symlink/hard-link absence, file counts, total bytes, schema, and manifest digest before committing.
- Never execute artifact contents. Reject unexpected files and path traversal.
- Create a new uniquely named branch and PR; do not merge or deploy.
- Ensure the privileged job does not consume arbitrary workflow code or scripts from the ingest artifact.

### Additional controls

- Pin third-party actions to reviewed full commit SHAs rather than mutable major tags where operationally feasible.
- Use least-privilege permissions per job, not a write-capable workflow-wide permission block.
- Keep production publication (Render/Cloudflare/GSC/IndexNow) separate from PR creation; this workflow should continue to produce a reviewable PR only.
- Define artifact retention and prevent reuse across workflow runs or attempts.
- Verify the data-only boundary with adversarial artifact fixtures: traversal paths, symlinks, hardlinks, duplicate names, oversized files, malformed manifests, and unexpected executable entries.

## 5. Validation plan

Before implementation approval:

1. Add a workflow static audit that asserts Job A has no write permissions and checkout credentials are not persisted.
2. Prove Job B runs on a separate runner and does not execute project-provided code.
3. Add malicious fixture artifacts and confirm the privileged job rejects them without modifying the repository.
4. Confirm the token is unavailable to Job A and is only exposed to the exact publishing step in Job B.
5. Verify the PR output is byte-for-byte identical to the validated artifact and that no automatic merge/deploy occurs.
6. Run the existing ingest tests and compare generated data hashes to the previous pipeline on a synthetic fixture.

## 6. Disposition

**Finding:** the current workflow combines code execution from dependency installation and data processing with a write-capable repository token in one job. This is a concrete trust-boundary weakness in the workflow design, even though no malicious dependency was identified.

**Required action:** design and test a two-job unprivileged-ingest / privileged-publish split before treating the native publication helper as sufficient protection for the actual GitHub Actions data path.

No workflow, production code, secrets, Render service, repository default branch, PR, merge, deployment, GSC, or IndexNow state was changed by this research document.
