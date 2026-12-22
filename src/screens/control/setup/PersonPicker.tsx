import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { useTranslation } from "react-i18next";
import { findByName, type Person } from "../../../business/person.ts";
import { TextField } from "../TextField.tsx";
import classes from "./PersonPicker.module.css";

type PersonPickerProps = {
  readonly label: string;
  readonly people: readonly Person[];
  /** The one picked, whose name the field then shows. */
  readonly pickedName?: string | undefined;
  /** Undefined when the field was emptied. */
  readonly onPick: (person: Person | undefined) => void;
  readonly problem?: string | undefined;
  readonly ref?: Ref<HTMLInputElement>;
};

/** No option is marked, so Enter and Tab take none. */
const none = -1;

/**
 * Finds one person by name: type a few letters, then Enter or Tab takes the first match.
 * The editable combobox of https://www.w3.org/WAI/ARIA/apg/patterns/combobox/, its list popup.
 */
export function PersonPicker({
  label,
  people,
  pickedName = "",
  onPick,
  problem,
  ref,
}: PersonPickerProps) {
  const { t } = useTranslation();
  const listId = useId();
  const activeRef = useRef<HTMLButtonElement>(null);
  /** Undefined while nothing has been typed since the last pick. */
  const [typed, setTyped] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(none);
  const found = findByName(people, typed ?? "", ({ name }) => name);
  const active = isOpen ? found[activeIndex] : undefined;
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const close = () => {
    setIsOpen(false);
    setActiveIndex(none);
    setTyped(undefined);
  };
  const pick = (person: Person) => {
    onPick(person);
    close();
  };

  function handleKeyDown(event: KeyboardEvent) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        const isDown = event.key === "ArrowDown";
        const last = found.length - 1;
        setIsOpen(true);
        // From no option, or past an end, on to the option at the other end.
        setActiveIndex((current) => {
          const next = current + (isDown ? 1 : -1);
          return next < 0 || next > last ? (isDown ? 0 : last) : next;
        });
        return;
      }
      case "Enter":
        // With nothing searched for or marked, Enter sends the form, as in any field.
        if (active !== undefined) {
          event.preventDefault();
          pick(active);
        } else if (typed !== undefined && typed.trim() !== "") {
          event.preventDefault();
        }
        return;
      case "Tab":
        // Only what was searched for: passing through an open list picks nothing.
        if (active !== undefined && typed !== undefined) {
          pick(active);
        }
        return;
      case "Escape":
        close();
        return;
    }
  }

  return (
    <div className={classes.picker}>
      <TextField
        ref={ref}
        label={label}
        problem={problem}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          active === undefined ? undefined : `${listId}-${active.id}`
        }
        autoComplete="off"
        spellCheck={false}
        value={typed ?? pickedName}
        onChange={({ target }) => {
          setTyped(target.value);
          setIsOpen(true);
          // What was searched for marks its first match; an emptied field marks nobody.
          setActiveIndex(target.value.trim() === "" ? none : 0);
          if (target.value === "") {
            onPick(undefined);
          }
        }}
        onClick={() => {
          setIsOpen(true);
        }}
        onFocus={({ target }) => {
          target.select();
        }}
        onBlur={() => {
          // A name searched for and not taken: the one picked before is not who was meant.
          if (typed !== undefined && typed.trim() !== "") {
            onPick(undefined);
          }
          close();
        }}
        onKeyDown={handleKeyDown}
      />
      {isOpen && (
        <div className={classes.popup}>
          {found.length === 0 && (
            <p role="status" className={classes.none}>
              {t("listing.noMatch")}
            </p>
          )}
          <div
            id={listId}
            role="listbox"
            aria-label={label}
            tabIndex={-1}
            className={classes.list}
            onMouseDown={(event) => {
              // The focus stays in the field: its blur would close the list before a click on an
              // option, or on the scrollbar, had done anything.
              event.preventDefault();
            }}
          >
            {found.map((person) => (
              <button
                key={person.id}
                ref={person === active ? activeRef : undefined}
                id={`${listId}-${person.id}`}
                type="button"
                role="option"
                aria-selected={person === active}
                tabIndex={-1}
                className={classes.option}
                onClick={() => {
                  pick(person);
                }}
              >
                <bdi>{person.name}</bdi>
                {person.weightKg !== undefined && (
                  <span className={classes.weight}>
                    {t("setup.people.weightKg", { weight: person.weightKg })}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
