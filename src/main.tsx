import "@fontsource/archivo-narrow/latin-500.css";
import "@fontsource/archivo-narrow/latin-600.css";
import "@fontsource/archivo-narrow/latin-700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Announcer } from "./announcer/Announcer";
import { ContextMenuHost } from "./ui/Menu";
import "./theme.css";

const longestFontWaitMs = 1500;
const root = document.getElementById("root");

const fonts = document.fonts.load('700 34px "Archivo Narrow"');
const waiting = new Promise((resolve) => {
  setTimeout(resolve, longestFontWaitMs);
});

function show(): void {
  if (root !== null) {
    createRoot(root).render(
      <StrictMode>
        <Announcer />
        <ContextMenuHost />
      </StrictMode>,
    );
  }
}

void Promise.race([fonts, waiting]).then(show, show);
