import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type SubmitEvent,
} from "react";
import { useTranslation } from "react-i18next";
import {
  findNamesake,
  nameProblem,
  readWeight,
  type Person,
  type PersonDetails,
  type PersonKind,
} from "../../../business/person.ts";
import { Button } from "../Button.tsx";
import { ProblemNotice } from "../ProblemNotice.tsx";
import { TextField } from "../TextField.tsx";
import columns from "./columns.module.css";
import { PeopleList } from "./PeopleList.tsx";
import classes from "./PeopleSetup.module.css";
import type { PeopleSetup as PeoplePort } from "./ports.ts";

type PeopleSetupProps = {
  readonly kind: PersonKind;
  readonly people: PeoplePort;
};

type Done = {
  readonly text: "added" | "saved" | "deleted";
  readonly person: PersonDetails;
};

/** A change that did not go through, kept until the admin has dealt with it. */
type Failure = {
  readonly id: string;
  readonly person: PersonDetails;
  readonly change: "add" | "delete";
  readonly reason: "refused" | "unavailable" | "inUse";
  readonly retry: (() => void) | undefined;
};

/** The athletes or the referees: add, find, edit and delete. */
export function PeopleSetup({ kind, people }: PeopleSetupProps) {
  const { t } = useTranslation();
  const { reload } = people.list;
  const listing = useSyncExternalStore(
    people.list.subscribe,
    people.list.getSnapshot,
  );
  const [edited, setEdited] = useState<Person>();
  /** An edit is on its way: another opened now would be closed, or its failure lost, with it. */
  const [isSaving, setIsSaving] = useState(false);
  const [done, setDone] = useState<Done>();
  const [failures, setFailures] = useState<readonly Failure[]>([]);
  const statusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void reload();
  }, [reload]);

  const fail = (failure: Omit<Failure, "id">) => {
    setFailures((current) => [
      ...current,
      { ...failure, id: crypto.randomUUID() },
    ]);
  };

  // Not waited for, so the next name can be typed at once. Several may be on their way.
  async function add(person: PersonDetails) {
    const outcome = await people.save(person);
    if (outcome === "saved") {
      setDone({ text: "added", person });
      return;
    }
    fail({
      person,
      change: "add",
      reason: outcome === "refused" ? "refused" : "unavailable",
      retry: () => void add(person),
    });
  }

  async function remove(person: Person) {
    const outcome = await people.remove(person.id);
    if (outcome === "deleted") {
      setDone({ text: "deleted", person });
      setEdited((current) => (current?.id === person.id ? undefined : current));
      // The row that held the focus is gone. The undo is the next stop after this.
      if (document.activeElement === document.body) {
        statusRef.current?.focus();
      }
      return;
    }
    fail({
      person,
      change: "delete",
      reason: outcome,
      retry: outcome === "inUse" ? undefined : () => void remove(person),
    });
  }

  const everyone = listing.kind === "loaded" ? listing.items : [];
  return (
    <div className={columns.columns}>
      <div className={columns.side}>
        <PersonForm
          key={edited?.id ?? "new"}
          kind={kind}
          people={everyone}
          edited={edited}
          isSaving={isSaving}
          onSavingChange={setIsSaving}
          onAdd={(person) => void add(person)}
          onEdit={(person, id) => people.save(person, id)}
          onEnd={(saved) => {
            setEdited(undefined);
            if (saved !== undefined) {
              setDone({ text: "saved", person: saved });
            }
          }}
        />
        <div
          ref={statusRef}
          role="status"
          tabIndex={-1}
          className={columns.status}
        >
          {done !== undefined && (
            <p>{t(`setup.people.${done.text}`, { name: done.person.name })}</p>
          )}
          {done?.text === "deleted" && (
            <Button
              onClick={() => {
                setDone(undefined);
                void add(done.person);
              }}
            >
              {t("setup.undo")}
            </Button>
          )}
        </div>
        {failures.map(({ id, person, change, reason, retry }) => {
          const discard = () => {
            setFailures((current) => current.filter((kept) => kept.id !== id));
          };
          return (
            <div key={id} className={classes.failure}>
              <ProblemNotice>
                {reason === "inUse"
                  ? t("setup.people.inUse", { name: person.name })
                  : `${t(
                      change === "add"
                        ? "setup.people.notAdded"
                        : "setup.people.notDeleted",
                      { name: person.name },
                    )} ${t(`setup.${reason}`)}`}
              </ProblemNotice>
              <div className={columns.actions}>
                {retry !== undefined && (
                  <Button
                    onClick={() => {
                      discard();
                      retry();
                    }}
                  >
                    {t("setup.retry")}
                  </Button>
                )}
                <Button onClick={discard}>{t("setup.discard")}</Button>
              </div>
            </div>
          );
        })}
      </div>
      <PeopleList
        kind={kind}
        listing={listing}
        editedId={edited?.id}
        isSaving={isSaving}
        onRetry={() => void reload()}
        onEdit={setEdited}
        onDelete={(person) => void remove(person)}
      />
    </div>
  );
}

