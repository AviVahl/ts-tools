import { registerHooks, type ModuleHooks } from 'node:module';
import * as ts from 'typescript/sync';
import { createHooks } from './create-hooks.ts';
import { findFileUpSync, loadTsconfig } from './load-tsconfig.ts';

const defaultCompilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  inlineSourceMap: true,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  jsx: ts.JsxEmit.ReactJSX,
};

const cwd = process.cwd();
const tsconfigPath = findFileUpSync(cwd, 'tsconfig.json');
const compilerOptions = tsconfigPath ? loadTsconfig(tsconfigPath) : defaultCompilerOptions;

const hooks: ModuleHooks = registerHooks(createHooks({ compilerOptions, cwd }));
export { hooks };
