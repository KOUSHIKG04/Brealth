import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchPublicPractices } from "@startup/data-access";
import { supabase } from "../../../services/supabase";
import {
  getDoctorSuggestions,
  getSymptomCareNotice,
  resolveDoctorSearch,
} from "../utils/doctorSearch";

export function useDoctorSearchSuggestions(
  searchQuery: string,
  active: boolean,
  serviceMode: "clinic" | "home" | "online"
) {
  const term = searchQuery.trim();
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(term), 250);
    return () => clearTimeout(timer);
  }, [term]);

  const enabled =
    active &&
    Boolean(supabase) &&
    term.length >= 2 &&
    term === debouncedQuery &&
    !getSymptomCareNotice(term);
  const query = useQuery({
    queryKey: ["find-doctor-suggestions", debouncedQuery, serviceMode],
    queryFn: () =>
      searchPublicPractices(supabase!, {
        ...resolveDoctorSearch(debouncedQuery),
        serviceMode,
        limit: 20,
      }),
    enabled,
  });

  return {
    doctorMatches: enabled ? getDoctorSuggestions(query.data ?? [], term) : [],
    refresh: enabled ? () => query.refetch({ throwOnError: true }) : undefined,
  };
}
