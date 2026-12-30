import { test, expect } from '@jest/globals'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createBrotliDecompress } from 'node:zlib'
import tar from 'tar-fs'
import * as Compress from '../src/parts/Compress/Compress.js'

const getTmpDir = (): Promise<string> => {
  return mkdtemp(join(tmpdir(), 'foo-'))
}

const extract = async (inFile: string, outDir: string): Promise<void> => {
  await mkdir(outDir, { recursive: true })
  await pipeline(createReadStream(inFile), createBrotliDecompress(), tar.extract(outDir))
}

test('compress', async () => {
  const tmpDir = await getTmpDir()
  const tmpDir2 = await getTmpDir()
  const tmpDir3 = await getTmpDir()
  await writeFile(`${tmpDir}/abc.txt`, 'abc')
  await Compress.compress(tmpDir, `${tmpDir2}/result.tar.br`)
  await extract(`${tmpDir2}/result.tar.br`, tmpDir3)
  expect(await readFile(`${tmpDir3}/abc.txt`, 'utf8')).toBe('abc')
})

test('compressFasterButWithLowerCompression', async () => {
  const tmpDir = await getTmpDir()
  const tmpDir2 = await getTmpDir()
  const tmpDir3 = await getTmpDir()
  await writeFile(`${tmpDir}/abc.txt`, 'abc')
  await Compress.compressFasterButWithLowerCompression(tmpDir, `${tmpDir2}/result.tar.br`)
  await extract(`${tmpDir2}/result.tar.br`, tmpDir3)
  expect(await readFile(`${tmpDir3}/abc.txt`, 'utf8')).toBe('abc')
})

test('compress - excludes archive inside of packed folder', async () => {
  const tmpDir = await getTmpDir()
  const tmpDir2 = await getTmpDir()
  const outFile = join(tmpDir, 'extension.tar.br')
  await writeFile(join(tmpDir, 'abc.txt'), 'abc')
  await writeFile(outFile, 'previous archive')
  await Compress.compress(tmpDir, outFile)
  await extract(outFile, tmpDir2)
  expect(await readdir(tmpDir2)).toStrictEqual(['abc.txt'])
})

test('compressFasterButWithLowerCompression - excludes archive inside of packed folder', async () => {
  const tmpDir = await getTmpDir()
  const tmpDir2 = await getTmpDir()
  const outFile = join(tmpDir, 'extension.tar.br')
  await writeFile(join(tmpDir, 'abc.txt'), 'abc')
  await writeFile(outFile, 'previous archive')
  await Compress.compressFasterButWithLowerCompression(tmpDir, outFile)
  await extract(outFile, tmpDir2)
  expect(await readdir(tmpDir2)).toStrictEqual(['abc.txt'])
})
