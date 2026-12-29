import React from "react";
import {createRoot} from "react-dom/client";
import Portal from "./portal";
import "./globals.css";
import {InstallHelp} from "./pwa";
createRoot(document.getElementById("root")!).render(<><Portal/><InstallHelp/></>);
if("serviceWorker" in navigator&&location.protocol==="https:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).catch(()=>{}))
}
