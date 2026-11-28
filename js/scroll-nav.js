const appHeader = document.querySelector("#app-header");
const contentNavbar = document.querySelector("#content-navbar");
const scrollThreshold = 12;
let scrollAnchor = Math.max(0, window.scrollY);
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
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const scrollY = Math.min(maxScrollY, Math.max(0, window.scrollY));
    if (scrollY <= appHeader.offsetHeight) {
        document.body.classList.remove("navbar-hidden");
        scrollAnchor = scrollY;
    } else if (document.body.classList.contains("navbar-hidden")) {
        scrollAnchor = Math.max(scrollAnchor, scrollY);
        if (scrollAnchor - scrollY >= scrollThreshold) {
            document.body.classList.remove("navbar-hidden");
            scrollAnchor = scrollY;
        }
    } else {
        scrollAnchor = Math.min(scrollAnchor, scrollY);
        if (scrollY - scrollAnchor >= scrollThreshold &&
            !appHeader.querySelector(":focus-visible")) {
            document.body.classList.add("navbar-hidden");
            scrollAnchor = scrollY;
        }
    }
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
    scrollAnchor = Math.max(0, window.scrollY);
    updatePanelTop();
});
updatePanelTop();
