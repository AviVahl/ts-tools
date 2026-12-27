import { readFileSync } from 'node:fs';
import type { LoadHookSync, RegisterHooksOptions, ResolveHookSync } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as ts from 'typescript/sync';
import { findFileUpSync, parseTsconfig } from './tsconfig.ts';

const isTypescriptFile = (url: string) =>
  url.endsWith('.ts') || url.endsWith('.tsx') || url.endsWith('.mts') || url.endsWith('.cts');

export interface CreateHooksOptions {
  compilerOptions: ts.CompilerOptions;
  cwd: string;
}

const definitionExtensions = new Set<string>(['.d.ts', '.d.cts', '.d.mts']);

export const defaultCompilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  inlineSourceMap: true,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  jsx: ts.JsxEmit.ReactJSX,
};

export function createDefaultHooks(cwd: string): RegisterHooksOptions {
  const tsconfigPath = findFileUpSync(cwd, 'tsconfig.json');
  const compilerOptions = tsconfigPath ? parseTsconfig(tsconfigPath) : defaultCompilerOptions;
  return createHooks({ cwd, compilerOptions });
}

export function createHooks({ cwd, compilerOptions }: CreateHooksOptions): RegisterHooksOptions {
  const api = new ts.API({ cwd });

  const moduleResolver = api.createModuleResolver(compilerOptions);
  const executionCompilerOptions = sanitizeCompilerOptions(compilerOptions);
  const isCommonJsOptions = executionCompilerOptions.module === ts.ModuleKind.CommonJS;

  const resolve: ResolveHookSync = (specifier, context, nextResolve) => {
    const { parentURL } = context;
    if (parentURL !== undefined && isTypescriptFile(parentURL)) {
      const { resolvedModule } = moduleResolver.resolveModuleName(specifier, fileURLToPath(parentURL));

      if (resolvedModule && !definitionExtensions.has(resolvedModule.extension)) {
        return {
          url: pathToFileURL(resolvedModule.resolvedFileName).href,
          shortCircuit: true,
        };
      }
    }

    return nextResolve(specifier, context);
  };

  const load: LoadHookSync = (url, context, nextLoad) => {
    if (isTypescriptFile(url)) {
      const filePath = fileURLToPath(url);
      const source = readFileSync(filePath, 'utf8');
      return {
        source: api.transpileModule(source, {
          fileName: filePath,
          compilerOptions: executionCompilerOptions,
        }).outputText,
        format: isCommonJsOptions || filePath.endsWith('.cts') ? 'commonjs' : 'module',
        shortCircuit: true,
      };
    } else {
      return nextLoad(url, context);
    }
  };

  return {
    resolve,
    load,
  };
}

function sanitizeCompilerOptions(originalOptions: ts.CompilerOptions): ts.CompilerOptions {
  const options = { ...originalOptions };
  if (options.module === undefined || isNodeModuleKind(options.module)) {
    options.module = ts.ModuleKind.ESNext;
  }
  options.inlineSourceMap = true;
  options.sourceMap = options.inlineSources = undefined;
  options.mapRoot = options.sourceRoot = undefined;
  options.outDir = undefined;
  options.noEmit = undefined;
  return options;
}

function isNodeModuleKind(moduleKind: ts.ModuleKind): boolean {
  return moduleKind >= ts.ModuleKind.Node16 && moduleKind <= ts.ModuleKind.NodeNext;
}
