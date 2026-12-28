import { aac } from "./aac";
import { activities } from "./activities";
import { auth } from "./auth";
import { common } from "./common";
import { founders } from "./founders";
import { hills } from "./hills";
import { intake } from "./intake";
import { launch } from "./launch";
import { look } from "./look";
import { marketing } from "./marketing";
import { parent } from "./parent";
import { play } from "./play";
import { pro } from "./pro";
import { progress } from "./progress";
import { simple } from "./simple";
import { skills } from "./skills";

// All catalogs by area — for tests. Routes register catalogs through ./public, ./child and ./adult (lib/translate.ts).
export const areaMessages = { common, marketing, auth, play, activities, aac, parent, pro, intake, skills, progress, hills, look, launch, founders, simple };
