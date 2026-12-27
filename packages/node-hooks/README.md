# @ts-tools/node-hooks [![npm version](https://img.shields.io/npm/v/@ts-tools/node-hooks)](https://www.npmjs.com/package/@ts-tools/node-hooks)

[TypeScript](https://www.typescriptlang.org/) support for [Node.js](https://nodejs.org/).

This package exposes [node hooks](https://nodejs.org/docs/latest/api/module.html#customization-hooks), adding support for running `.ts` and `.tsx` files directly from source, in native esm mode.

Features:

- Implements a [synchronous `load` hook](https://nodejs.org/docs/latest/api/module.html#synchronous-loadurl-context-nextload):
  - Uses `transpileModule` (fast!). Leaves type-checking to other flows.
  - Allows execution of TypeScript code that cannot [run from source natively](https://nodejs.org/docs/latest/api/typescript.html) in Node.js (JSX and/or everything else not covered by [erasableSyntaxOnly](https://www.typescriptlang.org/tsconfig/#erasableSyntaxOnly)).
- Implements a [synchronous `resolve` hook](https://nodejs.org/docs/latest/api/module.html#synchronous-resolvespecifier-context-nextresolve):
  - Loads and uses ["paths"](https://www.typescriptlang.org/tsconfig/#paths) configuration from closest `tsconfig.json` to allow resolution of custom mappings.
  - Uses TypeScript itself to do the resolution. No custom glob/minimatch-based resolution that attempts to mimic the vanilla behavior.
- Loads closest `tsconfig.json` and adjusts it for working Node.js execution.
  - Source maps always work with Node's `--enable-source-maps`, and when setting breakpoints directly on `.ts/.tsx` sources.
  - Tested for many variations: `.ts`, `.tsx`, `.mts`, `.cts` files inside different npm package types (module/commonjs).
- Uses newest [registerHooks](https://nodejs.org/docs/latest/api/module.html#moduleregisterhooksoptions) Node.js API instead of the deprecated [register](https://nodejs.org/docs/latest/api/module.html#moduleregisterspecifier-parenturl-options) or [require.extensions](https://nodejs.org/api/modules.html#requireextensions) APIs.

## Getting started

Install the library as a dev dependency in an existing TypeScript project:

```
npm i @ts-tools/node-hooks --save-dev
```

Usage with [Node.js](https://nodejs.org/en/):

```
node --import @ts-tools/node-hooks ./my-script.ts
```

## Default Hooks

`@ts-tools/node-hooks` main entrypoint registers the default hooks.

It uses the following compiler options:

```ts
const compilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  inlineSourceMap: true,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  jsx: ts.JsxEmit.ReactJSX,
};
```

## Custom Hooks

`@ts-tools/node-hooks/lib` (notice the `/lib`) exposes a programmatic API, which can be used to create custom hooks:

```ts
import { registerHooks } from 'node:module';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHooks, parseTsconfig } from '@ts-tools/node-hooks/lib';

const tsconfigPath = fileURLToPath(new URL('./my-custom-tsconfig.json', import.meta.url));

registerHooks(
  createHooks({
    compilerOptions: parseTsconfig(tsconfigPath),
    cwd: dirname(tsconfigPath),
  }),
);
```

## License

MIT
