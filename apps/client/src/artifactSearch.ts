import type { RoomSnapshot } from '@samopalka/shared';

type DebugArtifact = NonNullable<RoomSnapshot['debug']>['artifacts'][number];

function normalize(value: string) {
  return value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е')
    .replaceAll('дальнобойность', 'дальность').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Match every search term independently, in any order, with tier and class filters. */
export function searchDebugArtifacts(catalog: readonly DebugArtifact[], query: string, tier = 'all', group = 'all') {
  const trimmed = query.trim().toLowerCase();
  const exactId = catalog.find(a => a.id.toLowerCase() === trimmed)?.id;
  const terms = normalize(query).split(' ').filter(Boolean);
  return catalog.filter(a => {
    if ((tier !== 'all' && String(a.tier) !== tier) || (group !== 'all' && a.group !== group)) return false;
    if (exactId) return a.id === exactId;
    if (!terms.length) return true;
    const haystack = normalize(`${a.id} ${a.title} ${a.description}`);
    return terms.every(term => haystack.includes(term));
  }).sort((a, b) => a.title.localeCompare(b.title, 'ru') || a.tier - b.tier || a.id.localeCompare(b.id));
}
