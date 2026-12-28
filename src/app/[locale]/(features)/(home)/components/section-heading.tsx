import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Title of a home section, with the way to the full page spelled out. The titles used to be
 * links that looked like plain headings, in three different sizes.
 */
export default function SectionHeading({
  title,
  href,
  description,
}: {
  title: string;
  /** Omit when the section has no page of its own */
  href?: string;
  description?: string;
}) {
  const t = useTranslations("home");

  return (
    <div className="mb-2 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold leading-tight tracking-tight text-foreground md:text-xl">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">
            {description}
          </p>
        )}
      </div>
      {href && (
        <Link
          href={href}
          aria-label={`${title}: ${t("seeAll")}`}
          className="-my-2 inline-flex flex-shrink-0 items-center gap-0.5 rounded-md py-2 text-sm font-semibold text-primary-font hover:underline"
        >
          {t("seeAll")}
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
