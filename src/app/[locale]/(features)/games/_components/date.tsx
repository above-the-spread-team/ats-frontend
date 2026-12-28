"use client";

import { useTranslations } from "next-intl";

interface DateCardProps {
  date: Date;
  day: string;
  isToday: boolean;
  isSelected: boolean;
}

export default function DateCard({
  date,
  day,
  isToday,
  isSelected,
}: DateCardProps) {
  const tc = useTranslations("common");
  const dayNumber = date.getDate();

  return (
    <span
      className={`${
        isSelected
          ? "bg-primary-solid text-white hover:bg-primary-solid"
          : "hover:bg-icon-hover"
      } mx-1 flex min-h-11 w-12 flex-col items-center justify-center rounded-xl py-1 transition-colors duration-150`}
    >
      <span className="text-xs font-medium">{isToday ? tc("today") : day}</span>
      <span className="text-sm font-semibold">{dayNumber}</span>
    </span>
  );
}
