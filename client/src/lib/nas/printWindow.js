export function printWhenReady(win, maxWaitMs = 2000) {
  const images = Array.from(win.document.images);
  const loaded = images.map((img) => (img.complete ? null : new Promise((done) => { img.onload = done; img.onerror = done; })));
  const timeout = new Promise((done) => setTimeout(done, maxWaitMs));
  Promise.race([Promise.all(loaded), timeout]).then(() => setTimeout(() => win.print(), 300));
}
