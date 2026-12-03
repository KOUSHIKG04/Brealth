import type { ReactNode, Ref } from "react";

export type ScheduleEditorHandle = {
  hasUnpublishedChanges: () => boolean;
};

export type ScheduleScreenProps = {
  mode: "clinic" | "online" | "home";
  /** Render as one section of the Manage Schedule page, with its own publish bar. */
  embedded?: boolean;
  /** Show the schedule tip (only the first section on the page does). */
  showHelp?: boolean;
  /** The parent reads unpublished edits when the user tries to close a service. */
  ref?: Ref<ScheduleEditorHandle>;
  /** Practice-wide sections shown below a standalone editor. */
  overview?: ReactNode;
};
