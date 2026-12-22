import classes from "./ViewNav.module.css";

type ViewNavProps<View extends string> = {
  /** What the views are views of, for a screen reader. */
  readonly label: string;
  readonly views: readonly { readonly view: View; readonly label: string }[];
  readonly currentView: View;
  readonly onViewChange: (view: View) => void;
};

/** The buttons that switch between views, the current one marked. */
export function ViewNav<View extends string>({
  label,
  views,
  currentView,
  onViewChange,
}: ViewNavProps<View>) {
  return (
    <nav className={classes.views} aria-label={label}>
      {views.map(({ view, label: viewLabel }) => (
        <button
          key={view}
          type="button"
          className={classes.view}
          aria-current={view === currentView ? "page" : undefined}
          onClick={() => {
            onViewChange(view);
          }}
        >
          {viewLabel}
        </button>
      ))}
    </nav>
  );
}
