import { Navigate, Route, Routes } from "react-router";
import { ControlWindow } from "../screens/control/ControlWindow.tsx";
import { DisplayWindow } from "../screens/display/DisplayWindow.tsx";
import type { ControlSetup } from "../screens/control/setup/ports.ts";
import type { ControlSession } from "./controlSession.ts";

type AppProps = {
  readonly controlSession: ControlSession;
  readonly controlSetup: ControlSetup;
};

// Every path here needs a matching row in the backend's security configuration, which denies
// any other path.
export function App({
  controlSession: { session, signIn, signOut },
  controlSetup,
}: AppProps) {
  return (
    <Routes>
      <Route index element={<Navigate to="/control" replace />} />
      <Route
        path="control"
        element={
          <ControlWindow
            session={session}
            signIn={signIn}
            signOut={signOut}
            setup={controlSetup}
          />
        }
      />
      <Route path="display" element={<DisplayWindow />} />
    </Routes>
  );
}
