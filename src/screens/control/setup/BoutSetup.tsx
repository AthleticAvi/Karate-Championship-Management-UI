import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Bout } from "../../../business/bout.ts";
import type { SideName } from "../../../business/game.ts";
import type { Person } from "../../../business/person.ts";
import type { ListingStore } from "../../../data/listingStore.ts";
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
                  onSaved={(boutId, names) => {
                    setDone({ text: "added", boutId, names });
                  }}
                >
                  {edited === undefined && status}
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
                  onSaved={(boutId, names) => {
                    setEdited(undefined);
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
