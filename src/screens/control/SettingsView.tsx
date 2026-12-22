import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  cornerStyles,
  digitStyles,
  isNearEndMs,
  languages,
  nearEndSeconds,
  sides,
  themes,
  type Settings,
} from "../../business/settings.ts";
import { formatNumber } from "../shared/digits.ts";
import { SideMarker } from "../shared/SideMarker.tsx";
import { Term } from "../shared/Term.tsx";
import { ChoiceGroup } from "./ChoiceGroup.tsx";
import classes from "./SettingsView.module.css";
import { TextField } from "./TextField.tsx";

type SettingsViewProps = {
  readonly settings: Settings;
  readonly onChange: (change: Partial<Settings>) => void;
};

/** What the windows follow. Each choice applies as it is made: there is nothing to save. */
export function SettingsView({ settings, onChange }: SettingsViewProps) {
  const { t } = useTranslation();
  return (
    <div className={classes.settings}>
      <ChoiceGroup
        legend={t("settings.language")}
        options={languages}
        value={settings.language}
        onChange={(language) => {
          onChange({ language });
        }}
        renderOption={(language) => (
          <span lang={language}>
            <Term text={t(`languageNames.${language}`)} />
          </span>
        )}
      />
      <ChoiceGroup
        legend={t("settings.theme.label")}
        options={themes}
        value={settings.theme}
        onChange={(theme) => {
          onChange({ theme });
        }}
        renderOption={(theme) => t(`settings.theme.${theme}`)}
      />
      <ChoiceGroup
        legend={t("settings.corners.label")}
        options={cornerStyles}
        value={settings.corners}
        onChange={(corners) => {
          onChange({ corners });
        }}
        renderOption={(corners) => t(`settings.corners.${corners}`)}
      />
      <ChoiceGroup
        legend={t("settings.leftSide")}
        options={sides}
        value={settings.leftSide}
        onChange={(leftSide) => {
          onChange({ leftSide });
        }}
        renderOption={(side) => <SideOption side={side} />}
      />
      <ChoiceGroup
        legend={t("settings.digits.label")}
        options={digitStyles}
        value={settings.digits}
        onChange={(digits) => {
          onChange({ digits });
        }}
        renderOption={(digits) => (
          <>
            {t(`settings.digits.${digits}`)}
            <bdi>{formatNumber(123, digits)}</bdi>
          </>
        )}
      />
      <NearEndField nearEndMs={settings.nearEndMs} onChange={onChange} />
    </div>
  );
}

type SideOptionProps = {
  readonly side: Settings["leftSide"];
};

/** A side by its shape and its names, never by color alone. */
function SideOption({ side }: SideOptionProps) {
  const { t } = useTranslation();
  const key = side === "AKA" ? "aka" : "ao";
  return (
    <>
      <SideMarker side={side} />
      <Term text={t(`terms.japanese.${key}`)} />
      <Term text={t(`terms.meaning.${key}`)} weight="plain" />
    </>
  );
}

type NearEndFieldProps = {
  readonly nearEndMs: number;
  readonly onChange: SettingsViewProps["onChange"];
};

/**
 * What is typed is a draft until Enter or leaving the field: each keystroke of a longer number
 * would otherwise reach the display. A draft that is not valid stays, with its problem.
 */
function NearEndField({ nearEndMs, onChange }: NearEndFieldProps) {
  const { t } = useTranslation();
  // Undefined while nothing is being typed, so a change made elsewhere shows.
  const [draft, setDraft] = useState<string>();
  const shown = draft ?? String(nearEndMs / 1000);

  function apply() {
    const ms = Number(shown) * 1000;
    if (isNearEndMs(ms)) {
      setDraft(undefined);
      onChange({ nearEndMs: ms });
    }
  }

  return (
    // A form for the platform's Enter. noValidate: the problem is the app's own, in its language.
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <TextField
        type="number"
        inputMode="numeric"
        dir="ltr"
        min={nearEndSeconds.min}
        max={nearEndSeconds.max}
        label={t("settings.nearEnd.label")}
        problem={
          isNearEndMs(Number(shown) * 1000)
            ? undefined
            : t("settings.nearEnd.invalid", nearEndSeconds)
        }
        value={shown}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={() => {
          if (draft !== undefined) {
            apply();
          }
        }}
      />
    </form>
  );
}
