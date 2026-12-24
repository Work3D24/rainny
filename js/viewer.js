const PROBE_FOV = 30;

const MAX_PORTRAIT_ASPECT = 0.9;

const ASPECT_TOLERANCE = 0.02;

const halfTangent = (degrees) => Math.tan((degrees * Math.PI) / 360);
const fromHalfTangent = (value) => (Math.atan(value) * 360) / Math.PI;

function forceSet(element, property, value, temporary) {
  element[property] = temporary;
  element[property] = value;
}

export function createViewer(viewer) {
  let currentRun = 0;
  let appliedAspect = 0;
  let movedByUser = false;

  async function settle() {
    await viewer.updateComplete;
    viewer.jumpCameraToGoal();
    await viewer.updateComplete;
  }

  async function applySavedView() {
    const run = ++currentRun;
    const [savedFov, savedAspect] = (viewer.dataset.view ?? "")
      .split(" ")
      .map(Number);

    if (!savedFov || !viewer.loaded || !viewer.clientHeight) return;

    appliedAspect = viewer.clientWidth / viewer.clientHeight;
    movedByUser = false;

    const orbit = viewer.getAttribute("camera-orbit");
    forceSet(viewer, "cameraOrbit", orbit, "1deg 70deg 104%");
    forceSet(viewer, "cameraTarget", viewer.dataset.target, "0m 0m 0m");
    forceSet(viewer, "fieldOfView", `${PROBE_FOV}deg`, "29deg");
    await settle();
    if (run !== currentRun) return;

    const scale = halfTangent(viewer.getFieldOfView()) / halfTangent(PROBE_FOV);
    const zoomOut = Math.max(
      1,
      Math.min(savedAspect, MAX_PORTRAIT_ASPECT) / appliedAspect,
    );
    const fov = fromHalfTangent((halfTangent(savedFov) * zoomOut) / scale);

    forceSet(viewer, "fieldOfView", `${fov}deg`, "29deg");
    await settle();
  }

  function handleResize() {
    const aspect = viewer.clientWidth / viewer.clientHeight;
    const changed = Math.abs(aspect / appliedAspect - 1) > ASPECT_TOLERANCE;
    if (!movedByUser && changed) applySavedView();
  }

  viewer.addEventListener("load", applySavedView);
  viewer.addEventListener("camera-change", (event) => {
    if (event.detail.source === "user-interaction") movedByUser = true;
  });
  new ResizeObserver(() => requestAnimationFrame(handleResize)).observe(viewer);

  if (viewer.loaded) applySavedView();

  return { applySavedView };
}
