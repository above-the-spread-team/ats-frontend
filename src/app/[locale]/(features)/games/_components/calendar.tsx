"use client";

import * as React from "react";
import { ChevronRight, ChevronLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toIntlLocale } from "@/lib/intl-locale";
import { cn } from "@/lib/utils";

interface CalendarProps {
  selectedDate: Date;
  onDateSelect: (date: Date) => void;
  onClose: () => void;
}

export default function Calendar({
  selectedDate,
  onDateSelect,
  onClose,
}: CalendarProps) {
  const locale = useLocale();
  const t = useTranslations("common");
  const dateLocale = toIntlLocale(locale);
  const [currentMonth, setCurrentMonth] = React.useState(
    selectedDate.getMonth(),
  );
  const [currentYear, setCurrentYear] = React.useState(
    selectedDate.getFullYear(),
  );

  // Localized short weekday names, Sunday first (2023-01-01 was a Sunday)
  const daysOfWeek = Array.from({ length: 7 }, (_, i) =>
    new Date(2023, 0, 1 + i).toLocaleDateString(dateLocale, {
      weekday: "short",
    }),
  );

  // Get the first day of the month and number of days
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
  const daysInMonth = lastDayOfMonth.getDate();
  const startingDayOfWeek = firstDayOfMonth.getDay();

  // Generate calendar days
  const calendarDays = [];

  // Add empty cells for days before the first day of the month
  for (let i = 0; i < startingDayOfWeek; i++) {
    calendarDays.push(null);
  }

  // Add days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  const handleDateClick = (day: number) => {
    const newDate = new Date(currentYear, currentMonth, day);
    onDateSelect(newDate);
    onClose();
  };

  const navigateMonth = (direction: "prev" | "next") => {
    if (direction === "prev") {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(currentYear - 1);
      } else {
        setCurrentMonth(currentMonth - 1);
      }
    } else {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(currentYear + 1);
      } else {
        setCurrentMonth(currentMonth + 1);
      }
    }
  };

  const isToday = (day: number) => {
    const today = new Date();
    return (
      day === today.getDate() &&
      currentMonth === today.getMonth() &&
      currentYear === today.getFullYear()
    );
  };

  const isSelected = (day: number) => {
    return (
      day === selectedDate.getDate() &&
      currentMonth === selectedDate.getMonth() &&
      currentYear === selectedDate.getFullYear()
    );
  };

  const monthButton = (direction: "prev" | "next") => {
    const Icon = direction === "prev" ? ChevronLeft : ChevronRight;
    return (
      <button
        type="button"
        onClick={() => navigateMonth(direction)}
        aria-label={t(direction === "prev" ? "previousMonth" : "nextMonth")}
        className="rounded-full p-2 transition-colors hover:bg-icon-hover"
      >
        <Icon className="h-5 w-5 text-primary-font" aria-hidden />
      </button>
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="w-[360px] max-w-[calc(100vw-1.5rem)] gap-0 rounded-2xl p-3 pb-4"
      >
        <div className="mb-2 flex items-center justify-center gap-2">
          {monthButton("prev")}
          <DialogTitle
            aria-live="polite"
            className="w-36 text-center text-base font-bold text-primary-font"
          >
            {new Date(currentYear, currentMonth, 1).toLocaleDateString(
              dateLocale,
              { month: "long", year: "numeric" },
            )}
          </DialogTitle>
          {monthButton("next")}
        </div>

        <div className="mb-1 grid grid-cols-7 gap-1">
          {daysOfWeek.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-medium text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Always six rows, so the dialog keeps its height from month to month */}
        <div className="grid grid-cols-7 grid-rows-6 gap-1">
          {calendarDays.map((day, index) =>
            day === null ? (
              <span key={index} />
            ) : (
              <button
                key={index}
                type="button"
                onClick={() => handleDateClick(day)}
                aria-pressed={isSelected(day)}
                aria-current={isToday(day) ? "date" : undefined}
                className={cn(
                  "flex h-10 items-center justify-center rounded-xl text-sm tabular-nums transition-colors",
                  isSelected(day)
                    ? "bg-primary-solid font-semibold text-white"
                    : isToday(day)
                      ? "border-2 border-primary-font font-semibold text-foreground hover:bg-icon-hover"
                      : "text-foreground hover:bg-icon-hover",
                )}
              >
                {day}
              </button>
            ),
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
