import { marked, Renderer } from './vendor/marked.esm.js';

const escapeHtml = value => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function safeUrl(value) {
  try {
    const url = new URL(value, location.href);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function renderMovieReview(markdown) {
  const renderer = new Renderer();
  renderer.html = token => escapeHtml(token.text);
  return marked.parse(markdown, {
    async: false,
    renderer,
    walkTokens(token) {
      if (['link', 'image'].includes(token.type) && !safeUrl(token.href)) token.href = '#';
    },
  });
}

export async function loadMovieRecords() {
  const manifest = await fetch('./movies/index.json', { cache: 'no-cache' });
  if (!manifest.ok) throw new Error('无法读取电影目录');
  const paths = await manifest.json();
  if (!Array.isArray(paths) || new Set(paths).size !== paths.length ||
      paths.some(path => typeof path !== 'string' || !/^[\p{L}\p{N}_-]+\.md$/u.test(path))) {
    throw new Error('电影目录格式有误');
  }
  const records = await Promise.all(paths.map(async path => {
    const response = await fetch('./movies/' + encodeURIComponent(path), { cache: 'no-cache' });
    if (!response.ok) throw new Error('无法读取电影记录');
    const source = (await response.text()).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const match = source.match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
    if (!match) throw new Error('电影记录缺少信息区');
    const metadata = JSON.parse(match[1]);
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) ||
        typeof metadata.title !== 'string' || !metadata.title.trim() ||
        (metadata.point != null && (typeof metadata.point !== 'number' || metadata.point < 0 || metadata.point > 10))) {
      throw new Error('电影信息格式有误');
    }
    if (metadata.published !== true) return null;
    const stringField = key => typeof metadata[key] === 'string' ? metadata[key] : '';
    const image = stringField('cover_image');
    if (image && !safeUrl(image)) throw new Error('电影海报地址有误');
    const date = stringField('watch_date');
    return {
      name: metadata.title.trim(),
      creator: stringField('director'),
      year: stringField('release_date').slice(0, 4),
      cover: image, note: stringField('impression') || stringField('summary'),
      state: 'done', review: match[2], watched: date,
      score: metadata.point, recordPath: path,
    };
  }));
  return records.filter(Boolean).sort((a, b) => b.watched.localeCompare(a.watched));
}
