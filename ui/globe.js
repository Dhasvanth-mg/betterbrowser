// God's Eye View runs as its own local app and opens in a tab.
let globeStarting = false;
async function openGlobe(point) {
  if (globeStarting) return;
  globeStarting = true;
  const [lat, lon] = String(point || "").split(",");
  const began = Date.now();
  const progress = () =>
    toast(`Starting God's Eye View · ${Math.round((Date.now() - began) / 1000)} s. The first start after installing can take several minutes.`);
  progress();
  const timer = setInterval(progress, 2000);
  try {
    await call("godsEye", { lat, lon });
    clearInterval(timer);
    toast("Globe opened");
  } catch (e) {
    clearInterval(timer);
    toast(e.message.replace(/^.*Error: /, ""));
  } finally {
    globeStarting = false;
  }
}

async function drawGlobe(n) {
  const installed = await call("godsEyeStatus");
  if (n !== ticket) return;
  $("body").innerHTML = `<div class="box"><h3>Live 3D globe</h3>
 <p>Aircraft, satellites, earthquakes, public cameras, weather and more on one globe.</p>
 ${installed ? btn("Open the globe", "globe", "", "accent") : '<p class="note">Not installed yet. In the Better Browser folder, run <code>npm run gods-eye:setup</code>, then reopen this page.</p>'}</div>
 <p class="muted">This is God’s Eye View by Bilawal Sidhu, a separate open source app under the MIT licence, run on this computer. God’s Eye View is a trademark of Metaversity LLC.</p>
 <p class="muted">It works without keys. Photorealistic 3D, ships, fires and voice need keys, entered in its own settings panel; some cost money. Each data feed has its own terms and several are for personal or non-commercial use only. Its server contacts those providers from this computer. Do not rely on it for navigation or safety.</p>
 <p>${btn("Source and data terms", "open", "https://github.com/bilawalsidhu/gods-eye-view/blob/main/DATA_SOURCES.md", "link")}</p>
 <p class="muted">Places in your historical lens and case entities with coordinates have their own buttons to open here. Capture works on the globe too.</p>`;
}
