import { registerHooks } from 'node:module';
import * as ts from 'typescript/sync';
import { createHooks } from './create-hooks.ts';

const cwd = process.cwd();
const compilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  inlineSourceMap: true,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  jsx: ts.JsxEmit.ReactJSX,
};

registerHooks(createHooks({ compilerOptions, cwd }));
