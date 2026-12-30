import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as BundleJs from '../src/parts/BundleJs/BundleJs.js'

const getTmpDir = async (): Promise<string> => {
  const parent = await realpath(tmpdir())
  return mkdtemp(join(parent, 'foo-'))
}

const writeDependency = async (root: string, name: string, content: string): Promise<void> => {
  const folder = join(root, 'node_modules', name)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'package.json'), JSON.stringify({ main: 'index.js', name, type: 'module' }))
  await writeFile(join(folder, 'index.js'), content)
}

const warnings: string[] = []

const addWarning = (...args: readonly unknown[]): void => {
  warnings.push(args.join(' '))
}

beforeEach(() => {
  warnings.length = 0
  jest.spyOn(console, 'warn').mockImplementation(addWarning)
  jest.spyOn(console, 'error').mockImplementation(addWarning)
})

afterEach(() => {
  jest.restoreAllMocks()
})

test('bundleJs - transforms typescript', async () => {
  const root = await getTmpDir()
  await writeFile(join(root, 'add.ts'), 'export const add = (a: number, b: number): number => a + b\n')
  await writeFile(join(root, 'main.ts'), `import { add } from './add.ts'\n\nexport const result: number = add(1, 2)\n`)
  const outFile = join(root, 'dist', 'main.js')
  await BundleJs.bundleJs(join(root, 'main.ts'), outFile, false)
  const output = await readFile(outFile, 'utf8')
  expect(output).toContain('const add = (a, b) => a + b;')
  expect(output).toContain('const result = add(1, 2);')
  expect(warnings).toStrictEqual([])
})

test('bundleJs - keeps electron external without warning', async () => {
  const root = await getTmpDir()
  await writeDependency(root, 'ipc', `export const load = () => import('electron')\n`)
  await writeFile(join(root, 'main.ts'), `export { load } from 'ipc'\n`)
  const outFile = join(root, 'dist', 'main.js')
  await BundleJs.bundleJs(join(root, 'main.ts'), outFile, false)
  expect(await readFile(outFile, 'utf8')).toContain(`import('electron')`)
  expect(warnings).toStrictEqual([])
})

test('bundleJs - bundles large dependency without warning', async () => {
  const root = await getTmpDir()
  await writeDependency(root, 'large', `export const large = '${'a'.repeat(600_000)}'\n`)
  await writeFile(join(root, 'main.ts'), `export { large } from 'large'\n`)
  const outFile = join(root, 'dist', 'main.js')
  await BundleJs.bundleJs(join(root, 'main.ts'), outFile, false)
  const output = await readFile(outFile, 'utf8')
  expect(output.length).toBeGreaterThan(600_000)
  expect(warnings).toStrictEqual([])
})
