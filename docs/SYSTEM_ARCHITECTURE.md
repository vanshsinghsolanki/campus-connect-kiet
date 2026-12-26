# Campus Connect architecture

The website and API run independently. The shared sample file is a development input. Seeding MongoDB does not change the website.

```mermaid
flowchart TD
    F["Sample data.js"] --> C["Browser CC.api"]
    C --> P["HTML page controllers"]
    P --> L["Local demo state"]
    F --> S["Development seed"]
    S --> D[("MongoDB profiles")]
    T["HTTP client"] --> A["Express /api/v1"]
    A --> H["Health probes"]
    A --> R["Profile queries"]
    R --> M["Mongoose"]
    M --> D
```

## Service lifecycle

1. `src/config.js` validates environment settings. `src/database.js` sets a five-second server selection timeout and a five-second default query time limit. These limits apply separately. The overall HTTP request can take longer.
2. `src/index.js` connects before opening the HTTP listener. Startup fails if the initial database connection or port binding fails.
3. `src/app.js` adds request IDs, logging, Helmet and exact-origin checks. Liveness and readiness have their own routes outside the client quota. Other API requests pass through rate limiting and bounded JSON parsing.
4. The profile router checks filters and ID format, limits returned fields and paginates lists. Readiness and database routes check connection state before work. `src/http.js` formats public errors and writes one structured request record on response close.
5. SIGINT or SIGTERM marks the process as draining, stops new connections and closes MongoDB after HTTP work completes. The shutdown deadline is ten seconds.

## Integration boundary

The browser expects arrays, synchronous lookups and multi-select filters. The current API returns a page and pagination metadata. Introduce a shared adapter and explicit detail fetches before connecting Campus Hub. Handle empty pages, loading, rejected requests and retries in the existing UI. Add verified backend identity before enabling any personal actions.
