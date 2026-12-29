import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Announcer } from "./announcer/Announcer";
import { ContextMenuHost } from "./ui/Menu";
import "./theme.css";

const root = document.getElementById("root");

if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <Announcer />
      <ContextMenuHost />
    </StrictMode>,
  );
}
