import type {
  BackupPayload,
  LegislationItem,
  ReviewFinding,
  RiskLevel,
} from '../types/legal';

export function filterFindingsByRisk(
  findings: ReviewFinding[],
  filter: 'todos' | RiskLevel
): ReviewFinding[] {
  if (filter === 'todos') return findings;
  return findings.filter((item) => item.risk === filter);
}

export function countFindingsByRisk(findings: ReviewFinding[]): {
  todos: number;
  alto: number;
  medio: number;
  bajo: number;
} {
  let alto = 0;
  let medio = 0;
  let bajo = 0;
  for (const item of findings) {
    if (item.risk === 'alto') alto += 1;
    else if (item.risk === 'medio') medio += 1;
    else if (item.risk === 'bajo') bajo += 1;
  }
  return {
    todos: findings.length,
    alto,
    medio,
    bajo,
  };
}

/**
 * Selects the most relevant active legislation items to feed as RAG context.
 */
export function selectRelevantLegislation(
  query: string,
  items: LegislationItem[],
  maxItems = 8
): LegislationItem[] {
  const active = items.filter((item) => item.includeInRag);
  if (active.length === 0) return [];

  const normalized = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scored = active.map((item) => {
    const haystack = `${item.title} ${item.shortTitle} ${item.areaLabel} ${item.summary} ${item.fullText ?? ''}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let score = item.isCustom ? 2 : 0;
    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += item.shortTitle.toLowerCase().includes(token) ? 4 : 2;
      }
    }
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matching = scored.filter((s) => s.score > 0).map((s) => s.item);
  if (matching.length > 0) return matching.slice(0, maxItems);

  // Fallback: always include CRBV + custom imported texts first
  const customs = active.filter((i) => i.isCustom);
  const core = active.filter((i) => !i.isCustom).slice(0, Math.max(0, 3 - customs.length));
  return [...customs, ...core].slice(0, maxItems);
}

export function isValidBackupPayload(input: unknown): input is BackupPayload {
  if (!input || typeof input !== 'object') return false;
  const obj = input as Record<string, unknown>;
  if (obj.app !== 'AsistenteCJ' || obj.version !== 1) return false;
  if (!obj.profile || typeof obj.profile !== 'object') return false;
  if (!obj.workspace || typeof obj.workspace !== 'object') return false;

  const profile = obj.profile as Record<string, unknown>;
  const workspace = obj.workspace as Record<string, unknown>;

  if (typeof profile.id !== 'string' || typeof profile.email !== 'string') return false;
  if (!Array.isArray(workspace.conversations)) return false;
  if (!Array.isArray(workspace.customLegislation)) return false;
  if (!Array.isArray(workspace.disabledLegislationIds)) return false;
  if (!workspace.preferences || typeof workspace.preferences !== 'object') return false;

  return true;
}

export function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('es-VE', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
