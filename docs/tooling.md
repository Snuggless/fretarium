# Tooling decisions

## TypeScript 7 with typescript-eslint

Fretarium type-checks with TypeScript 7.0.2. TypeScript 7 no longer exposes the
legacy programmatic JavaScript API expected by current `typescript-eslint`.

The project therefore uses Microsoft's documented side-by-side package layout:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@7.0.2",
    "typescript": "npm:@typescript/typescript6@6.0.2"
  }
}
```

`@typescript/native` owns the `tsc` executable used by `npm run typecheck`.
The `typescript` name resolves to TypeScript 6.0.2 only for tools that still
require that compiler API, including the current eslint integration. The source
is checked with the native 7.0.2 compiler.

The project will remove the TypeScript 6 alias when typescript-eslint adds a
supported TypeScript 7.1+ API. A version bump alone must not remove the
distinction without rerunning lint and strict type-check evidence.

## Peer resolution

Next 16.5.1's ESLint preset still declares a TypeScript `<6.1` peer range while
its side-by-side installation is valid. `.npmrc` enables legacy peer resolution
to preserve the exact requested Next, TypeScript 7, and ESLint toolchain.
