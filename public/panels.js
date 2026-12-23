// The mobile keyboard can cover part of 100dvh without resizing the layout viewport.
(() => {
  const view = window.visualViewport;
  if (!view) return;
  const root = document.documentElement;
  let frame = 0;
  function update() {
    frame = 0;
    // Leave native pinch zoom and panning alone.
    if (view.scale !== 1) return;
    const height = Math.floor(view.height);
    const top = Math.round(view.offsetTop);
    if (!height) return;
    const resized = root.style.getPropertyValue("--visible-height") !== height + "px";
    root.style.setProperty("--visible-height", height + "px");
    root.style.setProperty("--visible-top", top + "px");
    if (resized && document.activeElement?.matches(".paper textarea, .paper input")) {
      document.activeElement.scrollIntoView({block:"nearest", inline:"nearest"});
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  view.addEventListener("resize", schedule);
  view.addEventListener("scroll", schedule);
  window.addEventListener("pageshow", schedule);
  update();
})();
