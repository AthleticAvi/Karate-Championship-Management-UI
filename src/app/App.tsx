import { Navigate, Route, Routes } from "react-router";
import { ControlWindow } from "../screens/control/ControlWindow.tsx";
import { DisplayWindow } from "../screens/display/DisplayWindow.tsx";

// Every path here needs a matching row in the backend's security configuration, which denies
// any other path.
export function App() {
  return (
    <Routes>
      <Route index element={<Navigate to="/control" replace />} />
      <Route path="control" element={<ControlWindow />} />
      <Route path="display" element={<DisplayWindow />} />
    </Routes>
  );
}
