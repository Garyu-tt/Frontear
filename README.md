[**English**](README.md) · [Русский](README.ru.md) · [Українська](README.uk.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/frontear-banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/brand/frontear-banner-light.svg">
  <img alt="Frontear" src="docs/assets/brand/frontear-banner-light.svg" width="100%">
</picture>

**A bounded research lab for neural interfaces, verified search and reusable knowledge.**

[Documentation](docs/README.md) · [Status](docs/public/STATUS.md) · [Roadmap](docs/public/ROADMAP.md) · [Research history](docs/history/README_R23.md)

## Why I am building Frontear

I want to understand which parts of an interface or a search strategy can learn from experience while their correctness remains independently checkable. Frontear starts with typed data and a small neural UI, then explores Boolean synthesis, finite algebras and inherited search programs. I am **Mirbi (Garyu-tt)**, the founder and author of this research direction.

The experiments have explicit domains, budgets and acceptance rules. A learned proposal still has to pass a separate verifier. The project is a place to examine those mechanisms, their costs and their limits.

## What is implemented

Snapshot: **19 December 2026**, default `main` at [`ef65876e`](https://github.com/Garyu-tt/Frontear/commit/ef65876e572b774f09f399bb5e18e9620cfbd16e), R23.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/frontear-architecture-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/brand/frontear-architecture-light.svg">
  <img alt="Frontear: architecture" src="docs/assets/brand/frontear-architecture-light.svg" width="100%">
</picture>

Implementation and integration boundaries; the linked status record identifies the evidence.

| Area | Implemented scope and source |
| --- | --- |
| Neural UI | Learned ranking, sizing and detail; bounded network mutation and a separate structural layout verifier. [`engine.js`](src/engine.js), [`verify.js`](src/verify.js) |
| Verified knowledge | NAND synthesis, independently evaluated proofs, provenance and replay-validated checkpoints. [`compiler.js`](src/compiler.js), [`collective.js`](src/collective.js), [`noosphere.js`](src/noosphere.js) |
| Finite-domain research | Two-input expressions over authored domains of 2–5 values; exhaustive validation of discovered operation tables. [`universal.js`](src/universal.js), [`discovery.js`](src/discovery.js) |
| Local parallel search | Real Node worker threads with bounded jobs and coordinator-side proof checks. This is local execution, not a network of research nodes. [`distributed.js`](src/distributed.js) |
| Strategy and language evolution | A bounded strategy DSL, fresh acceptance gates and inherited macros from explicitly selected positive source controls. [`evolution.js`](src/evolution.js), [`language.js`](src/language.js) |

These are related experiments, not one fully integrated runtime. In particular, the R21 parallel coordinator does not integrate the R19/R20 adapters or the R18 learned policy. Browser interfaces have not received independent end-to-end acceptance in this snapshot. [Exact boundaries and open PRs](docs/public/STATUS.md).

## Run locally

Use **Node.js 20 or newer**; CI uses Node 22. There are no package runtime dependencies. Python is only needed for the simple static-file server below. [Package scripts](package.json) · [CI configuration](.github/workflows/test.yml).

```sh
git clone https://github.com/Garyu-tt/Frontear.git
cd Frontear
npm test
npm run language
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the neural UI demo](http://127.0.0.1:8000/demo/). Other local surfaces are `/research/`, `/interaction/`, `/meta/` and `/recursive/`. Each command in `package.json` runs a particular experiment; their detailed assumptions remain in the [R01–R23 research record](docs/history/README_R23.md).

## How to read the results

A solution is checked against every input in its finite domain. That supports the specific solved task; it does not establish general intelligence or real-world UI usability. Many reports count heterogeneous logical operations rather than elapsed time or total FLOPS. R23 also excludes mining and expansion bookkeeping from its work counter.

The R21 reference run explicitly found three worker threads slower than the inline control on its fine-grained workload. R23 uses selected successful source seeds, not a random sample. Those details are part of the result. The repository makes no claim of AGI, technological singularity or superiority over other research systems. [Historical methods and controls](docs/history/README_R23.md).

## Development philosophy

I actively use large language models and autonomous AI agents. I define the concept, architecture, requirements and quality criteria; independent agents contribute implementation, research, optimization, debugging and review. I invest substantial personal funds, computing resources and time in this process.

Quality means reproducible experiments, correct behavior and a working system. Automated tests, separate acceptance gates and recorded failures matter more than how a source file was written. Frontear's present evidence is local and synthetic; hardware trials elsewhere in the ecosystem are not evidence for this lab. Human direction, agent contributions and upstream authorship remain distinct.

## Place in the ecosystem

Frontear explores adaptive presentation and verified search within the broader [Mirbi ecosystem](https://github.com/Garyu-tt/Garyu-tt). [ExoUI](https://github.com/Garyu-tt/ExoUI) develops shared native visual components; [motes](https://github.com/Garyu-tt/motes) develops an agent control plane. These are related directions, not dependencies or completed integrations of Frontear's current experiments.

The next research step is multi-generation inheritance with fixed and equally funded non-inheriting controls, clearer total-cost accounting and independently tested browser behavior. [Roadmap](docs/public/ROADMAP.md).

## Credits and licensing

**Mirbi (Garyu-tt)** defines the concept and architectural direction. The inspected default-branch history records contributions under `Garyu-tt`; the development method above acknowledges AI assistance without inventing individual identities or transferring authorship.

**No project-wide license is declared in this snapshot.** This documentation does not add one. Consult [Credits and acknowledgements](docs/public/CREDITS.md) and [Third-party notices](docs/public/THIRD_PARTY_NOTICES.md) before reuse or distribution.

[Issues](https://github.com/Garyu-tt/Frontear/issues) · [Open PRs](https://github.com/Garyu-tt/Frontear/pulls) · [Actions](https://github.com/Garyu-tt/Frontear/actions)
