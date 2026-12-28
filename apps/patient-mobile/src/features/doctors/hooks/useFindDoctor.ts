import { useCallback, useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useMobileSession } from "../../../services/supabase";
import {
  Animated,
  BackHandler,
  Keyboard,
  Platform,
  TextInput,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  COLLAPSE_DISTANCE,
  getHeaderAnimationStyles,
} from "../../../utils/headerConstants";
import {
  COLLAPSED_HEADER_H,
  EXPANDED_HEADER_HEIGHT,
  SEARCH_END_TOP_OFFSET,
  SEARCH_OVERLAP,
  categories,
} from "../utils/findDoctorConstants";
import { useDoctorSearchSuggestions } from "./useDoctorSearchSuggestions";
import { getSymptomCareNotice } from "../utils/doctorSearch";
import type { FindDoctorScreenProps } from "../types/find-doctor";

export function useFindDoctor({
  consultationType,
  onBackPress,
}: FindDoctorScreenProps) {
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchPlaceholder, setShowSearchPlaceholder] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const recentSearchesRef = useRef<string[]>([]);
  const recentSearchVersion = useRef(0);
  const searchInputRef = useRef<TextInput>(null);
  const { session } = useMobileSession();
  const storageKey = session?.user.id
    ? `doctor-searches-${session.user.id}`
    : undefined;

  useEffect(() => {
    const timer = setInterval(
      () => setShowSearchPlaceholder((current) => !current),
      3000
    );
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const version = ++recentSearchVersion.current;
    recentSearchesRef.current = [];
    setRecentSearches([]);
    if (!storageKey || Platform.OS === "web") return;
    let active = true;
    void SecureStore.getItemAsync(storageKey)
      .then((saved) => {
        if (!active || !saved || recentSearchVersion.current !== version)
          return;
        const values: unknown = JSON.parse(saved);
        if (Array.isArray(values)) {
          const recents = values
            .filter((value): value is string => typeof value === "string")
            .slice(0, 5);
          recentSearchesRef.current = recents;
          setRecentSearches(recents);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storageKey]);

  const rememberSearch = (term: string) => {
    const value = term.trim();
    // Keep crisis searches out of the visible history on a shared phone.
    if (!value || getSymptomCareNotice(value) === "crisis") return;
    recentSearchVersion.current += 1;
    const next = [
      value,
      ...recentSearchesRef.current.filter(
        (item) => item.toLowerCase() !== value.toLowerCase()
      ),
    ].slice(0, 5);
    recentSearchesRef.current = next;
    setRecentSearches(next);
    if (storageKey && Platform.OS !== "web") {
      void SecureStore.setItemAsync(storageKey, JSON.stringify(next)).catch(
        () => {}
      );
    }
  };

  const clearRecentSearches = () => {
    recentSearchVersion.current += 1;
    recentSearchesRef.current = [];
    setRecentSearches([]);
    if (storageKey && Platform.OS !== "web") {
      void SecureStore.deleteItemAsync(storageKey).catch(() => {});
    }
  };

  const { top: topInset } = useSafeAreaInsets();
  const scrollYRef = useRef<Animated.Value | null>(null);
  if (scrollYRef.current === null) {
    scrollYRef.current = new Animated.Value(0);
  }
  const scrollY = scrollYRef.current;
  const searchEndTop = topInset + SEARCH_END_TOP_OFFSET;
  const { collapsedHeight, expandedHeaderStyle, searchStyle } =
    getHeaderAnimationStyles(scrollY, topInset, {
      expandedHeight: EXPANDED_HEADER_HEIGHT,
      searchOverlap: SEARCH_OVERLAP,
      collapsedHeight: COLLAPSED_HEADER_H,
      searchEndTop,
    });

  const handleOpenSearch = () => {
    if (isSearchActive) return;
    setIsSearchActive(true);
    Animated.timing(scrollY, {
      toValue: COLLAPSE_DISTANCE,
      duration: 250,
      useNativeDriver: false,
    }).start();
  };

  const handleCloseSearch = useCallback(() => {
    Keyboard.dismiss();
    searchInputRef.current?.blur();
    setIsSearchActive(false);
    setSearchQuery("");
    if (scrollYRef.current) {
      Animated.timing(scrollYRef.current, {
        toValue: 0,
        duration: 250,
        useNativeDriver: false,
      }).start();
    }
  }, []);

  const handleBack = () => {
    if (isSearchActive) {
      handleCloseSearch();
      return;
    }
    if (onBackPress) {
      onBackPress();
      return;
    }
    router.back();
  };

  useEffect(() => {
    if (!isSearchActive) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      handleCloseSearch();
      return true;
    });
    return () => sub.remove();
  }, [isSearchActive, handleCloseSearch]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const serviceMode =
    consultationType === "Online"
      ? "online"
      : consultationType === "Home Visit"
        ? "home"
        : "clinic";
  const { doctorMatches, refresh } = useDoctorSearchSuggestions(
    searchQuery,
    isSearchActive,
    serviceMode
  );
  const filteredCategories = trimmedQuery
    ? categories.filter(
        (c) =>
          c.label.toLowerCase().includes(trimmedQuery) ||
          c.key.toLowerCase().includes(trimmedQuery)
      )
    : categories;

  const searchActivePaddingTop = collapsedHeight + 8;

  return {
    refresh,
    isSearchActive,
    searchQuery,
    setSearchQuery,
    searchPlaceholder: showSearchPlaceholder
      ? "Search by symptoms or speciality"
      : "Describe what you're feeling...",
    recentSearches,
    rememberSearch,
    clearRecentSearches,
    searchInputRef,
    scrollY,
    collapsedHeight,
    expandedHeaderStyle,
    searchStyle,
    handleOpenSearch,
    handleCloseSearch,
    handleBack,
    doctorMatches,
    filteredCategories,
    searchActivePaddingTop,
  };
}