type PersonFormProps = {
  readonly kind: PersonKind;
  readonly people: readonly Person[];
  readonly edited: Person | undefined;
  readonly isSaving: boolean;
  readonly onSavingChange: (isSaving: boolean) => void;
  readonly onAdd: (person: PersonDetails) => void;
  readonly onEdit: PeoplePort["save"];
  /** The edit is over: saved with these details, or cancelled. */
  readonly onEnd: (saved?: PersonDetails) => void;
};

function PersonForm({
  kind,
  people,
  edited,
  isSaving,
  onSavingChange,
  onAdd,
  onEdit,
  onEnd,
}: PersonFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(edited?.name ?? "");
  const [weight, setWeight] = useState(String(edited?.weightKg ?? ""));
  const [isChecked, setIsChecked] = useState(false);
  const [problem, setProblem] = useState<
    "refused" | "unavailable" | "people.gone"
  >();
  const nameRef = useRef<HTMLInputElement>(null);
  const weightRef = useRef<HTMLInputElement>(null);
  const hasWeight = kind === "athletes";
  const wrongName = nameProblem(name);
  const reading = readWeight(weight);
  const namesake = findNamesake(people, name, edited?.id);

  async function submit() {
    if (wrongName !== undefined || reading.kind === "invalid") {
      setIsChecked(true);
      (wrongName === undefined ? weightRef : nameRef).current?.focus();
      return;
    }
    const person: PersonDetails = { name: name.trim(), weightKg: reading.kg };
    if (edited === undefined) {
      onAdd(person);
      setName("");
      setWeight("");
      setIsChecked(false);
      nameRef.current?.focus();
      return;
    }
    onSavingChange(true);
    setProblem(undefined);
    const outcome = await onEdit(person, edited.id);
    onSavingChange(false);
    if (outcome === "saved") {
      onEnd(person);
    } else {
      setProblem(outcome === "notFound" ? "people.gone" : outcome);
    }
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!isSaving) {
      void submit();
    }
  }

  return (
    <form className={columns.form} noValidate onSubmit={handleSubmit}>
      <h2 className={columns.title}>
        {t(
          edited === undefined
            ? `setup.${kind}.addTitle`
            : `setup.${kind}.editTitle`,
        )}
      </h2>
      <TextField
        ref={nameRef}
        label={t("setup.people.name")}
        value={name}
        onChange={({ target }) => {
          setName(target.value);
          setIsChecked(false);
        }}
        problem={
          isChecked && wrongName !== undefined
            ? t(
                wrongName === "missing"
                  ? "setup.people.nameMissing"
                  : "setup.people.nameTooLong",
              )
            : undefined
        }
        hint={namesake && t("setup.people.namesake", { name: namesake.name })}
        autoComplete="off"
        spellCheck={false}
        required
        // eslint-disable-next-line jsx-a11y/no-autofocus -- only an edit the admin just opened.
        autoFocus={edited !== undefined}
      />
      {hasWeight && (
        <TextField
          ref={weightRef}
          label={t("setup.people.weight")}
          value={weight}
          onChange={({ target }) => {
            setWeight(target.value);
          }}
          problem={
            isChecked && reading.kind === "invalid"
              ? t("setup.people.weightInvalid")
              : undefined
          }
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
        />
      )}
      <div className={columns.actions}>
        <Button look="primary" type="submit" aria-disabled={isSaving}>
          {t(
            edited === undefined
              ? "setup.people.add"
              : isSaving
                ? "setup.saving"
                : "setup.save",
          )}
        </Button>
        {edited !== undefined && (
          <Button
            aria-disabled={isSaving}
            onClick={() => {
              if (!isSaving) {
                onEnd();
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
    </form>
  );
}
