import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-600.css";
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
