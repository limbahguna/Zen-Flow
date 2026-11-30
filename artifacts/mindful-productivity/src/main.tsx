import { createRoot } from "react-dom/client";
import App from "./App";
import "./boot-background.css";
import "./index.css";
import { configureAppApiBase } from "./lib/apiRuntime";
import { initializeNativeRuntime } from "./lib/native";

console.info("[Mindful Space] build", { languageRuntime: "language-runtime-v2" });

configureAppApiBase();
void initializeNativeRuntime();
createRoot(document.getElementById("root")!).render(<App />);
