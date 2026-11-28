# @devstack/api (private)

The typed contract between DevStack Core and every other DevStack extension. It is **not published**: each extension imports it and esbuild bundles it in.

- `API_VERSION`, `EXTENSION_IDS`
- Types: `DevStackApi`, `ServiceProvider`, `ServiceStatus`, `DoctorFinding`, `DevStackConfig`, `RuntimeSpec`, ...
- Helpers: `getCoreApi()`, `getOptionalApi()`, `isValidServiceId()`, `isSafeName()`

Change rules are in `../docs/ARCHITECTURE.md`. Every change here needs:
1. A unit test in `src/index.test.ts`
2. `API_VERSION` bumped if a member was changed or removed
3. A note in `../docs/ARCHITECTURE.md`
