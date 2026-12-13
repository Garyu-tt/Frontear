# Frontear — Neural UI / Neural Compiler R11

Experimental neural interface engine for Noosphere. The UI is a projection of typed data and a small evolving neural network. No runtime dependencies.

## Run

```sh
npm test
python3 -m http.server 8000
```
Open http://localhost:8000/demo/. Add a typed value, change the goal, evolve the network or inject a structural fault.

## Implementation
- R01–R03: learned ranking, sizing and detail, dynamic data, bounded growth/pruning, SGD/Momentum.
- R04–R05: compositional genomes (up to six instructions), candidate selection, independent fresh acceptance samples, retained accepted genome history.
- Independent structural verifier: rejects foreign/duplicate references, restores missing nodes and repairs invalid spans.

This is a consolidated reimplementation, not byte-identical copies of earlier chat demos. The renderer and allowed mutation primitives remain deterministic. Training targets are synthetic; audit scores are descriptive, not proof of general usability, universal correctness, compute superiority, or technological singularity. Weight-update counts approximate training cost and exclude inference/validation. Demo actions only change local state. Browser UI not independently tested in this import.

## R06 Autonomous Scientist
Open `/research/` or run `npm run research`. The bounded researcher chooses a synthetic task family (coverage first), proposes composite genomes using its accepted library, compares on paired seeds and accepts only after a fresh three-seed gate improves mean MSE by >1%. A separate eight-seed audit per family is read-only and never used by selection. Accepted operators can be proposed to the live R05 engine, which retains its independent gate. The research log records hypotheses, candidates, costs, and acceptance evidence. The audit compares approximate deployment budgets, not total amortized research cost or wall-clock FLOPS; research and audit costs are reported separately. Tasks are synthetic, operator primitives and family selection are fixed, memory is in-process, and browser integration has not been independently tested.

## R07 Engram
Run `npm run engram -- .engram.json 3` repeatedly to resume research, or open `/research/`. Unique verified genomes form a DAG of first-discovery provenance; repeat evidence is recorded separately. Candidate generation reuses and recombines known genomes. A fresh paired gate against the current incumbent is required for promotion; the default incumbent is the strong known Momentum + FAST reference. The separate audit compares against both ordinary training and that strong reference. Checkpoints are versioned, restored by deterministic replay and rejected on inconsistency; replay recomputes experiments and is not free, and the seed is not authentication. CLI writes use atomic replacement for a single writer; browser storage is local and untrusted. The 24-round limit bounds replay. Browser UI and real interaction outcomes are not independently tested. Research costs exclude replay, inference and validation; no claim of end-to-end compute superiority.

## R08 Interaction Lab
Open `/interaction/` or run `npm run interaction`. The lab uses a six-weight pairwise neural ranker, with a context/intent/priority heuristic as the initial reference. It searches three learning rates, promotes only on fresh simulated scenario gates with no mean rank regression per goal/width group, and reports a separate 240-scenario audit. All actions remain reachable through the independent verifier. Interactive browser tasks record actual click count, wrong selections and elapsed time; completed tasks are only retained for local in-memory learning when the user opts in. No telemetry leaves the page. Layout stays frozen while a task is active. Simulated inspections are target rank, not measured human time or accessibility compliance. The fixture target rule is authored, not discovered; benchmark performance does not establish real-world usability. The new ranker is an isolated experimental surface; the original Neural UI continues to use its R05 engine. Browser UI not independently tested in this revision.

## R09 Metacognition
Open `/meta/` or run `npm run meta`. A 32-weight contextual linear value model learns predicted log error reduction for eight fixed genome candidates across three task families. The scheduler cycles task families, forces action coverage and then uses an optimistic learned score. Each round has a paired strong reference and a random-search control on identical seeds. Both arms are charged for reference and candidate training even where the implementation shares the reference. A separate 12-seed audit per family compares greedy learned recommendations, the best observed random-search candidate, the strong reference and plain training. Audit never trains the policy. The main demo can propose learned genomes to the existing gated engine; no unchecked policy replacement occurs. Reported work is weight updates, not total FLOPS or elapsed time. Fixed task families, fixed candidate catalog, in-memory meta-policy and synthetic tasks remain limitations. Browser E2E and R08 feedback integration are still pending. No claim that the learned scheduler is superior without audit evidence.

## R10 Recursive Intelligence
Run `npm run recursive` or open `/recursive/`. The outer loop mutates the research policy itself: shared versus task-local learning, exploration, prior, learning rate, and adaptive allocation of task trials. Each candidate trains an inner value model and is ranked on downstream held-out prediction quality relative to task-specific known genome references; a fresh meta gate must confirm improvement before replacement. Six separate audit episodes compare the evolved policy with the initial learned policy, uniform random search, and the fixed reference. Each arm has 18 paired trials per episode, plus three paired endpoint measurements. Work counts include logical reference/candidate training and endpoint evaluation; deterministic caching saves actual duplicate computation, and audit cache work is reported separately. Meta search cost is additional and reported in full in logical weight updates, not wall-clock/FLOPS. No unrestricted code synthesis, autonomous deployment, or singularity claim. The operator catalog and task generators are fixed; results are synthetic, audit seeds are fixed and should be retired if used to steer later revisions. Browser UI untested.

## R11 Neural Compiler
Run `npm run compiler`. A bounded semantic enumerator synthesizes three-input Boolean functions from NAND and argument references, using previously verified functions as callable macros with argument substitution. A separate scalar interpreter exhaustively verifies all eight inputs before publication. The library is a dependency DAG, supports validated atomic restore, and has bounded interpreter depth and execution steps. Search is deterministic, restricted to a small Boolean domain, and does not execute arbitrary code. The curriculum compares cold enumeration with reusable abstractions on identical specifications, reporting candidate probes and abstract expression costs; macro evaluation is more expensive per probe, so probe counts are not equivalent to elapsed time or total compute. Specifications are externally authored, not autonomously invented. No neural program synthesizer yet: this is a symbolic computational organ intended to be guided by the learned researcher later.

## Roadmap R12
Automatic abstraction selection, cost-aware reuse, broader task domains, independent transfer benchmark and integration with the learned researcher.
