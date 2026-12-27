import { equal, notEqual, ok } from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { stripVTControlCharacters } from 'node:util';

describe('@ts-tools/node-hooks', () => {
  const tsToolsOwnNodeModules = join(import.meta.dirname, '../../../../node_modules');

  function createTempDirectory(prefix = 'fixture-') {
    const path = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
    return { path, [Symbol.dispose]: () => rmSync(path, { recursive: true, force: true }) };
  }

  async function initNpmPackage(directoryPath: string, moduleType?: 'commonjs' | 'module') {
    const packageJson = { name: 'test-package', version: '1.0.0', type: moduleType };
    writeFileSync(join(directoryPath, 'package.json'), JSON.stringify(packageJson, null, 2) + '\n');
    symlinkSync(tsToolsOwnNodeModules, join(directoryPath, 'node_modules'), 'junction');
  }

  function spawnNodeWithHooks(filePath: string) {
    const { status, output } = spawnSync(
      'node',
      ['--import', '@ts-tools/node-hooks', '--enable-source-maps', filePath],
      { encoding: 'utf-8', cwd: dirname(filePath) },
    );
    return { status, output: stripVTControlCharacters(output.join('\n')).trim() };
  }

  for (const moduleType of ['module', 'commonjs', undefined] as const) {
    const moduleTypeDescription = moduleType ? `with "type": "${moduleType}"` : 'without explicit "type"';

    describe(`npm package ${moduleTypeDescription} in package.json`, () => {
      for (const fileExtension of ['.ts', '.tsx', '.mts', '.cts'] as const) {
        it(`executes basic ${fileExtension} files`, () => {
          using tempDir = createTempDirectory();
          initNpmPackage(tempDir.path, moduleType);
          const filePath = join(tempDir.path, `main${fileExtension}`);
          writeFileSync(filePath, `console.log('Hello from ${fileExtension}');`);

          const { status, output } = spawnNodeWithHooks(filePath);

          equal(status, 0, output);
          equal(output, `Hello from ${fileExtension}`);
        });

        it(`handles empty ${fileExtension} files`, () => {
          using tempDir = createTempDirectory();
          initNpmPackage(tempDir.path, moduleType);
          const filePath = join(tempDir.path, `main${fileExtension}`);
          writeFileSync(filePath, ``);

          const { status, output } = spawnNodeWithHooks(filePath);
          equal(status, 0, output);
        });

        it(`transpiles ${fileExtension} files with types`, () => {
          using tempDir = createTempDirectory();
          initNpmPackage(tempDir.path, moduleType);
          const filePath = join(tempDir.path, `main${fileExtension}`);
          writeFileSync(filePath, `export const a: string = 'Hello';`);

          const { status, output } = spawnNodeWithHooks(filePath);

          equal(status, 0, output);
        });

        it(`handles ${fileExtension} files with imports`, () => {
          using tempDir = createTempDirectory();
          initNpmPackage(tempDir.path, moduleType);
          const filePath = join(tempDir.path, `main${fileExtension}`);
          const fileContents = `
import { platform } from 'node:os';
import * as osNamespace from 'node:os';
import osDefault from 'node:os';
console.log('Current platform is: ' + platform());
console.log('Current platform is: ' + osNamespace.platform());
console.log('Current platform is: ' + osDefault.platform());
`;
          writeFileSync(filePath, fileContents);

          const { status, output } = spawnNodeWithHooks(filePath);

          equal(status, 0, output);
        });

        it(`maps source-maps for ${fileExtension} files that throw errors`, () => {
          using tempDir = createTempDirectory();
          initNpmPackage(tempDir.path, moduleType);
          const filePath = join(tempDir.path, `main${fileExtension}`);
          const fileContents = `// tests source-maps locations
interface ITest {
  name: string;
  age: number;
}

function runMe() {
  if (true) {
    throw new Error("this should be line 9, col 11");
  }
}

runMe();
`;
          writeFileSync(filePath, fileContents);

          const { status, output } = spawnNodeWithHooks(filePath);

          notEqual(status, 0, output);
          ok(output.includes(`runMe (${filePath}:9:11)`), output);
        });
      }

      it(`executes .tsx files with jsx syntax`, () => {
        using tempDir = createTempDirectory();
        initNpmPackage(tempDir.path, moduleType);

        const filePath = join(tempDir.path, `main.tsx`);
        const fileContents = `
import ReactDOMServer from 'react-dom/server';
console.log(ReactDOMServer.renderToStaticMarkup(<div style={{ width: 10, height: 20 }} />));
`;
        writeFileSync(filePath, fileContents);

        const { status, output } = spawnNodeWithHooks(filePath);

        equal(status, 0, output);
        equal(output, `<div style="width:10px;height:20px"></div>`, output);
      });

      for (const tsModuleKind of [
        'CommonJS',
        'ES2015',
        'ES2020',
        'ES2022',
        'ESNext',
        'Node16',
        'Node18',
        'Node20',
        'NodeNext',
        'Preserve',
      ] as const) {
        it(`supports tsconfig.json with "module" set to "${tsModuleKind}"`, () => {
          using tempDir = createTempDirectory();
          initNpmPackage(tempDir.path, moduleType);

          const filePath = join(tempDir.path, `main.tsx`);
          const fileContents = `
import * as path from 'node:path';
console.log(path.posix.join('a', 'b', 'c'));
`;
          writeFileSync(filePath, fileContents);

          const tsconfigContents = {
            compilerOptions: {
              module: tsModuleKind,
            },
          };
          writeFileSync(join(tempDir.path, 'tsconfig.json'), JSON.stringify(tsconfigContents, null, 2) + '\n');

          const { status, output } = spawnNodeWithHooks(filePath);

          equal(status, 0, output);
          equal(output, 'a/b/c', output);
        });
      }
    });
  }

  it('supports resolutions defined in tsconfig.json', () => {
    using tempDir = createTempDirectory();
    initNpmPackage(tempDir.path);
    const tsconfigContents = {
      compilerOptions: {
        paths: {
          '@utils/*': ['src/utils/*'],
        },
      },
    };
    writeFileSync(join(tempDir.path, 'tsconfig.json'), JSON.stringify(tsconfigContents, null, 2) + '\n');
    const utilsDir = join(tempDir.path, 'src', 'utils');
    mkdirSync(utilsDir, { recursive: true });
    const utilFilePath = join(utilsDir, 'helper.ts');
    writeFileSync(utilFilePath, `export function greet(name: string) { return \`Hello, \${name}!\`; }`);

    const mainFilePath = join(tempDir.path, 'main.ts');
    writeFileSync(
      mainFilePath,
      `
import { greet } from '@utils/helper';
console.log(greet('World'));
`,
    );

    const { status, output } = spawnNodeWithHooks(mainFilePath);

    equal(status, 0, output);
    equal(output, 'Hello, World!', output);
  });
});
