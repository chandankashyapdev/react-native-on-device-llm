import {
  DocumentDirectoryPath,
  downloadFile,
  exists,
  moveFile,
  stat,
  unlink,
} from '@dr.pogodin/react-native-fs';

const BASE = 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main';
const MB = 1024 * 1024;

const MODEL = {
  remote: 'Qwen3.5-0.8B-Q4_K_M.gguf',
  local: 'Qwen3.5-0.8B-Q4_K_M.gguf',
  minBytes: 400 * MB,
};
// "mmproj" is the vision part; it must belong to the same model
const MMPROJ = {
  remote: 'mmproj-F16.gguf',
  local: 'Qwen3.5-0.8B-mmproj-F16.gguf',
  minBytes: 150 * MB,
};

async function ensureFile(
  file: typeof MODEL,
  onProgress: (percent: number) => void,
): Promise<string> {
  const path = `${DocumentDirectoryPath}/${file.local}`;
  if (await exists(path)) {
    return path;
  }

  const partPath = `${path}.part`;
  if (await exists(partPath)) {
    await unlink(partPath);
  }

  const { promise } = downloadFile({
    fromUrl: `${BASE}/${file.remote}`,
    toFile: partPath,
    progressDivider: 1,
    progress: ({ bytesWritten, contentLength }) => {
      if (contentLength > 0) {
        onProgress(bytesWritten / contentLength);
      }
    },
  });

  const { statusCode } = await promise;
  if (
    statusCode !== 200 ||
    Number((await stat(partPath)).size) < file.minBytes
  ) {
    await unlink(partPath);
    throw new Error(`Download failed (HTTP ${statusCode}).`);
  }

  await moveFile(partPath, path);
  return path;
}

/** Downloads (~0.75 GB in total) only what is missing. */
export async function ensureModels(onProgress: (percent: number) => void) {
  const model = await ensureFile(MODEL, f => onProgress(Math.floor(f * 70)));
  const mmproj = await ensureFile(MMPROJ, f =>
    onProgress(70 + Math.floor(f * 30)),
  );
  return { model, mmproj };
}
