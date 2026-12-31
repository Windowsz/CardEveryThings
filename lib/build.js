// เลขเวอร์ชันของหน้าเว็บ คิดจากเนื้อไฟล์จริง หน้าที่เปิดค้างไว้ใช้เทียบว่ามีของใหม่หรือยัง
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../public', import.meta.url));

export function buildId(root = ROOT) {
  try {
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && /\.(html|css|js|mp3)$/.test(f.name))
      .map((f) => path.join(f.parentPath, f.name))
      .sort();
    const hash = createHash('sha256');
    for (const f of files) hash.update(path.relative(root, f)).update('\0').update(readFileSync(f));
    return files.length ? hash.digest('hex').slice(0, 12) : null;
  } catch {
    return null; // หาไฟล์ไม่เจอ: หน้าเว็บจะแค่ไม่อัปเดตเอง เกมยังเล่นได้
  }
}
