import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  digitStyles,
  isNearEndMs,
  languages,
  nearEndSeconds,
  sides,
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

/** What both windows follow. Each choice applies as it is made: there is nothing to save. */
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

/** What is typed stays as typed; only a valid number of seconds changes the setting. */
function NearEndField({ nearEndMs, onChange }: NearEndFieldProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState(String(nearEndMs / 1000));
  return (
    <TextField
      type="number"
      inputMode="numeric"
      dir="ltr"
      min={nearEndSeconds.min}
      max={nearEndSeconds.max}
      label={t("settings.nearEnd.label")}
      problem={
        isNearEndMs(Number(typed) * 1000)
          ? undefined
          : t("settings.nearEnd.invalid", nearEndSeconds)
      }
      value={typed}
      onChange={(event) => {
        setTyped(event.target.value);
        const ms = Number(event.target.value) * 1000;
        if (isNearEndMs(ms)) {
          onChange({ nearEndMs: ms });
        }
      }}
    />
  );
}
