import { workingDayLabels } from "../utils/workingDaysPanelConstants";
import { ScheduleSection } from "./ScheduleSection";

import type { WorkingDaysPanelProps } from "../types/working-days-panel";
import { Pressable } from "react-native";
import { FadedScrollView } from "@startup/mobile-ui";
import { Label } from "../../../components/DoctorScreen";
import { palette } from "../../../components/theme";

export function WorkingDaysPanel({
  selectedDays,
  onToggleDay,
}: WorkingDaysPanelProps) {
  const selectedDaySet = new Set(selectedDays);
  return (
    <ScheduleSection title="Working days">
      <FadedScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
      >
        {workingDayLabels.map((day, index) => (
          <Pressable
            key={day}
            accessibilityRole="checkbox"
            accessibilityLabel={day}
            accessibilityState={{ checked: selectedDaySet.has(index) }}
            onPress={() => onToggleDay(index)}
            style={{
              width: 54,
              height: 64,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: selectedDaySet.has(index)
                ? palette.dark
                : palette.border,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selectedDaySet.has(index)
                ? palette.dark
                : palette.white,
            }}
          >
            <Label
              variant="label"
              style={{
                color: selectedDaySet.has(index) ? palette.white : palette.text,
              }}
            >
              {day.slice(0, 3)}
            </Label>
          </Pressable>
        ))}
      </FadedScrollView>
    </ScheduleSection>
  );
}
