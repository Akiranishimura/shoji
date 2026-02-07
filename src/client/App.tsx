import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import PanePage from "./pages/PanePage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/pane/:paneId" element={<PanePage />} />
    </Routes>
  );
}
