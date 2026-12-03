"use client";

import { useFacilityUnavailableTime } from "../hooks/useFacilityUnavailableTime";

import type { FacilityUnavailableTimeProps } from "../types/facilityUnavailableTime";

import { Button } from "@startup/web-ui/components/ui/button";
import { Input } from "@startup/web-ui/components/ui/input";
import { Label } from "@startup/web-ui/components/ui/label";

import { formatDisplayDateTime } from "@startup/contracts";

import { UnavailableDatePicker } from "./UnavailableDatePicker";
import { ClockTimePicker } from "./ClockTimePicker";

import {
  card,
  unavailableServiceOptions as scopes,
} from "../utils/facilityScheduleEditorConstants";

export function FacilityUnavailableTime({
  practiceId,
  transition,
}: FacilityUnavailableTimeProps) {
  const {
    addUnavailableTime,
    removeUnavailableTime,
    schedule,
    selectedScopes,
    toggleScope,
    scopeLabel,
    date,
    setDate,
    start,
    setStart,
    end,
    setEnd,
    reason,
    setReason,
    pending,
    result,
    zone,
  } = useFacilityUnavailableTime({ practiceId, transition });
  const selectedScopeSet = new Set(selectedScopes);
  return (
    <section className={`${card} max-w-full min-w-0`}>
      <h2 className="text-base leading-6 font-semibold">
        Unavailable time / Leave
      </h2>
      <div
        role="group"
        aria-label="Unavailable time service"
        className="flex w-full max-w-full min-w-0 flex-wrap gap-2"
      >
        {scopes.map(([value, label]) => (
          <label
            key={value}
            className={`flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg border px-3 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#008577] ${selectedScopeSet.has(value) ? "border-[#008577] bg-[#008577] text-white" : "border-[#e2e8f0] bg-white text-[#0f172a]"}`}
          >
            <input
              type="checkbox"
              name={`unavailable-service-${practiceId}`}
              value={value}
              checked={selectedScopeSet.has(value)}
              disabled={pending}
              onChange={() => toggleScope(value)}
              className="mr-2 h-4 w-4 shrink-0 appearance-none rounded-full border border-current checked:border-4 disabled:cursor-not-allowed"
            />
            {label}
          </label>
        ))}
      </div>
      <p className="text-sm text-[#475569]">
        This block applies to {scopeLabel.toLowerCase()}.
      </p>
      <form className="min-w-0 space-y-4" onSubmit={addUnavailableTime}>
        <UnavailableDatePicker
          value={date}
          onChange={setDate}
          timeZone={zone ?? undefined}
          disabled={pending}
        />
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <ClockTimePicker
            label="Start time"
            value={start}
            onChange={setStart}
            disabled={pending}
          />
          <ClockTimePicker
            label="End time"
            value={end}
            onChange={setEnd}
            disabled={pending}
            endOfDay
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="leave-reason">Reason</Label>
          <Input
            id="leave-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={pending}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          disabled={
            pending || !zone || schedule.isFetching || reason.trim().length < 2
          }
        >
          Add unavailable time
        </Button>
      </form>
      {result?.ok
        ? result.unavailable
            .filter(
              (item) =>
                item.state === "active" &&
                (selectedScopeSet.has("all") ||
                  item.service_mode === "all" ||
                  selectedScopeSet.has(item.service_mode))
            )
            .map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e8f0] pt-4"
              >
                <div className="min-w-0 break-words">
                  <p className="text-sm">
                    {formatDisplayDateTime(item.starts_at, zone ?? undefined)} –{" "}
                    {formatDisplayDateTime(item.ends_at, zone ?? undefined)}
                  </p>
                  <p className="mt-1 text-sm text-[#475569]">
                    {item.service_mode === "all"
                      ? "All services"
                      : item.service_mode}{" "}
                    · {item.reason}
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() => removeUnavailableTime(item)}
                >
                  Remove
                </Button>
              </div>
            ))
        : null}
      {schedule.isError || (result && !result.ok) ? (
        <p role="alert" className="text-sm text-red-700">
          Could not load unavailable time.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void schedule.refetch()}
          >
            Retry
          </button>
        </p>
      ) : null}
    </section>
  );
}
