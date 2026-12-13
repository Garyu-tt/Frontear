# Frontear — Neural UI / Autonomous Scientist R06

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

## Roadmap R07
Persist and reload verified experiment memory, add real interaction benchmarks, compare total compute against stronger baselines and add incremental rendering. Keep the verifier independent.
