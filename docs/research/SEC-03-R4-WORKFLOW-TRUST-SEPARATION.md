# SEC-03-R4 — Workflow trust separation for data publication

**Status:** IMPLEMENTED ON ISOLATED RESEARCH BRANCH — STATIC AUDIT + 16 ADVERSARIAL PAYLOAD TESTS + 5 SYNTHETIC GIT INTEGRATION TESTS PASS; MAIN-BRANCH EXECUTION NOT YET AUTHORIZED  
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

At the time this initial finding was written, no workflow had yet been changed. The isolated branch implementation and its verification are recorded in Section 7. No change was made to main, repository secrets, the Render service, any PR, merge, deployment, GSC, or IndexNow state.

## 7. Implementation on the isolated research branch

The design above is now implemented in .github/workflows/indice-data.yml on research/sec-03-immutable-publication:

- Workflow-wide permissions are empty.
- ingest has contents: read only. Its checkout uses persist-credentials: false; it runs dependency installation, tests, ingestion, optional inspection, export and snapshot generation without a write-capable repository token. The Receita source token, if configured as INDICE_RFB_SHARE_TOKEN, is exposed only to the ingestion step and not to npm installation or tests.
- The ingest job stages only the selected dataset files and, for US/UK, the generated snapshot. It creates a SHA-256 manifest and uploads a run/attempt-specific artifact with one-day retention.
- publish runs only when the workflow ref is refs/heads/main, on a separate fresh hosted runner, and receives actions: read, contents: write, and pull-requests: write.
- The publisher downloads the artifact ZIP by its run-specific artifact ID, caps the compressed archive at 1 GiB, verifies the archive SHA-256 against upload-artifact's artifact-digest output, and does not use automatic artifact extraction. It calls the trusted standard-library-only tools/validate_indice_payload.py from the checked-out main tree.
- The validator inspects ZIP paths and metadata before extraction; rejects traversal, duplicate entries, symlinks, non-regular/executable entries, encrypted entries, unexpected paths, excessive file counts/sizes/compression ratios, manifest mismatch, digest mismatch, duplicate JSON keys, non-finite JSON values, and invalid BR/US/UK data structures. It extracts with exclusive creation and O_NOFOLLOW, then removes partial output on rejection.
- The publisher stages only the exact data directory and, for US/UK, the validated snapshot. It creates a unique branch and PR. It does not merge or deploy.
- Checkout, setup-node, and upload-artifact are pinned to full reviewed commit SHAs: actions/checkout v7.0.1, actions/setup-node v7.1.0, and actions/upload-artifact v7.0.2.

### Verification

The exact push-triggered run for source commit c52112ae119ef3b14c162b536598dc4d9f1de33d is [46216461780](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46216461780). This run includes the scoped Receita source-token check, the 1 GiB archive bound, and the artifact archive SHA-256 comparison against the upload-artifact output before ZIP parsing.

- Workflow YAML parsed successfully.
- Static privilege audit passed: ingest is read-only; publisher is main-only and isolated; repository write-token references are confined to publisher steps; the Receita source token is confined to the ingestion step; action references are full-SHA pinned.
- Payload validator tests: **16 passed, 0 failed**. Three valid fixtures (BR/US/UK) were accepted. Thirteen hostile fixtures were rejected, including traversal, unexpected files, symlinks, executable entries, duplicate ZIP entries, digest mismatch, invalid aggregate schema, duplicate JSON keys, NaN and exponent-overflow values, fractional US counts, a boolean schema version, and suspicious compression ratios.
- Linux native prototype: **23/23 tests**, formatting and Clippy passed.
- Separate-identity DAC check passed.
- Writable-parent negative control confirmed that an untrusted identity can rename a root-owned 0700 child through a 0733 parent; this proves why the parent must also be protected.
- The tmpfs mount fixture was mounted successfully and the dedicated RESOLVE_NO_XDEV test passed with EXDEV.

### Scope and limitations

