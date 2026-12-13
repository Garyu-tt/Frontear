# Frontear — Neural UI / Neural Genome R05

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

## Roadmap R06
Autonomous experiment selection, reusable learned operators, equal total-cost baselines, held-out real interaction tasks, persistence and incremental rendering. Keep the verifier independent of the evolving system.
