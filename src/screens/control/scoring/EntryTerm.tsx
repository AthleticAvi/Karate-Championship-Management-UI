import { useTranslation } from "react-i18next";
import type { EntryContent } from "../../../business/boutLog.ts";
import { Term } from "../../shared/Term.tsx";
import { penaltyKey, scoreKey } from "./useAskedText.tsx";

type EntryTermProps = {
  readonly content: EntryContent;
};

/** The Japanese term, and what was done with it where the term alone does not say. */
export function EntryTerm({ content }: EntryTermProps) {
  const { t } = useTranslation();
  switch (content.kind) {
    case "score":
      return <Term text={t(`terms.japanese.${scoreKey(content.level)}`)} />;
    case "penalty":
      return <Term text={t(`terms.japanese.${penaltyKey(content.level)}`)} />;
    case "senshu":
      return (
        <>
          <Term text={t("terms.japanese.senshu")} />
          <Term
            text={t(
              content.change === "AWARDED"
                ? "scoringDesk.award"
                : "scoringDesk.withdraw",
            )}
            weight="plain"
          />
        </>
      );
  }
}