The publisher job is deliberately guarded to run only from main. The workflow was **not** dispatched against real datasets, the privileged publisher job was **not** run, and no branch/PR was created by this research. The artifact validator was exercised with synthetic BR/US/UK ZIP fixtures, not with a production-size generated artifact. The workflow has not been merged into main, and its real main-branch end-to-end behavior remains unverified.

The separation addresses the GitHub Actions credential boundary, but does not by itself close SEC-03. Deployment-specific ACLs, the actual supervisor/FD provisioning chain, independent review, and eventual synthetic publisher integration remain separate gates. No production publisher, Render service, deployment, GSC or IndexNow action was changed.


## 8. Synthetic Git publisher integration — CI verified

The shared Git application helper and its integration suite are now part of the workflow implementation. The helper rejects any non-clean checkout, including tracked, untracked, and ignored paths, before changing dataset files:

- `tools/apply_indice_payload.sh` is the single helper used by the privileged workflow path after payload validation.
- `tools/test_indice_publisher_git.py` creates temporary real Git repositories and exercises BR, US, and UK dataset application.
- The suite verifies stale-file replacement, staging restricted to allowlisted dataset paths, rejection of a dirty checkout, rejection of invalid base/missing payload before Git changes, and no branch/commit creation for a no-op.
- Both the workflow and test suite invoke the helper explicitly through `bash`; this avoids relying on executable-bit preservation in the repository.

The first CI attempt (run [46217704155](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46217704155), commit `9cd631b9caec52ce5bace710b94e138c3be5f611`) failed because the helper was invoked directly while its executable bit was not set. The failure was a process-launch permission error, not a failed Git assertion. The invocation was corrected in two isolated commits:

- `2eb8a7b67b8ca6e82dbf74146deefb2a504ac9a7` — test suite invokes `bash` explicitly.
- `46a92f847ccacce12f0ebb3ab940724bc33b422f` — workflow publisher invokes `bash` explicitly.

The final exact-commit CI run is [46217812775](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46217812775), on Ubuntu 26.04, with conclusion **success**:

- `workflow-privilege-audit`: PASS.
- Static privilege-separation assertions: PASS.
- Adversarial ZIP validator: **16/16 tests passed**.
- Synthetic Git publisher integration: **5/5 tests passed**, including rejection of an untracked checkout path.
- Rust native prototype: **23/23 tests passed**.
- Dedicated tmpfs mount-boundary test: **1/1 passed** (the mount fixture was actually mounted; this was not the optional skip).
- Separate-identity protected-parent DAC check: PASS.
- Parent-boundary negative control: PASS.
- `cargo fmt --check`: PASS.
- `cargo clippy --all-targets -- -D warnings`: PASS.

The run validates the shared helper in temporary Git repositories and the workflow's static wiring. It does **not** execute the privileged `publish` job: that job is guarded to run only on `refs/heads/main`. No production dataset, main branch, PR, merge, deployment, GSC or IndexNow action was touched.

The earlier statement in Section 7 that synthetic publisher integration remained a separate gate is superseded for the **helper-level synthetic integration only**. Independent review, production supervisor/FD trust proof, deployment ACL and protected-parent ACL evidence, and a controlled end-to-end publisher run remain outstanding. SEC-03 remains OPEN.


### Follow-up: reject untracked and ignored checkout state

A post-CI code review found that the helper's original `git diff` checks did not detect untracked files. The helper now checks `git status --porcelain --untracked-files=all --ignored=matching` and rejects any reported path before dataset replacement.

The regression test `test_untracked_checkout_path_is_rejected_without_staging` proves that an untracked file causes a fail-closed result without creating a branch or commit.

The latest exact-commit run is [46218099247](https://github.com/LU9DI/saas-reputacao-ia/actions/runs/46218099247), source commit `385daa739e5bbdf29df1e418ad5e219d344992ca`, conclusion **success**. It reran both jobs and verified **16/16** payload validator tests, **5/5** synthetic Git publisher tests, **23/23** Rust tests, the real tmpfs mount-boundary test (**1/1**), separate-identity DAC, parent-boundary negative control, formatting and Clippy.
