const appHeader = document.querySelector("#app-header");
const contentNavbar = document.querySelector("#content-navbar");
const scrollDirectionThreshold = 24;
let accumulatedScrollDelta = 0;
let scrollDirection = 0;
let lastTouchY = null;
let panelTrackingFrame = 0;

function updatePanelTop() {
    const headerBottom = Math.max(0, appHeader.getBoundingClientRect().bottom);
    document.documentElement.style.setProperty(
        "--app-navbar-bottom",
        `${headerBottom}px`
    );
    const toolbarBottom = contentNavbar.hidden ? 0 : contentNavbar.getBoundingClientRect().bottom;
    document.documentElement.style.setProperty(
        "--app-header-height",
        `${Math.max(0, headerBottom, toolbarBottom)}px`
    );
}

function trackPanelTop() {
    if (panelTrackingFrame) return;
    const update = () => {
        updatePanelTop();
        if ([appHeader, contentNavbar].some(element =>
            element.getAnimations().some(animation => animation.playState === "running"))) {
            panelTrackingFrame = requestAnimationFrame(update);
        } else {
            panelTrackingFrame = 0;
        }
    };
    panelTrackingFrame = requestAnimationFrame(update);
}

function handleScrollIntent(deltaY) {
    const direction = Math.sign(deltaY);
    if (direction === 0) return;
    if (direction !== scrollDirection) {
        accumulatedScrollDelta = 0;
        scrollDirection = direction;
    }
    accumulatedScrollDelta += deltaY;
    if (window.scrollY <= appHeader.offsetHeight ||
        accumulatedScrollDelta < -scrollDirectionThreshold) {
        document.body.classList.remove("navbar-hidden");
        accumulatedScrollDelta = 0;
    } else if (accumulatedScrollDelta > scrollDirectionThreshold &&
        !appHeader.querySelector(":focus-visible")) {
        document.body.classList.add("navbar-hidden");
        accumulatedScrollDelta = 0;
    }
    updatePanelTop();
}

function isPanelGesture(event) {
    return event.target instanceof Element && !!event.target.closest("#book-chapter-panel, #side-panel");
}

window.addEventListener("wheel", event => {
    if (!isPanelGesture(event)) handleScrollIntent(event.deltaY);
}, { passive: true });
window.addEventListener("touchstart", event => {
    lastTouchY = !isPanelGesture(event) && event.touches.length === 1 ? event.touches[0].clientY : null;
    accumulatedScrollDelta = 0;
    scrollDirection = 0;
}, { passive: true });
window.addEventListener("touchmove", event => {
    if (event.touches.length !== 1) {
        lastTouchY = null;
        return;
    }
    if (lastTouchY === null) return;
    const touchY = event.touches[0].clientY;
    handleScrollIntent(lastTouchY - touchY);
    lastTouchY = touchY;
}, { passive: true });
function endTouch() {
    lastTouchY = null;
    accumulatedScrollDelta = 0;
    scrollDirection = 0;
}
window.addEventListener("touchend", endTouch, { passive: true });
window.addEventListener("touchcancel", endTouch, { passive: true });

const headerSizeObserver = new ResizeObserver(updatePanelTop);
headerSizeObserver.observe(appHeader);
headerSizeObserver.observe(contentNavbar);
window.addEventListener("scroll", () => {
    if (window.scrollY <= 0) {
        document.body.classList.remove("navbar-hidden");
        accumulatedScrollDelta = 0;
    }
    updatePanelTop();
}, { passive: true });
window.addEventListener("resize", updatePanelTop);
appHeader.addEventListener("transitionrun", trackPanelTop);
contentNavbar.addEventListener("transitionrun", trackPanelTop);
appHeader.addEventListener("focusin", () => {
    document.body.classList.remove("navbar-hidden");
    accumulatedScrollDelta = 0;
    updatePanelTop();
});
updatePanelTop();
