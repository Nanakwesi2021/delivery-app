import fs from 'fs/promises';
import path from 'path';
import { AwsClient } from 'aws4fetch';

/** Where backups go: any S3-compatible bucket (R2, B2, S3...), or a folder for development and drills. */
export interface Store {
  where: string;
  /** A bucket holds the real shop's backups; a folder is for development. */
  shared: boolean;
  put(name: string, data: Buffer): Promise<void>;
  /** Null if there is no such file. */
  get(name: string): Promise<Buffer | null>;
  list(prefix: string): Promise<string[]>;
  remove(name: string): Promise<void>;
}

function folder(dir: string): Store {
  const at = (name: string) => path.join(dir, name);
  return {
    where: `folder ${dir}`,
    shared: false,
    async put(name, data) {
      await fs.mkdir(path.dirname(at(name)), { recursive: true, mode: 0o700 });
      // Renamed into place, so a crash cannot leave half a backup under a real name.
      await fs.writeFile(`${at(name)}.part`, data, { mode: 0o600 });
      await fs.rename(`${at(name)}.part`, at(name));
    },
    get: (name) => fs.readFile(at(name)).catch((e) => (e.code === 'ENOENT' ? null : Promise.reject(e))),
    async list(prefix) {
      const names = await fs.readdir(dir, { recursive: true }).catch((e) => (e.code === 'ENOENT' ? [] : Promise.reject(e)));
      return (names as string[]).map((n) => n.split(path.sep).join('/')).filter((n) => n.startsWith(prefix) && !n.endsWith('.part')).sort();
    },
    remove: (name) => fs.rm(at(name), { force: true })
  };
}

function bucket(): Store {
  const need = (k: string) => process.env[k] || (() => { throw new Error(`${k} is required for backups.`); })();
  const url = `${need('BACKUP_S3_ENDPOINT').replace(/\/$/, '')}/${need('BACKUP_S3_BUCKET')}`;
  const aws = new AwsClient({ accessKeyId: need('BACKUP_S3_KEY_ID'), secretAccessKey: need('BACKUP_S3_SECRET'), region: process.env.BACKUP_S3_REGION || 'auto', service: 's3', retries: 3 });
  const call = async (method: string, address: string, body?: Buffer) => {
    const res = await aws.fetch(address, { method, body: body as any, signal: AbortSignal.timeout(120_000) });
    if (!res.ok && res.status !== 404) throw new Error(`Backup storage answered ${res.status} to ${method}: ${(await res.text()).slice(0, 200)}`);
    return res;
  };
  const text = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);
  return {
    where: `bucket ${process.env.BACKUP_S3_BUCKET}`,
    shared: true,
    async put(name, data) {
      if ((await call('PUT', `${url}/${name}`, data)).status === 404) throw new Error('The backup bucket does not exist.');
    },
    async get(name) {
      const res = await call('GET', `${url}/${name}`);
      return res.status === 404 ? null : Buffer.from(await res.arrayBuffer());
    },
    async list(prefix) {
      const names: string[] = [];
      for (let token = ''; ; ) {
        const q = new URLSearchParams({ 'list-type': '2', prefix, ...(token ? { 'continuation-token': token } : {}) });
        const res = await call('GET', `${url}?${q}`);
        if (res.status === 404) throw new Error('The backup bucket does not exist.');
        const xml = await res.text();
        names.push(...text(xml, 'Key'));
        token = text(xml, 'NextContinuationToken')[0]?.replace(/&amp;/g, '&') || '';
        if (!token) return names.sort();
      }
    },
    async remove(name) {
      await call('DELETE', `${url}/${name}`);
    }
  };
}

/** Null when backups are not set up. */
export function backupStore(): Store | null {
  if (process.env.BACKUP_S3_BUCKET) return bucket();
  if (process.env.BACKUP_DIR) return folder(process.env.BACKUP_DIR);
  return null;
}
