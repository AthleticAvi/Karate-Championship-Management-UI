import { Navigate, Route, Routes } from "react-router";
import { ControlWindow } from "../screens/control/ControlWindow.tsx";
import { DisplayWindow } from "../screens/display/DisplayWindow.tsx";
import type { ControlSession } from "./controlSession.ts";

type AppProps = {
  readonly controlSession: ControlSession;
};

// Every path here needs a matching row in the backend's security configuration, which denies
// any other path.
export function App({
  controlSession: { session, signIn, signOut },
}: AppProps) {
  return (
    <Routes>
      <Route index element={<Navigate to="/control" replace />} />
      <Route
        path="control"
        element={
          <ControlWindow session={session} signIn={signIn} signOut={signOut} />
        }
      />
      <Route path="display" element={<DisplayWindow />} />
    </Routes>
  );
}
