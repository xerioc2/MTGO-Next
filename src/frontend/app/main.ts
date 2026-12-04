import { bootstrapApplication } from "@angular/platform-browser";
import { App } from "./app";
bootstrapApplication(App).catch((e) => {
  console.error(e);
  document.body.textContent =
    "Application could not start. See browser diagnostics.";
});
