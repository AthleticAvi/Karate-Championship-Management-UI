import { useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  isSideSwap,
  nextRole,
  type BoutAssignments,
  type BoutLookup,
  type NewBout,
} from "../../../business/bout.ts";
import type {
  Athlete,
  PanelMember,
  PanelRole,
  SideName,
} from "../../../business/game.ts";
import type { Person } from "../../../business/person.ts";
import type { Listing } from "../../../data/listingStore.ts";
import { SideMarker } from "../../shared/SideMarker.tsx";
import { Button } from "../Button.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { SelectField } from "../SelectField.tsx";
import classes from "./BoutForm.module.css";
import columns from "./columns.module.css";
import { PanelEditor } from "./PanelEditor.tsx";
import { PersonPicker } from "./PersonPicker.tsx";
import type { BoutsSetup } from "./ports.ts";

export type EditedBout = { readonly id: string } & Extract<
  BoutLookup,
  { readonly kind: "found" }
>;

type BoutFormProps = {
  readonly bouts: BoutsSetup;
  readonly athletes: readonly Person[];
  readonly referees: Listing<Person>;
  readonly onRetryReferees: () => void;
  /** Absent for a new bout. */
  readonly edited?: EditedBout;
  readonly isSaving: boolean;
  readonly onSavingChange: (isSaving: boolean) => void;
  readonly onSaved: (boutId: string, names: string) => void;
  readonly onCancel?: () => void;
  /** Shown under the buttons. */
  readonly children?: ReactNode;
};

const formats = ["ELIMINATION", "ROUND_ROBIN"] as const;

