import { fromBuffer } from 'file-type';
import sharp from 'sharp';

export const DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png'];

/** Magic-byte check (never trust the extension or the declared type) + metadata stripping for images. */
export async function inspectDocument(buf: Buffer): Promise<{ mime: string; data: Buffer } | null> {
  const ft = await fromBuffer(buf);
  if (!ft || !DOC_MIMES.includes(ft.mime)) return null;
  if (ft.mime === 'application/pdf') {
    if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return null;
    return { mime: ft.mime, data: buf };
  }
  try {
    const img = sharp(buf, { failOn: 'error' }).rotate();
    const data = ft.mime === 'image/png' ? await img.png().toBuffer() : await img.jpeg({ quality: 88 }).toBuffer();
    return { mime: ft.mime, data };
  } catch {
    return null;
  }
}

/** Display-only filename (never used as a storage path). */
export function displayFilename(name: string): string {
  const base = (name || 'document').split(/[\\/]/).pop()!;
  return base.replace(/[\u0000-\u001f<>:"|?*]+/g, '_').slice(0, 120) || 'document';
}
