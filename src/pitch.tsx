import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./style.css";
import { JobSwitch } from "./components/JobSwitch";

createRoot(document.getElementById("root")!).render(<JobSwitch present />);
