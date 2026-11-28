import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { migrateLegacyStorage } from "@/domain/storage";
import "@/styles/index.css";
import { App } from "./App";

migrateLegacyStorage();

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
