import { bootstrapApplication } from "@angular/platform-browser";
import { App } from "./app";
import {BroadcastScreen} from './broadcast-screen';
bootstrapApplication(isBroadcastRoute(location.hash)?BroadcastScreen:App).catch((e) => {
  console.error(e);
  document.body.textContent =
    "Application could not start. See browser diagnostics.";
});
import {isBroadcastRoute} from './broadcast-route';
