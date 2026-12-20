// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

/** A page whose code never comes must not stay covered (ms). */
const GIVE_UP = 15000;

/**
 * Runs before anything is painted (layouts' first script): marks <html data-entrance="wait"> on a full load
 * of the home page, and only then `[data-preloader]` covers it (globals.css). So without JS, on a client
 * navigation and on a link to a section (`/#work`) there is no cover at all. The preloader takes the mark
 * over (`run`, `end`) and removes it; if its code never arrives, the timer does.
 */
export const ENTRANCE_FLAG_SCRIPT = `try{if(location.pathname==="/"&&!location.hash){var d=document.documentElement;d.setAttribute("data-entrance","wait");setTimeout(function(){if(d.getAttribute("data-entrance")==="wait"&&!window.__entrance)d.removeAttribute("data-entrance")},${GIVE_UP})}}catch(e){}`;
