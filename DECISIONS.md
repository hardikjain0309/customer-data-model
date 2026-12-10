# Decisions

**How I structured the interface, and why.**

The UI has been divided into 6 sections

1. Dashboard page with quick actions like:
   1. Locations unmatched - Redirect to raw locations matcher page,
   2. Missing reference to metric - redirect to tables page to add reference or metrics page to delete it
   3. Stale source - Warning to refresh source

2. Locations page with:
   1. Matched raw locations mapped to all locations and option to unmatch
   2. Raw location matcher page with:
      1. suggestions with confidence levels
      2. options to match and unmatch,
      3. auto-selection of high-confidence matches,
      4. filters by confidence level of matches and
      5. bulk operations to clear or match,
      6. Confirmation upon unmatch stating last 30d sales which will be unaccounted upon unmatch along with source references in metrics and tables

3. Source page with:
   1. List of source with freshness status, coverage and matched
   2. Error shown in any location is still unmatched
   3. Source details page with
      1. Source details
      2. Coverage details (overall as well as dedicated, warning highlight in case of gaps in coverage)
      3. Raw location matcher for this location with common capabilities as location sub-page
      4. Table and metrics references

4. Metrics page with:
   1. Multi-step create/edit flow to selected sources and then compose formulas from source columns for the metric for each source
   2. List of metrics with source status, System types and edit delete confirmations
   3. Delete confirmation stating references to metric in tables

5. Tables page with:
   1. Create/edit flow to add columns with name and refering to a metric
   2. Card layout with column mappings
   3. Stale states for columns referencing metrics referencing stale sources
   4. Delete confirmation warning user that dashboard referencing the table will break

6. Model visualizer page which uses React flow library to create two graphs:
   1. Locations graph: Shows mapping from source -> raw location -> location ; with deep links into application for any clicked node and filters for source, matched, unmatched locations
   2. Tables graph: Shows mapping from source -> metric via source columns -> tables via table columns; with deep links into application for any clicked node

**How I modelled metrics, tables and mappings, and how I generated them.**

Models as defined in [types.ts](./src/mock/types.ts) were created keeping in mind 
1. The relationships b/w locations, sources, location mappings, metrics and tables, eg: metrics have  bindings field each member of which represent a reference to a source and a formula of it's columns
2. Fields incrementally added according to features, eg: Metrics versions field was added to support version history feature
3. Minimizing number of tables, eg: location mapping was modeled to include both suggestions (computed during generate phase) and matches, differentiated with status field (suggested | matched)

During generation:

Location Mappings are generated with the following confidence score logic:

- High: Exact address match (`${location.address}, ${location.city}, ${location.state}` is equal to raw location address)

- Medium: Partial address match (either location.city or location.street in present in raw location address)

- Low: Any meaningful words in raw location address or raw location name (words excluding state codes and common address words like street, avenue) appear in meaningful words in location address

Rest, metrics and tables are left empty for the user to model, the app only updates the store and derives facts

**Which actions I offer, and what each one means.**

1. If any location is unmatched:
   1. dashboard has an alert to redirect to raw location mapping page
   2. location's page has an alert to redirect to raw location mapping page
   3. source's page has row identifiers (error icons) to take action on sources with unmatched locations
2. Location matching suggestions: users can match with auto-selected high confidence matches or search low or medium confidence suggestion and filter by selection to bulk match a certain confidence matches
3. Unreferenced metrics:
   1. Unreferenced metrics number appears in an alert of dashboard 
   2. Users are redirected to metrics page where they can bulk remove such metrics using a simple quick filter and multi-select
4. Stale tables due to stale sources: stale source status is reflectied in metrics referencing such sources, and in tables referencing such metrics so users that track the source of staleness of a table right from tables page
5. One look overview of the whole model can be captured from model visualizer page to tie it all up
6. Gaps in coverage are highlighted in Source details page to nudge user to open coverage details to view them
7. Deleting metrics deleted the table columns post confirmation from user

**What I cut, and why.**

- Auto-generating metrics and tables: This required AI integration to derive commonality between source columns just through column names to come to canonical metrics which can be used in tables. Tables also require user input to understand which metrics are related to a business use case to club them, which would have required AI integration as well

- Metric version diff visualization and ability to use previous versions in tables: This would require re-modelling of metrics to have parent child relationships which was put out of scope due to time constraints

- Refreshing stale source: Generating new source data would have been static status manipulation in an In-Memory model as per my design, diluting the complexity of current implementation

**With one more day.**

- **Metric version pinning**: Let a table column point to a specific metric version. Show a side-by-side formula diff between versions, and tell the user which tables would change if they moved to the latest version.
- **Simulated source refresh with schema drift**: Instead of just flipping the stale status, a refresh would bring in a changed set of columns (for example, one renamed and one removed). This would show which metric bindings break and which tables they affect, which exercises your reference model much more than a status change.
- **Suggesting metrics without AI**: Normalize column names across sources (net_sales, NetSales, Net Sales would all become netsales) and offer a draft metric with a binding filled in for each source. This covers part of auto-generating metrics without needing an LLM.
- **Coverage warnings on metrics**: If a metric's sources don't cover every location, show that gap on the metric and on the tables that use it


**Where I overruled the agent.**

Areas where I steered the agent in a different direction than default

- Agent was allowing deletion of metrics and location mappings without calling out references during confirmation
- Agent included suggested mappings in model visualization leading to too many entries in graph 
- Unmatching capability was in location page but matching was only present in source details, I introduced bulk matching page navigatable from both locations and sources page
- Agent was not suggesting locations with matching words in address, I introduced medium and low confidence
- Agent was not showing coverage details only the number of locations covered by a source