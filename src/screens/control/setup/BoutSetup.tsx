import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Bout } from "../../../business/bout.ts";
import type { SideName } from "../../../business/game.ts";
import type { Person } from "../../../business/person.ts";
import type { ListingStore } from "../../../data/listingStore.ts";
import { formatDuration } from "../../shared/digits.ts";
import { BoutList } from "../BoutList.tsx";
import { Button } from "../Button.tsx";
import { Listed } from "../Listed.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { BoutForm, type EditedBout } from "./BoutForm.tsx";
import columns from "./columns.module.css";
import type { BoutsSetup } from "./ports.ts";

type BoutSetupProps = {
  readonly bouts: BoutsSetup;
  readonly athletes: ListingStore<Person>;
  readonly referees: ListingStore<Person>;
  readonly leftSide: SideName;
  readonly onScore: (boutId: string) => void;
};

type Done = {
  readonly text: "added" | "saved";
  readonly names: string;
  readonly boutId: string;
};

type Unset = {
  readonly boutId: string;
  readonly names: string;
  readonly durationMs: number;
  readonly isStarted: boolean;
  readonly hasRetryFailed: boolean;
};

/** The bouts: add one with its athletes and panel, and change one that has not started. */
export function BoutSetup({
  bouts,
  athletes,
  referees,
  leftSide,
  onScore,
}: BoutSetupProps) {
  const { t } = useTranslation();
  const listing = useSyncExternalStore(
    bouts.list.subscribe,
    bouts.list.getSnapshot,
  );
  const athleteListing = useSyncExternalStore(
    athletes.subscribe,
    athletes.getSnapshot,
  );
  const refereeListing = useSyncExternalStore(
    referees.subscribe,
    referees.getSnapshot,
  );
  const [edited, setEdited] = useState<EditedBout>();
  const [done, setDone] = useState<Done>();
  const [notOpened, setNotOpened] = useState<"started" | "notOpened">();
  const [isSaving, setIsSaving] = useState(false);
  const [offeredMs, setOfferedMs] = useState<readonly number[]>([]);
  const [isUnread, setIsUnread] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  // Bouts added without the length chosen for them, each until the admin settles it.
  const [unset, setUnset] = useState<readonly Unset[]>([]);
  const [retrying, setRetrying] = useState<string>();
  // The backend offers its lengths only as part of a bout: the newest one's are read.
  const newestId = listing.kind === "loaded" ? listing.items[0]?.id : undefined;
  const readOffered = bouts.offeredDurations;
  useEffect(() => {
    let isLatest = true;
    if (newestId !== undefined) {
      void readOffered(newestId).then((offered) => {
        if (!isLatest) {
          return;
        }
        // A bout offers one length at least, so none is a read that failed.
        setIsUnread(offered.length === 0);
        if (offered.length > 0) {
          setOfferedMs(offered);
        }
      });
    }
    return () => {
      isLatest = false;
    };
  }, [readOffered, newestId, readAttempt]);
  const lengths =
    offeredMs.length > 0
      ? "offered"
      : listing.kind === "loaded" && listing.items.length === 0
        ? "noBout"
        : isUnread
          ? "unread"
          : "reading";
  const latestOpening = useRef(0);
  const reloadAthletes = athletes.reload;
  const reloadReferees = referees.reload;
  useEffect(() => {
    void reloadAthletes();
    void reloadReferees();
  }, [reloadAthletes, reloadReferees]);

  async function openForEdit({ id }: Bout) {
    latestOpening.current += 1;
    const opening = latestOpening.current;
    setNotOpened(undefined);
    const lookup = await bouts.read(id);
    // Another was asked for since.
    if (opening !== latestOpening.current) {
      return;
    }
    if (lookup.kind === "found") {
      setEdited({ id, ...lookup });
    } else {
      setNotOpened(lookup.kind === "started" ? "started" : "notOpened");
      // Started since: the lock follows from the list.
      void bouts.list.reload();
    }
  }

  function settle(boutId: string) {
    setUnset((current) => current.filter((bout) => bout.boutId !== boutId));
  }

  function change(boutId: string, changes: Partial<Unset>) {
    setUnset((current) =>
      current.map((bout) =>
        bout.boutId === boutId ? { ...bout, ...changes } : bout,
      ),
    );
  }

  async function retry({ boutId, names, durationMs }: Unset) {
    setIsSaving(true);
    setRetrying(boutId);
    // Cleared first, so that failing again is read out again.
    change(boutId, { hasRetryFailed: false });
    const outcome = await bouts.setDuration(boutId, durationMs);
    setRetrying(undefined);
    setIsSaving(false);
    if (outcome === "saved") {
      settle(boutId);
      setDone({ text: "saved", boutId, names });
    } else if (outcome === "started") {
      change(boutId, { isStarted: true });
    } else {
      change(boutId, { hasRetryFailed: true });
    }
  }

  const unsetNotices = unset.map((bout) => (
    <div key={bout.boutId} className={columns.actions}>
      {/* A new alert after each retry, or a repeat of the same words stays silent. */}
      <ProblemNotice key={String(retrying === bout.boutId)}>
        {t(
          bout.isStarted
            ? "setup.bouts.lengthTooLate"
            : bout.hasRetryFailed
              ? "setup.bouts.lengthStillNotSet"
              : "setup.bouts.lengthNotSet",
          { names: bout.names, duration: formatDuration(bout.durationMs) },
        )}
      </ProblemNotice>
      {!bout.isStarted && (
        <Button
          aria-label={t("setup.bouts.retryLength", { names: bout.names })}
          aria-disabled={isSaving}
          onClick={() => {
            if (!isSaving) {
              void retry(bout);
            }
          }}
        >
          {t(retrying === bout.boutId ? "setup.saving" : "setup.retry")}
        </Button>
      )}
      <Button
        aria-label={t("setup.bouts.discardLength", { names: bout.names })}
        aria-disabled={isSaving}
        onClick={() => {
          if (!isSaving) {
            settle(bout.boutId);
          }
        }}
      >
        {t("setup.discard")}
      </Button>
    </div>
  ));
  const status = (
    <div role="status" className={columns.status}>
      {done !== undefined && (
        <>
          <p>{t(`setup.bouts.${done.text}`, { names: done.names })}</p>
          <Button
            onClick={() => {
              onScore(done.boutId);
            }}
          >
            {t("setup.bouts.scoreNow")}
          </Button>
        </>
      )}
    </div>
  );
  return (
    <div className={columns.columns}>
      <div className={columns.side}>
        <Listed
          listing={athleteListing}
          empty={t("setup.athletes.empty")}
          onRetry={() => void reloadAthletes()}
        >
          {(people) => (
            <>
              {/* Hidden while one is edited, so its panel is there for the next bout. */}
              <div hidden={edited !== undefined}>
                <BoutForm
                  bouts={bouts}
                  isSaving={isSaving}
                  onSavingChange={setIsSaving}
                  athletes={people}
                  referees={refereeListing}
                  onRetryReferees={() => void reloadReferees()}
                  offeredMs={offeredMs}
                  lengths={lengths}
                  onRetryLengths={() => {
                    setIsUnread(false);
                    setReadAttempt((attempt) => attempt + 1);
                  }}
                  onSaved={(boutId, names, { unsetMs }) => {
                    if (unsetMs === undefined) {
                      setDone({ text: "added", boutId, names });
                      return;
                    }
                    setDone(undefined);
                    setUnset((current) => [
                      ...current,
                      {
                        boutId,
                        names,
                        durationMs: unsetMs,
                        isStarted: false,
                        hasRetryFailed: false,
                      },
                    ]);
                  }}
                >
                  {edited === undefined && (
                    <>
                      {unsetNotices}
                      {status}
                    </>
                  )}
                </BoutForm>
              </div>
              {edited !== undefined && (
                <BoutForm
                  key={edited.id}
                  bouts={bouts}
                  isSaving={isSaving}
                  onSavingChange={setIsSaving}
                  athletes={people}
                  referees={refereeListing}
                  onRetryReferees={() => void reloadReferees()}
                  edited={edited}
                  onLengthAttempt={(durationMs) => {
                    change(edited.id, { durationMs });
                  }}
                  onSaved={(boutId, names, { isLengthChosen }) => {
                    setEdited(undefined);
                    // Saving only the athletes or the panel leaves the notice standing.
                    if (isLengthChosen) {
                      settle(boutId);
                    }
                    setDone({ text: "saved", boutId, names });
                  }}
                  onCancel={() => {
                    setEdited(undefined);
                  }}
                />
              )}
            </>
          )}
        </Listed>
        {notOpened !== undefined && (
          <ProblemNotice>{t(`setup.bouts.${notOpened}`)}</ProblemNotice>
        )}
      </div>
      <BoutList
        listing={listing}
        empty={t("setup.bouts.empty")}
        leftSide={leftSide}
        onRetry={() => void bouts.list.reload()}
        action={(bout) =>
          bout.status === "NOT_STARTED" && (
            <Button
              aria-label={t("setup.editNamed", {
                name: t("setup.bouts.versus", {
                  aka: bout.aka?.name ?? t("bouts.unknownName"),
                  ao: bout.ao?.name ?? t("bouts.unknownName"),
                }),
              })}
              aria-disabled={isSaving}
              onClick={() => {
                if (!isSaving) {
                  void openForEdit(bout);
                }
              }}
            >
              {t("setup.edit")}
            </Button>
          )
        }
      />
    </div>
  );
}
