const appHeader = document.querySelector("#app-header");
const contentNavbar = document.querySelector("#content-navbar");
let lastScrollY = window.scrollY;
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

function handleScroll() {
    const scrollY = Math.max(0, window.scrollY);
    if (scrollY <= appHeader.offsetHeight || scrollY < lastScrollY) {
        document.body.classList.remove("navbar-hidden");
    } else if (scrollY > lastScrollY && !appHeader.querySelector(":focus-visible")) {
        document.body.classList.add("navbar-hidden");
    }
    lastScrollY = scrollY;
    updatePanelTop();
}

const headerSizeObserver = new ResizeObserver(updatePanelTop);
headerSizeObserver.observe(appHeader);
headerSizeObserver.observe(contentNavbar);
window.addEventListener("scroll", handleScroll, { passive: true });
window.addEventListener("resize", updatePanelTop);
appHeader.addEventListener("transitionrun", trackPanelTop);
contentNavbar.addEventListener("transitionrun", trackPanelTop);
appHeader.addEventListener("focusin", () => {
    document.body.classList.remove("navbar-hidden");
    updatePanelTop();
});
updatePanelTop();
