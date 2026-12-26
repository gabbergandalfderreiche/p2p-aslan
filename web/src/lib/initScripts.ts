// Inline scripts of the layout. Not in a "use client" file: the server could not read them there.

export const THEME_KEY = "p2pbet-theme";

/** Runs before first paint (see layout) so a saved choice never flashes the other theme. */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/**
 * The matches arrive after the page, so on a reload the browser would restore the old position on a page
 * that is still short and strand people in the middle. The browser goes by the setting at the time the
 * page was left, so it is switched off on leaving; while the page is in use it stays on, and going back
 * within the site returns to where one was.
 */
export const SCROLL_INIT_SCRIPT = `(function(){var h=history,on=function(){if(h.scrollRestoration!=="auto")h.scrollRestoration="auto"},off=function(){h.scrollRestoration="manual"};off();addEventListener("pagehide",off);document.addEventListener("visibilitychange",function(){document.hidden?off():on()});["wheel","touchstart","pointerdown","keydown"].forEach(function(e){addEventListener(e,on,{capture:true,passive:true})})})()`;
