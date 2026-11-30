type Shell = {
    examAt: string | null;
    appUrl: string | null;
    calendar: { style: string; script: string; locale: string };
};

const shell = JSON.parse(document.querySelector('#app-shell')!.textContent!) as Shell;
export const calendarAssets = shell.calendar;
export const main = document.querySelector<HTMLElement>('#main')!;
const formatNumber = new Intl.NumberFormat('hu-HU', { useGrouping: true }).format;
const menuToggle = document.querySelector<HTMLButtonElement>('#menu-toggle');
const siteMenu = document.querySelector<HTMLElement>('#site-menu');

const setMobileMenu = (open: boolean): void => {
    menuToggle?.setAttribute('aria-expanded', String(open));
    siteMenu?.classList.toggle('menu-open', open);
};

export const mobileMenuIsOpen = (): boolean => menuToggle?.getAttribute('aria-expanded') === 'true';

const focusContent = (): void => {
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start' });
};

const dismissMobileMenuOutside = (event: Event): void => {
    const target = event.target;
    if (!mobileMenuIsOpen() || !(target instanceof Node) || menuToggle?.contains(target) || siteMenu?.contains(target)) return;
    const focusWasInside = siteMenu?.contains(document.activeElement);
    setMobileMenu(false);
    if (focusWasInside) menuToggle?.focus({ preventScroll: true });
};

document.querySelector<HTMLAnchorElement>('a.skip')?.addEventListener('click', event => {
    event.preventDefault();
    setMobileMenu(false);
    focusContent();
});

menuToggle?.addEventListener('click', () => {
    const open = !mobileMenuIsOpen();
    setMobileMenu(open);
    if (open) {
        const link = siteMenu?.querySelector<HTMLAnchorElement>('[aria-current="page"]')
            ?? siteMenu?.querySelector<HTMLAnchorElement>('a');
        link?.focus();
    }
});

document.addEventListener('click', dismissMobileMenuOutside);
document.addEventListener('focusin', dismissMobileMenuOutside);
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileMenuIsOpen()) return;
    event.preventDefault();
    setMobileMenu(false);
    menuToggle?.focus({ preventScroll: true });
});

window.matchMedia?.('(max-width: 760px)')?.addEventListener?.('change', event => {
    if (!event.matches) setMobileMenu(false);
});
window.addEventListener('hashchange', () => setMobileMenu(false));

siteMenu?.addEventListener('click', event => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[data-route]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    setMobileMenu(false);
    const hash = location.hash;
    const currentOral = link.dataset.route === 'szobeli' && (hash === '#szobeli' || hash.startsWith('#szobeli/'));
    if (shell.appUrl && (link.hash === hash || currentOral)) {
        event.preventDefault();
        focusContent();
    }
});

const countdown = document.querySelector<HTMLElement>('#countdown');
const homeStudyDays = document.querySelector<HTMLElement>('#home-study-days');
if (countdown && shell.examAt) {
    const endsAt = Date.parse(shell.examAt);
    const updateCountdown = (): void => {
        const seconds = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
        const day = Math.floor(seconds / 86400);
        const time = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
            .map(unit => String(unit).padStart(2, '0')).join(':');
        const text = seconds ? `${formatNumber(day)} nap ${time}` : 'Eljött a vizsganap';
        if (countdown.textContent !== text) countdown.textContent = text;
        const days = formatNumber(day);
        if (homeStudyDays && homeStudyDays.textContent !== days) homeStudyDays.textContent = days;
    };
    updateCountdown();
    window.setInterval(updateCountdown, 1000);
}

export const studyRequest: Promise<unknown> | null = shell.appUrl ? fetch('api.php?study=1').then(async response => {
    if (!response.ok) throw new Error('A tananyag betöltése sikertelen.');
    return response.json();
}) : null;

if (shell.appUrl) {
    const loading = main.querySelector<HTMLElement>('#study-loading')!;
    const error = main.querySelector<HTMLElement>('#study-load-error')!;
    if (!['', '#main', '#kezdolap'].includes(location.hash)) {
        main.querySelector<HTMLElement>('#home-hero')!.hidden = true;
        loading.hidden = false;
    }
    error.querySelector('a')?.addEventListener('click', event => {
        event.preventDefault();
        location.reload();
    });
    void Promise.all([studyRequest, import(new URL(shell.appUrl, document.baseURI).href)])
        .catch(() => { error.hidden = false; })
        .finally(() => { loading.hidden = true; });
}
