import { describe, expect, it } from "vitest";
import {
  compareNames, findDuplicateParticipantIds, findSimilarPairs, findSimilarParticipants, nameTokens, normalizeParticipantName,
  removeDuplicateParticipants,
} from "./participants";
import type { Participant } from "./types";

const person = (id: string, name: string, number = 1): Participant => ({ id, name, weight: 1, number });

const participants: Participant[] = [
  person("first", "  Alex Kim "),
  person("second", "alex kim"),
  person("third", "Taylor"),
];

describe("participant duplicate handling", () => {
  it("identifies each repeated entry after the first", () => {
    expect(findDuplicateParticipantIds(participants)).toEqual(new Set(["second"]));
  });

  it("keeps the first participant and preserves the order of unique names", () => {
    expect(removeDuplicateParticipants(participants)).toEqual([participants[0], participants[2]]);
  });
});

describe("the same name written in a different format", () => {
  it("ignores capitals, commas, dots, hyphens, spaces and word order", () => {
    const key = normalizeParticipantName("Mag-Atas, Jan Enmill");
    expect(normalizeParticipantName("MAG-ATAS JAN ENMILL")).toBe(key);
    expect(normalizeParticipantName("Mag Atas  Jan   Enmill.")).toBe(key);
    expect(normalizeParticipantName("Jan Enmill Mag-Atas")).toBe(key);
    expect(normalizeParticipantName("  Alex Kim ")).toBe(normalizeParticipantName("Kim, Alex"));
  });

  it("ignores accents but still tells different names apart", () => {
    expect(normalizeParticipantName("José Núñez")).toBe(normalizeParticipantName("jose nunez"));
    expect(normalizeParticipantName("Alex Kim")).not.toBe(normalizeParticipantName("Alex Kimm"));
    expect(normalizeParticipantName("Person 2")).not.toBe(normalizeParticipantName("Person 3"));
  });

  it("removes format-variant duplicates from a list, keeping the first", () => {
    const list = [person("a", "Ampatin, Jimmy, A."), person("b", "AMPATIN JIMMY A"), person("c", "jimmy a. ampatin"), person("d", "Aquino, Angelica")];
    expect(findDuplicateParticipantIds(list)).toEqual(new Set(["b", "c"]));
    expect(removeDuplicateParticipants(list).map((p) => p.id)).toEqual(["a", "d"]);
  });

  it("splits names into words without punctuation", () => {
    expect(nameTokens("Mag-Atas, Jan Enmill, .- MIS")).toEqual(["mag", "atas", "jan", "enmill", "mis"]);
  });
});

describe("names that look alike", () => {
  it("flags the example from the participant list as similar, not identical", () => {
    expect(compareNames("Mag-Atas, Jan Enmill", "MAG-ATAS JAN ENMILL, .- MIS")).toBe("similar");
    expect(compareNames("Mag-Atas, Jan Enmill", "MAG-ATAS JAN ENMILL")).toBe("same");
  });

  it("does not flag different people, one-word names or initials-only overlaps", () => {
    expect(compareNames("Maria Santos", "Maria Reyes")).toBeNull();
    expect(compareNames("Taylor", "Taylor Swift")).toBeNull();
    expect(compareNames("Ana B", "Ana B Cruz")).toBeNull();
  });

  it("finds existing participants that match a new name, 'same' first", () => {
    const list = [person("a", "MAG-ATAS JAN ENMILL, .- MIS", 662), person("b", "Mag-Atas Jan Enmill", 700), person("c", "Aquino, Angelica", 3)];
    const matches = findSimilarParticipants("Mag-Atas, Jan Enmill", list);
    expect(matches.map((m) => [m.participant.id, m.kind])).toEqual([["b", "same"], ["a", "similar"]]);
    expect(findSimilarParticipants("Someone Else", list)).toEqual([]);
  });

  it("lists pairs of similar names, and skips very large lists", () => {
    const list = [person("a", "MAG-ATAS JAN ENMILL, .- MIS", 662), person("b", "Mag-Atas, Jan Enmill", 775), person("c", "Aquino, Angelica Rose")];
    const { pairs, skipped } = findSimilarPairs(list);
    expect(skipped).toBe(false);
    expect(pairs.map((p) => [p.a.id, p.b.id])).toEqual([["a", "b"]]);
    expect(findSimilarPairs(list, 2).skipped).toBe(true);
  });
});
