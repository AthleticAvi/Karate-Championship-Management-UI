import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import classes from "./Dialog.module.css";

type DialogProps = {
  readonly title: string;
  /** Focused at the start instead of the title. */
  readonly firstField?: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

/**
 * A question over the view, which stands still behind it. The title has the focus at first, so a
 * Space or Enter still on its way from the bout answers nothing.
 */
export function Dialog({ title, firstField, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    (firstField ?? heading).current?.focus();
    return () => {
      element?.close();
    };
  }, [firstField]);
  return (
    <dialog
      ref={dialog}
      className={classes.dialog}
      aria-labelledby={titleId}
      onClose={() => {
        // Not when it was only closed to be opened again, as StrictMode does.
        if (dialog.current?.open === false) {
          onClose();
        }
      }}
    >
      <h2 ref={heading} id={titleId} className={classes.title} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
