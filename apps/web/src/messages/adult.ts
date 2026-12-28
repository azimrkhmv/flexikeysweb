// Side-effect import for adult routes (auth pages and the parent / teacher / therapist / admin dashboards).
import { registerMessages } from "@/lib/translate";
import { auth } from "./auth";
import { founders } from "./founders";
import { hills } from "./hills";
import { intake } from "./intake";
import { launch } from "./launch";
import { look } from "./look";
import { parent } from "./parent";
import { planGames } from "./planGames";
import { pro } from "./pro";
import { progress } from "./progress";
import { simple } from "./simple";

registerMessages(auth, parent, pro, intake, planGames, progress, hills, look, launch, founders, simple);
