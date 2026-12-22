import type { ReactNode } from "react";
import { AlertMark } from "./AlertMark.tsx";
import classes from "./ProblemNotice.module.css";

type ProblemNoticeProps = {
  readonly children: ReactNode;
};

/** What went wrong and what to do next, read out as it appears. */
export function ProblemNotice({ children }: ProblemNoticeProps) {
  return (
    <div role="alert" className={classes.notice}>
      <AlertMark />
      <p className={classes.text}>{children}</p>
    </div>
  );
}
