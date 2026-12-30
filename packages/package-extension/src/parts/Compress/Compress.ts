import { createWriteStream } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { constants, createBrotliCompress } from 'node:zlib'
import tar from 'tar-fs'

// the archive can be inside the packed folder and must not be packed while it is being written
const packFolder = (inDir: string, outFile: string): tar.Pack => {
  const absoluteOutFile = resolve(outFile)
  return tar.pack(inDir, {
    ignore(path) {
      return resolve(path) === absoluteOutFile
    },
  })
}

export const compress = async (inDir: string, outFile: string): Promise<void> => {
  await mkdir(dirname(outFile), { recursive: true })
  await pipeline(packFolder(inDir, outFile), createBrotliCompress(), createWriteStream(outFile))
}

export const compressFasterButWithLowerCompression = async (inDir: string, outFile: string): Promise<void> => {
  await mkdir(dirname(outFile), { recursive: true })
  await pipeline(
    packFolder(inDir, outFile),
    createBrotliCompress({
      params: {
        [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MIN_QUALITY,
      },
    }),
    createWriteStream(outFile),
  )
}
