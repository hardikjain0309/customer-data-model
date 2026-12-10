# Your model and API layer go here

The scaffolding in `src/data/` is given. Everything the Customer Data Model owns is yours: metrics, tables, location mappings, and the API layer that serves and changes them.

A possible shape, change it freely:

```
src/mock/
  generate.ts     # seeded generator: reads src/data/*, writes your model
  model.json      # or build it in memory
  store.ts        # session state; applies writes
  api.ts          # async functions the UI calls; enforces preconditions; returns effects; adds latency
```
