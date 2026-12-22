import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  findByName,
  type Person,
  type PersonKind,
} from "../../../business/person.ts";
import type { Listing } from "../../../data/listingStore.ts";
import { Button } from "../Button.tsx";
import { Listed } from "../Listed.tsx";
import { TextField } from "../TextField.tsx";
import classes from "./PeopleList.module.css";

type PeopleListProps = {
  readonly kind: PersonKind;
  readonly listing: Listing<Person>;
  /** Being edited in the form beside the list. */
  readonly editedId: string | undefined;
  /** An edit is being saved, so no other can start. */
  readonly isSaving: boolean;
  readonly onRetry: () => void;
  readonly onEdit: (person: Person) => void;
  readonly onDelete: (person: Person) => void;
};

export function PeopleList({
  kind,
  listing,
  editedId,
  isSaving,
  onRetry,
  onEdit,
  onDelete,
}: PeopleListProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const hasWeight = kind === "athletes";
  return (
    <div className={classes.list}>
      <Listed
        listing={listing}
        empty={t(`setup.${kind}.empty`)}
        onRetry={onRetry}
      >
        {(items) => {
          const found = findByName(items, typed, ({ name }) => name);
          return (
            <>
              <TextField
                type="search"
                label={t("listing.search")}
                value={typed}
                onChange={({ target }) => {
                  setTyped(target.value);
                }}
              />
              <p role="status" className={classes.count}>
                {found.length === 0
                  ? t("listing.noMatch")
                  : t(`setup.${kind}.count`, { count: found.length })}
              </p>
              {found.length > 0 && (
                <table className={classes.table}>
                  <thead className={classes.head}>
                    <tr>
                      <th scope="col">{t("setup.people.name")}</th>
                      {hasWeight && (
                        <th scope="col">{t("setup.people.weightColumn")}</th>
                      )}
                      <th scope="col">{t("setup.people.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {found.map((person) => (
                      <tr
                        key={person.id}
                        className={classes.row}
                        aria-current={person.id === editedId || undefined}
                      >
                        <th scope="row" className={classes.name}>
                          <bdi>{person.name}</bdi>
                        </th>
                        {hasWeight && (
                          <td className={classes.weight}>
                            {person.weightKg === undefined
                              ? t("setup.people.noWeight")
                              : t("setup.people.weightKg", {
                                  weight: person.weightKg,
                                })}
                          </td>
                        )}
                        <td className={classes.actions}>
                          <Button
                            aria-label={t("setup.editNamed", {
                              name: person.name,
                            })}
                            aria-disabled={isSaving}
                            onClick={() => {
                              if (!isSaving) {
                                onEdit(person);
                              }
                            }}
                          >
                            {t("setup.edit")}
                          </Button>
                          <Button
                            aria-label={t("setup.deleteNamed", {
                              name: person.name,
                            })}
                            onClick={() => {
                              onDelete(person);
                            }}
                          >
                            {t("setup.delete")}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          );
        }}
      </Listed>
    </div>
  );
}
