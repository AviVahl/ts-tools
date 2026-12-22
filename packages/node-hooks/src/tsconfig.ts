import * as fs from 'node:fs';
import * as path from 'node:path';
import * as ts from 'typescript/sync';

export const defaultCompilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  inlineSourceMap: true,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  jsx: ts.JsxEmit.ReactJSX,
};

/**
 * loads a tsconfig file
 * @returns adjusted compiler options (suitable for node hooks execution)
 */

export function loadTsconfig(tsconfigPath: string): ts.CompilerOptions {
  const api = new ts.API();
  const { options } = api.parseConfigFile(tsconfigPath);

  if (options.module === undefined || !isESModuleKind(options.module)) {
    options.module = ts.ModuleKind.ESNext;
  }

  if (options.moduleResolution === undefined) {
    options.moduleResolution = ts.ModuleResolutionKind.NodeNext;
  }
  options.inlineSourceMap = true;
  options.sourceMap = options.inlineSources = undefined!;
  options.mapRoot = options.sourceRoot = undefined!;
  options.outDir = undefined!;
  options.noEmit = undefined!;
  return options;
}

function isESModuleKind(moduleKind: ts.ModuleKind): boolean {
  return moduleKind >= ts.ModuleKind.ES2015 && moduleKind <= ts.ModuleKind.ESNext;
}

export function findFileUpSync(directoryPath: string, fileName: string): string | undefined {
  for (const directoryInChain of pathChainToRoot(directoryPath)) {
    const filePath = path.join(directoryInChain, fileName);
    try {
      if (fs.statSync(filePath).isFile()) {
        return filePath;
      }
    } catch {}
  }
  return;
}

function* pathChainToRoot(currentPath: string) {
  let lastPath: string | undefined;
  while (lastPath !== currentPath) {
    yield currentPath;
    lastPath = currentPath;
    currentPath = path.dirname(currentPath);
  }
}
