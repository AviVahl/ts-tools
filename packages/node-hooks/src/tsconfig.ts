import * as fs from 'node:fs';
import * as path from 'node:path';
import * as ts from 'typescript/sync';

export function parseTsconfig(tsconfigPath: string): ts.CompilerOptions {
  return new ts.API().parseConfigFile(tsconfigPath).options;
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