export function BoutForm({
  bouts,
  athletes,
  referees,
  onRetryReferees,
  edited,
  isSaving,
  onSavingChange,
  onSaved,
  onCancel,
  children,
}: BoutFormProps) {
  const { t, i18n } = useTranslation();
  const [aka, setAka] = useState<Athlete | undefined>(edited?.aka);
  const [ao, setAo] = useState<Athlete | undefined>(edited?.ao);
  const [panel, setPanel] = useState<readonly PanelMember[]>(
    edited?.panel ?? [],
  );
  const [format, setFormat] = useState<NewBout["format"]>("ELIMINATION");
  const [isMedalBout, setIsMedalBout] = useState(false);
  const [isExtraBout, setIsExtraBout] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [problem, setProblem] = useState<
    "bouts.swap" | "bouts.refused" | "bouts.started" | "unavailable"
  >();
  const akaRef = useRef<HTMLInputElement>(null);
  const aoRef = useRef<HTMLInputElement>(null);

  async function save(assignments: BoutAssignments) {
    if (edited === undefined) {
      const answer = await bouts.create({
        ...assignments,
        format,
        isMedalBout,
        isExtraBout,
      });
      return answer.kind === "created"
        ? { outcome: "saved" as const, boutId: answer.boutId }
        : { outcome: answer.kind, boutId: "" };
    }
    // Read again: a save that stopped half way has already changed some of it.
    const before = await bouts.read(edited.id);
    if (before.kind !== "found") {
      // Started since: the lock follows from the list.
      void bouts.list.reload();
      return { outcome: before.kind, boutId: "" };
    }
    return {
      outcome: await bouts.reassign(
        edited.id,
        {
          akaId: before.aka?.id ?? "",
          aoId: before.ao?.id ?? "",
          panel: toSeats(before.panel),
        },
        assignments,
      ),
      boutId: edited.id,
    };
  }

  async function submit() {
    if (aka === undefined || ao === undefined) {
      setIsChecked(true);
      (aka === undefined ? akaRef : aoRef).current?.focus();
      return;
    }
    const submittedFrom = document.activeElement;
    const assignments = { akaId: aka.id, aoId: ao.id, panel: toSeats(panel) };
    if (
      isSideSwap(
        { akaId: edited?.aka?.id ?? "", aoId: edited?.ao?.id ?? "" },
        assignments,
      )
    ) {
      setProblem("bouts.swap");
      return;
    }
    onSavingChange(true);
    setProblem(undefined);
    const { outcome, boutId } = await save(assignments);
    onSavingChange(false);
    if (outcome !== "saved") {
      setProblem(outcome === "unavailable" ? outcome : `bouts.${outcome}`);
      return;
    }
    onSaved(
      boutId,
      t("setup.bouts.versus", { aka: nameOf(aka), ao: nameOf(ao) }),
    );
    // The format and the panel stay: the next bout most likely has the same.
    setIsMedalBout(false);
    setIsExtraBout(false);
    // Whoever was picked for the next one meanwhile stays.
    setAka((current) => (current?.id === aka.id ? undefined : current));
    setAo((current) => (current?.id === ao.id ? undefined : current));
    setIsChecked(false);
    if (document.activeElement === submittedFrom) {
      akaRef.current?.focus();
    }
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!isSaving) {
      void submit();
    }
  }

  const nameOf = (athlete: Athlete) => athlete.name ?? t("bouts.unknownName");
  const sideField = (
    side: SideName,
    picked: Athlete | undefined,
    other: Athlete | undefined,
    pick: (athlete: Athlete | undefined) => void,
  ) => (
    <div className={side === "AKA" ? classes.aka : classes.ao} dir={i18n.dir()}>
      <span className={classes.marker}>
        <SideMarker side={side} />
      </span>
      <PersonPicker
        ref={side === "AKA" ? akaRef : aoRef}
        label={t(side === "AKA" ? "terms.japanese.aka" : "terms.japanese.ao")}
        people={athletes.filter(({ id }) => id !== other?.id)}
        pickedName={picked && nameOf(picked)}
        onPick={pick}
        problem={
          isChecked && picked === undefined
            ? t("setup.bouts.athleteMissing")
            : undefined
        }
      />
    </div>
  );

  return (
    <form className={columns.form} noValidate onSubmit={handleSubmit}>
      <h2 className={columns.title}>
        {t(
          edited === undefined
            ? "setup.bouts.addTitle"
            : "setup.bouts.editTitle",
        )}
      </h2>
      <div className={classes.sides}>
        {sideField("AKA", aka, ao, setAka)}
        {sideField("AO", ao, aka, setAo)}
      </div>
      {/* Before the rest, which is set once and stays: in sight below it on the laptop. */}
      <div className={columns.actions}>
        <Button look="primary" type="submit" aria-disabled={isSaving}>
          {t(
            isSaving
              ? "setup.saving"
              : edited === undefined
                ? "setup.bouts.add"
                : "setup.save",
          )}
        </Button>
        {onCancel !== undefined && (
          <Button
            aria-disabled={isSaving}
            onClick={() => {
              if (!isSaving) {
                onCancel();
              }
            }}
          >
            {t("setup.cancel")}
          </Button>
        )}
      </div>
      {problem !== undefined && (
        <ProblemNotice>{t(`setup.${problem}`)}</ProblemNotice>
      )}
      {children}
      {edited === undefined && (
        <>
          <SelectField
            label={t("setup.bouts.format")}
            options={formats.map((value) => ({
              value,
              label: t(
                value === "ELIMINATION"
                  ? "setup.bouts.elimination"
                  : "setup.bouts.roundRobin",
              ),
            }))}
            value={format}
            onChange={(chosen) => {
              setFormat(chosen);
              // The option the other format has no use for.
              setIsMedalBout(false);
              setIsExtraBout(false);
            }}
          />
          <label className={classes.option}>
            <input
              type="checkbox"
              className={classes.box}
              checked={format === "ELIMINATION" ? isMedalBout : isExtraBout}
              onChange={({ target }) => {
                (format === "ELIMINATION" ? setIsMedalBout : setIsExtraBout)(
                  target.checked,
                );
              }}
            />
            {t(
              format === "ELIMINATION"
                ? "setup.bouts.medal"
                : "setup.bouts.extra",
            )}
          </label>
        </>
      )}
      <PanelEditor
        panel={panel}
        referees={referees}
        onRetry={onRetryReferees}
        onChange={setPanel}
        newRole={nextRole(panel)}
      />
    </form>
  );
}

function toSeats(
  panel: readonly PanelMember[],
): readonly { readonly refereeId: string; readonly role: PanelRole }[] {
  return panel.map(({ referee, role }) => ({ refereeId: referee.id, role }));
}
