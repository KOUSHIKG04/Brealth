import type { PublicPractice } from "@startup/contracts";
import {
  chestOrBreathingSearchPhrases,
  crisisSearchPhrases,
  directorySpecialtyAliases,
  directorySymptomAliases,
  emergencySearchPhrases,
  lowMoodSearchPhrases,
  urgentSearchPhrases,
} from "./doctorSearchConstants";

/** One doctor card per mode; keep all details from the same preferred practice. */
export function uniqueDoctorPractices(
  practices: PublicPractice[],
  mode: "clinic" | "online" | "home"
): PublicPractice[] {
  const byPractice = new Map<string, PublicPractice>();
  for (const practice of practices) {
    if (!practice.service_code.startsWith(`${mode}-`)) continue;
    const previous = byPractice.get(practice.doctor_id);
    const nextTime = (item: PublicPractice) =>
      item.next_available_at
        ? Date.parse(item.next_available_at)
        : Number.MAX_SAFE_INTEGER;
    const priority = previous
      ? Number(previous.has_available_slots) -
          Number(practice.has_available_slots) ||
        nextTime(practice) - nextTime(previous) ||
        (!practice.has_available_slots
          ? Number(previous.fee_minor !== null) -
            Number(practice.fee_minor !== null)
          : 0) ||
        (practice.distance_meters ?? Number.MAX_SAFE_INTEGER) -
          (previous.distance_meters ?? Number.MAX_SAFE_INTEGER) ||
        practice.practice_id.localeCompare(previous.practice_id)
      : -1;
    if (!previous || priority < 0) byPractice.set(practice.doctor_id, practice);
  }
  return [...byPractice.values()];
}

function normalizeSearchTerm(term: string) {
  return term
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function getSymptomCareNotice(term: string) {
  const search = ` ${normalizeSearchTerm(term)} `;
  const includesPhrase = (phrase: string) => search.includes(` ${phrase} `);
  if (crisisSearchPhrases.some(includesPhrase)) return "crisis";
  if (emergencySearchPhrases.some(includesPhrase)) return "emergency";
  if (chestOrBreathingSearchPhrases.some(includesPhrase))
    return "chestOrBreathing";
  if (urgentSearchPhrases.some(includesPhrase)) return "urgent";
  if (lowMoodSearchPhrases.some(includesPhrase)) return "lowMood";
  return undefined;
}

/** These notices stay above the doctor list; every other notice replaces it. */
export function careNoticeAllowsDoctors(
  notice: ReturnType<typeof getSymptomCareNotice>
) {
  return notice === "chestOrBreathing" || notice === "lowMood";
}

function findDirectorySearch(term: string) {
  const normalized = normalizeSearchTerm(term);
  if (Object.hasOwn(directorySymptomAliases, normalized)) {
    return { query: directorySymptomAliases[normalized] };
  }
  if (Object.hasOwn(directorySpecialtyAliases, normalized)) {
    return { specialtyCode: directorySpecialtyAliases[normalized] };
  }
}

/** Preserve category labels while sending the correct query or specialty code to discovery. */
export function resolveDoctorSearch(term: string): {
  query?: string;
  specialtyCode?: string;
} {
  const normalized = normalizeSearchTerm(term);
  if (normalized === "your symptoms") return {};
  const directorySearch = findDirectorySearch(term);
  if (directorySearch) return directorySearch;
  const careNotice = getSymptomCareNotice(term);
  if (careNotice === "chestOrBreathing") {
    return {
      query: normalized.split(" ").includes("chest")
        ? "Chest Pain"
        : "Breathing issue",
    };
  }
  if (careNotice === "lowMood") return { specialtyCode: "general_physician" };
  return { query: term };
}

export function getDoctorSuggestions(
  practices: PublicPractice[],
  term: string
) {
  const nameQuery = term.trim().toLowerCase();
  const directorySearch = findDirectorySearch(term);
  const doctors = new Map<string, { id: string; name: string }>();
  for (const practice of practices) {
    if (
      directorySearch ||
      practice.doctor_name.toLowerCase().includes(nameQuery)
    ) {
      doctors.set(practice.doctor_id, {
        id: practice.doctor_id,
        name: practice.doctor_name,
      });
    }
  }
  return [...doctors.values()];
}
