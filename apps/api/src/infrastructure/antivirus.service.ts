import { Injectable } from '@nestjs/common';
import { Socket } from 'node:net';
import { env } from '../core/config';

export type ScanResult = { clean: true } | { clean: false; threat: string };

/** Minimal clamd INSTREAM client (internal network only). Throws when clamd is unreachable. */
@Injectable()
export class AntivirusService {
  scan(buf: Buffer, timeoutMs = 120_000): Promise<ScanResult> {
    return new Promise((resolve, reject) => {
      const sock = new Socket();
      let reply = '';
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error('clamd timeout'));
      }, timeoutMs);
      sock.on('error', (e) => {
        clearTimeout(timer);
        reject(e);
      });
      sock.on('data', (d) => (reply += d.toString()));
      sock.on('end', () => {
        clearTimeout(timer);
        const r = reply.replace(/\0/g, '').trim();
        if (/: OK$/.test(r)) resolve({ clean: true });
        else if (/FOUND$/.test(r)) resolve({ clean: false, threat: r.replace(/^stream: /, '').replace(/ FOUND$/, '') });
        else reject(new Error(`clamd: ${r || 'empty reply'}`));
      });
      sock.connect(env.CLAMAV_PORT, env.CLAMAV_HOST, () => {
        sock.write('zINSTREAM\0');
        const CHUNK = 64 * 1024;
        for (let i = 0; i < buf.length; i += CHUNK) {
          const part = buf.subarray(i, i + CHUNK);
          const len = Buffer.alloc(4);
          len.writeUInt32BE(part.length, 0);
          sock.write(len);
          sock.write(part);
        }
        sock.end(Buffer.alloc(4));
      });
    });
  }

  ping(): Promise<boolean> {
    return new Promise((resolve) => {
      const sock = new Socket();
      let reply = '';
      sock.setTimeout(3000, () => {
        sock.destroy();
        resolve(false);
      });
      sock.on('error', () => resolve(false));
      sock.on('data', (d) => (reply += d.toString()));
      sock.on('end', () => resolve(reply.includes('PONG')));
      sock.connect(env.CLAMAV_PORT, env.CLAMAV_HOST, () => sock.end('zPING\0'));
    });
  }
}
