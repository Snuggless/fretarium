import type { ChordVoicing } from "@/lib/theory";

export type OpenStringFilter = "any" | "required" | "none";
export type BarreFilter = "any" | "required" | "none";
export type NeckRegion = "all" | "open" | "low" | "middle" | "high";
export type DifficultyFilter = "all" | "easy" | "medium" | "hard";

export interface VoicingFilters {
  readonly openStrings: OpenStringFilter;
  readonly barre: BarreFilter;
  readonly region: NeckRegion;
  readonly difficulty: DifficultyFilter;
}

export const DEFAULT_VOICING_FILTERS: VoicingFilters = Object.freeze({
  openStrings: "any",
  barre: "any",
  region: "all",
  difficulty: "all",
});

export const VOICING_PAGE_SIZE = 12;

export function neckRegionFor(voicing: ChordVoicing): Exclude<NeckRegion, "all"> {
  if (voicing.baseFret <= 4) {
    return "open";
  }
  if (voicing.baseFret <= 8) {
    return "low";
  }
  if (voicing.baseFret <= 12) {
    return "middle";
  }
  return "high";
}

export function filterVoicings(
  voicings: readonly ChordVoicing[],
  filters: VoicingFilters,
): readonly ChordVoicing[] {
  return voicings.filter((voicing) => {
    if (filters.openStrings === "required" && voicing.openStrings === 0) {
      return false;
    }
    if (filters.openStrings === "none" && voicing.openStrings > 0) {
      return false;
    }
    if (filters.barre === "required" && voicing.barre === undefined) {
      return false;
    }
    if (filters.barre === "none" && voicing.barre !== undefined) {
      return false;
    }
    if (filters.region !== "all" && neckRegionFor(voicing) !== filters.region) {
      return false;
    }
    return (
      filters.difficulty === "all" || voicing.difficulty.level === filters.difficulty
    );
  });
}

export function activeFilterCount(filters: VoicingFilters): number {
  return [
    filters.openStrings !== "any",
    filters.barre !== "any",
    filters.region !== "all",
    filters.difficulty !== "all",
  ].filter(Boolean).length;
}

export function paginateVoicings(
  voicings: readonly ChordVoicing[],
  page: number,
  pageSize = VOICING_PAGE_SIZE,
): {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly values: readonly ChordVoicing[];
} {
  const totalPages = Math.max(1, Math.ceil(voicings.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, voicings.length);
  return {
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    values: voicings.slice(startIndex, endIndex),
  };
}
