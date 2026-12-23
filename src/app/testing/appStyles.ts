// The app's stylesheets, in the entry point's order, for a test that reads a size or a color.
import "../../design-system/base.css";
import "../theme.css";
import "../corners.css";
import "../page.css";

import.meta.glob("../themes/*.css", { eager: true });
