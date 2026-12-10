import { bootstrapApplication } from "@angular/platform-browser";
import { App } from "./app";
import {BroadcastScreen} from './broadcast-screen';
bootstrapApplication(/^#broadcast=[0-9a-f-]{36}$/.test(location.hash)?BroadcastScreen:App).catch((e) => {
  console.error(e);
  document.body.textContent =
    "Application could not start. See browser diagnostics.";
});
