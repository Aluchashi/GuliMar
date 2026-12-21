import { NAME_MAX_GRAPHEMES } from './constants.js';
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('bn',{granularity:'grapheme'}) : null;
export function sanitizeName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/\s+/gu,' ').trim();
  const length = segmenter ? [...segmenter.segment(name)].length : Array.from(name).length;
  return length > 0 && length <= NAME_MAX_GRAPHEMES ? name : null;
}
