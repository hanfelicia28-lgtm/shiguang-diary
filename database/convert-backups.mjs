import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapBackups } from './backup-mapping.mjs';
const options = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const key = process.argv[i]; const value = process.argv[i + 1];
  if (!['--user-id', '--diary', '--collections', '--output'].includes(key) || !value || options[key]) throw new Error('用法：node database/convert-backups.mjs --user-id UUID [--diary 日记.json] [--collections 收藏.json] [--output database/private/import.private.json]');
  options[key] = value;
}
if (!options['--diary'] && !options['--collections']) throw new Error('请至少提供一份日记或收藏备份。');
const outputRoot = fileURLToPath(new URL('./private/', import.meta.url));
const output = resolve(options['--output'] || resolve(outputRoot, 'import.private.json'));
if (!output.toLowerCase().endsWith('.private.json')) throw new Error('输出文件必须以 .private.json 结尾，避免意外提交私人记录。');
const payload = mapBackups({ userId: options['--user-id'],
  diaryText: options['--diary'] ? await readFile(options['--diary'], 'utf8') : undefined,
  collectionText: options['--collections'] ? await readFile(options['--collections'], 'utf8') : undefined });
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(payload, null, 2), { flag: 'wx' });
console.log('已生成私有导入文件，未上传：' + output);
