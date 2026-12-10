# Customer Data Model

Vite + React + TypeScript

```bash
npm install
npm run dev
```

## Starting state

The app starts from the scaffolding only: 40 locations and 7 sources. Raw locations are not matched yet (only suggestions exist), and there are no metrics or tables. Everything is kept in memory, so reloading the page returns to this blank model.

## Load the prepared model

To explore the app with a fully built model instead of starting from blank, load [`model-snapshot.json`](./model-snapshot.json). It contains:

- All 221 raw locations matched to their locations
- 26 metrics, bound to source columns
- 5 tables built on those metrics

Steps:

1. Run `npm run dev` and open the app.
2. Click **Model snapshot** in the navigation (`/snapshot`).
3. Under **Upload**, click **Choose JSON file** and select `model-snapshot.json` from this folder.
4. Check the counts shown for the file, then click **Replace model**.

The upload replaces the whole in-memory model, so any changes made earlier in the session are lost. Reload the page to go back to the blank model. The **Download JSON** button on the same page saves the current model, so you can save your own work and load it again later.

Once the snapshot is loaded, the **Model visualizer** page shows the full graph from sources to raw locations to locations, and from sources to metrics to tables.

## Structure

```
src/
  data/          # The scaffolding: locations.json, sources.json. Given. Do not clean it.
  model.ts       # Shapes of the scaffolding files
  mock/          # Generator, in-memory store, mock API and snapshot import/export
  api/           # Services the pages call
  pages/         # Dashboard, locations, sources, metrics, tables, model visualizer, snapshot
  components/    # Shared UI
  utils/         # Formula checking, formatting, helpers
```

See [DECISIONS.md](./DECISIONS.md) for how the interface and model are designed.
