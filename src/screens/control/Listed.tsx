import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Listing } from "../../data/listingStore.ts";
import { Button } from "./Button.tsx";
import classes from "./Listed.module.css";
import { ProblemNotice } from "./ProblemNotice.tsx";

type ListedProps<T> = {
  readonly listing: Listing<T>;
  /** Shown in place of a list that holds nothing. */
  readonly empty: string;
  readonly onRetry: () => void;
  readonly children: (items: readonly T[]) => ReactNode;
};

/** A list the backend owns, or why it is not there: loading, failed or empty. */
export function Listed<T>({
  listing,
  empty,
  onRetry,
  children,
}: ListedProps<T>) {
  const { t } = useTranslation();
  if (listing.kind === "loading") {
    return (
      <p role="status" className={classes.quiet}>
        {t("listing.loading")}
      </p>
    );
  }
  const hasFailed = listing.kind === "failed";
  return (
    <>
      {(hasFailed || listing.isStale) && (
        <div className={classes.problem}>
          <ProblemNotice>
            {t(hasFailed ? "listing.failed" : "listing.stale")}
          </ProblemNotice>
          <Button onClick={onRetry}>{t("listing.retry")}</Button>
        </div>
      )}
      {!hasFailed &&
        (listing.items.length === 0 ? (
          <p className={classes.quiet}>{empty}</p>
        ) : (
          children(listing.items)
        ))}
    </>
  );
}
