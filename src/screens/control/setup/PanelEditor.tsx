import { useTranslation } from "react-i18next";
import type { PanelMember, PanelRole } from "../../../business/game.ts";
import type { Person } from "../../../business/person.ts";
import type { Listing } from "../../../data/listingStore.ts";
import { Button } from "../Button.tsx";
import { Listed } from "../Listed.tsx";
import { SelectField } from "../SelectField.tsx";
import classes from "./PanelEditor.module.css";
import { PersonPicker } from "./PersonPicker.tsx";

type PanelEditorProps = {
  readonly panel: readonly PanelMember[];
  readonly referees: Listing<Person>;
  readonly onRetry: () => void;
  readonly onChange: (panel: readonly PanelMember[]) => void;
  /** The role a referee is added in. */
  readonly newRole: PanelRole;
};

const roles = ["REFEREE", "JUDGE", "KANSA", "VIDEO_REVIEW_JUDGE"] as const;

function roleText(role: PanelRole) {
  switch (role) {
    case "REFEREE":
      return "setup.bouts.roles.referee";
    case "JUDGE":
      return "setup.bouts.roles.judge";
    case "KANSA":
      return "setup.bouts.roles.kansa";
    case "VIDEO_REVIEW_JUDGE":
      return "setup.bouts.roles.videoReviewJudge";
  }
}

/** The referees of a bout, each in a role. Picking one adds them. */
export function PanelEditor({
  panel,
  referees,
  onRetry,
  onChange,
  newRole,
}: PanelEditorProps) {
  const { t } = useTranslation();
  const nameOf = ({ referee }: PanelMember) =>
    referee.name ?? t("bouts.unknownName");
  return (
    <fieldset className={classes.panel}>
      <legend className={classes.legend}>{t("setup.bouts.panel")}</legend>
      <Listed
        listing={referees}
        empty={t("setup.referees.empty")}
        onRetry={onRetry}
      >
        {(people) => (
          <PersonPicker
            label={t("setup.bouts.addReferee")}
            people={people.filter(({ id }) =>
              panel.every(({ referee }) => referee.id !== id),
            )}
            onPick={(person) => {
              if (person !== undefined) {
                onChange([...panel, { referee: person, role: newRole }]);
              }
            }}
          />
        )}
      </Listed>
      {panel.length === 0 ? (
        <p className={classes.none}>{t("setup.bouts.noPanel")}</p>
      ) : (
        <ul className={classes.members}>
          {panel.map((member) => (
            <li key={member.referee.id} className={classes.member}>
              <bdi className={classes.name}>{nameOf(member)}</bdi>
              <SelectField
                label={t("setup.bouts.role", { name: nameOf(member) })}
                isLabelHidden
                options={roles.map((value) => ({
                  value,
                  label: t(roleText(value)),
                }))}
                value={member.role}
                onChange={(role) => {
                  onChange(
                    panel.map((other) =>
                      other === member ? { ...member, role } : other,
                    ),
                  );
                }}
              />
              <Button
                aria-label={t("setup.bouts.removeReferee", {
                  name: nameOf(member),
                })}
                onClick={() => {
                  onChange(panel.filter((other) => other !== member));
                }}
              >
                {t("setup.bouts.remove")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
