import type { Participant } from "./types";

function stripAccents(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * The key that decides whether two names are "the same name". Only letters and digits count, so capital letters,
 * accents, spaces, commas, dots, hyphens and the ORDER of the words are all ignored:
 *   "Mag-Atas, Jan Enmill", "MAG ATAS JAN ENMILL" and "Jan Enmill Mag-Atas" give the same key.
 */
export function normalizeParticipantName(name: string) {
  const letters = [...stripAccents(name).toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "")].sort().join("");
  return letters || name.trim().toLocaleLowerCase();
}

/** The words of a name, without punctuation (hyphens split a word): "Mag-Atas, Jan." -> ["mag", "atas", "jan"]. */
export function nameTokens(name: string): string[] {
  return stripAccents(name).toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

export type NameMatchKind = "same" | "similar";

function significantCount(tokens: Set<string>) {
  let count = 0;
  for (const token of tokens) if (token.length >= 2) count += 1;
  return count;
}

function isSubset(small: Set<string>, large: Set<string>) {
  for (const token of small) if (!large.has(token)) return false;
  return true;
}

/**
 * "same": identical apart from formatting. "similar": every word of the shorter name (at least two real words,
 * not just initials) also appears in the longer one, for example "Jan Enmill Mag-Atas" and "MAG-ATAS JAN ENMILL, .- MIS".
 */
export function compareNames(a: string, b: string): NameMatchKind | null {
  if (normalizeParticipantName(a) === normalizeParticipantName(b)) return "same";
  const ta = new Set(nameTokens(a));
  const tb = new Set(nameTokens(b));
  const [small, large] = ta.size <= tb.size ? [ta, tb] : [tb, ta];
  return significantCount(small) >= 2 && isSubset(small, large) ? "similar" : null;
}

export interface NameMatch {
  participant: Participant;
  kind: NameMatchKind;
}

/** Existing participants that are the same as, or look like, the given name ("same" first). */
export function findSimilarParticipants(name: string, participants: readonly Participant[], max = 5): NameMatch[] {
  const matches: NameMatch[] = [];
  for (const participant of participants) {
    const kind = compareNames(name, participant.name);
    if (kind) matches.push({ participant, kind });
  }
  matches.sort((x, y) => (x.kind === y.kind ? 0 : x.kind === "same" ? -1 : 1));
  return matches.slice(0, max);
}

export interface SimilarPair {
  a: Participant;
  b: Participant;
}

/**
 * Pairs of participants whose names look alike but are not identical (the "possibly the same person" list).
 * For very large lists (more than `limit` names) the comparison is skipped to keep the page fast.
 */
export function findSimilarPairs(participants: readonly Participant[], limit = 3000): { pairs: SimilarPair[]; skipped: boolean } {
  if (participants.length > limit) return { pairs: [], skipped: true };
  const info = participants.map((participant) => {
    const tokens = new Set(nameTokens(participant.name));
    return { participant, key: normalizeParticipantName(participant.name), tokens, significant: significantCount(tokens) };
  });
  const pairs: SimilarPair[] = [];
  for (let i = 0; i < info.length; i += 1) {
    for (let j = i + 1; j < info.length; j += 1) {
      const x = info[i];
      const y = info[j];
      if (x.key === y.key) continue;
      const [small, large] = x.tokens.size <= y.tokens.size ? [x, y] : [y, x];
      if (small.significant >= 2 && isSubset(small.tokens, large.tokens)) pairs.push({ a: x.participant, b: y.participant });
    }
  }
  return { pairs, skipped: false };
}

export function findDuplicateParticipantIds(participants: Participant[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const participant of participants) {
    const name = normalizeParticipantName(participant.name);
    if (seen.has(name)) duplicates.add(participant.id);
    else seen.add(name);
  }
  return duplicates;
}

export function removeDuplicateParticipants(participants: Participant[]) {
  const seen = new Set<string>();
  return participants.filter((participant) => {
    const name = normalizeParticipantName(participant.name);
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}
