import { DEFAULT_SCHEME, SCHEMES } from "./theme";

// The look's storage keys and the script that puts the saved look on <html> before the first paint (B107). A plain
// module (no "use client"), so the root layout can put the script in the page; lib/appearance.ts does the rest.
export const KEY = "fk-look";
/** 15 Nov: the scheme only ("hills", "sky", "mint", "lilac"); read once, as the start of `fk-look`. */
export const OLD_KEY = "fk-pal";
/** A look saved on an older default moves to the new one: Clear sky — soft saved before version 6 (B173), Warm Hills
 *  saved before version 5 (B137). Any other saved scheme is the person's own choice and stays. */
export const LOOK_VERSION = 6;
export const onOldDefault = (scheme: unknown, v: unknown) => v !== 6 && (scheme === "sky_soft" || (scheme === "warm" && v !== 5));
/** The last child look shown, for the script on /play. */
export const PLAY_KEY = "fk-look-play";

/** The landing page (B116), sign-up and log-in (B137): always the default scheme, light, Soft, whatever the device or the saved choice says. */
export const LANDING_PATH = "^/((uz|ru|en)/?)?$|^/(login|signup)(/|$)";

/** Runs before the first paint (root layout): the saved look, the child's on /play, the fixed look on the landing page. Keep in step with the above.
 *  The end (B214): inside the Android app <html> gets data-app, and globals.css hides `.fk-web-only` (prices, how to pay).
 *  Then the winter holidays (B262), by the device's date, from 15 December to 14 January: Cloudy's hat and the snow. */
export const APPEARANCE_SCRIPT = `try{var d=document.documentElement,S=${JSON.stringify(SCHEMES)},j=function(k){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v&&typeof v=="object"?v:{}}catch(e){return {}}},p=j("${KEY}");if(!p.scheme){var o=localStorage.getItem("${OLD_KEY}");if(o)p.scheme=o=="hills"?"warm":o}if(p.v!==${LOOK_VERSION}&&(p.scheme=="sky_soft"||p.scheme=="warm"&&p.v!==5))p.scheme="${DEFAULT_SCHEME}";var s=S.indexOf(p.scheme)>=0?p.scheme:"${DEFAULT_SCHEME}",m=p.mode=="dark"?"dark":"light",t=p.style=="sharp"?"sharp":"soft";if(location.pathname.indexOf("/play")==0){var c=j("${PLAY_KEY}");if(S.indexOf(c.scheme)>=0){s=c.scheme;t=c.style=="sharp"?"sharp":"soft"}}if(new RegExp(${JSON.stringify(LANDING_PATH)}).test(location.pathname)){s="${DEFAULT_SCHEME}";m="light";t="soft"}d.dataset.scheme=s;d.dataset.mode=s=="night"?"dark":m;d.dataset.style=t}catch(e){}try{if(/\\bFlexiKeysApp\\//.test(navigator.userAgent))document.documentElement.dataset.app="1"}catch(e){}try{var n=new Date,k=n.getMonth()*100+n.getDate();if(k>=1115||k<=14)document.documentElement.dataset.season="winter"}catch(e){}`;
