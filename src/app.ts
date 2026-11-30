import type flatpickr from 'flatpickr';
import { calendarAssets, main, mobileMenuIsOpen, studyRequest } from './shell.js';

declare global {
    interface Window {
        flatpickr?: typeof flatpickr;
    }
}

type Kind = 'test' | 'other' | 'photo' | 'season';
type Mode = 'test' | 'other' | 'mock' | 'photo' | 'photoTimed' | 'season' | 'seasonAll' | 'review';
type View = 'kezdolap' | 'utiterve' | 'gyakorlas' | 'anyagok' | 'szobeli' | 'haladas' | 'forrasok' | 'kor' | 'eredmeny' | 'not-found';
type QuestionState = 'practice' | 'source' | 'key' | 'options';
type BankFilter = 'all' | 'unanswered' | 'inventory' | 'key';
type UnscoredQuestion = {
    id: string; prompt: string; options: string[]; origin: string;
    keyRowAtPosition?: { number: number; text: string };
};
type Source = { label: string; url: string };
type Lesson = { title: string; points: string[]; recall: string; links: Source[] };
type OralNote = [question: string, answer: string, sources: string[]];
type OralStudy = {
    sources: Record<string, Source>;
    answers: Record<string, OralNote>;
    tickets: Record<number, Record<number, string[]>>;
    titles: Record<number, [string, string, string, string, string]>;
    partial: Record<number, Record<number, string>>;
};
type Card = {
    id: string; kind: Kind; prompt: string; answer: string; lesson: string; origin: string;
    options?: string[]; photo?: number; category?: string; largeGroup?: string | null;
    ageGroup?: string | null; photoDetail?: string | null; note?: string | null;
    seasonSource?: Source | null;
};
type ModeInfo = { name: string; kind: Kind | null; size: number; seconds?: number; each?: number; target?: number };
type Entry = {
    card?: Card;
    id: string; answer: string; ok: boolean; ageAnswer?: string; ageOk?: boolean;
    seasonRuleAnswer?: string; seasonRuleOk?: boolean;
};
type WrittenPool = { size: number; matchedKeys: number; ownQuestions?: number; topic?: string };
type History = { mode: Mode; id: string; completed_at: string; correct: number; total: number; xp: number; writtenPool?: WrittenPool };
type Result = Omit<History, 'completed_at'> & { items: Entry[] };
type OralCheck = (boolean | null)[];
type OralCheckDraft = Partial<Record<number, boolean | null>>;
type Progress = {
    xp: number; streak: number; today: number; total: number; seen: string[]; seenAge: string[]; review: string[]; reviewAge: string[];
    activityDay: string; streakThrough: string | null;
    bestMock: number; bestSeason: number; bestSeasonChecked: number | null; bestPhoto: number; history: History[];
    confirmedSeasonRules?: string[];
    latestPhotoTimed?: Pick<Result, 'id' | 'correct' | 'total' | 'items'> | null;
    oral: number[]; oralChecks: Partial<Record<number, OralCheck>>;
};
type Draft = {
    id: string; mode: Mode; ids: string[]; index: number; answers: Record<string, string>;
    deadline: number; complete: boolean; ageAnswers?: Record<string, string>; seasonRuleAnswers?: Record<string, string>;
    writtenPool?: WrittenPool;
    topicLesson?: string;
};
type DraftStore = { active: Mode | null; rounds: Partial<Record<Mode, Draft>> };
type Bootstrap = {
    examAt: string | null; studyStartsOn: string; studyEndOn: string; sampleCatalogue: boolean;
    timeZone: string;
    checkedOn: string; photoCheckedOn: string; seasonCheckedOn: string; seasonVersion: string;
    seasonSources: { annex: Source; weekend: Source & { note: string } };
    theoryVersion: string; oralPreparationMinutes: number;
    photoExamMix: Record<'trophy' | 'tarvad' | 'small' | 'protected' | 'strict', number>;
    lessons: Record<string, Lesson>; cards: Card[];
    photoGameAliases: string[];
    photoAliases: Record<string, string[]>;
    photoNotes: Record<string, string>;
    modes: Record<Mode, ModeInfo>; progress: Progress;
    oralTopics: Record<number, string[]>;
    oralStudy: OralStudy;
    writtenNotes: Record<string, string>;
    writtenKeyNotices: Record<string, string>;
    ungradedQuestions: UnscoredQuestion[];
    ungradedNotes?: Record<string, string>;
    sourceInferredAnswers?: Record<string, string>;
    milestones: { until: string; dates: string; title: string; tasks: string[] }[];
    links: (Source & { group: string; detail: string })[];
    audit: {
        bankQuestions: number; matchedKeys: number; numberedPhotos: number; missingPhotos: number[]; skippedPhotoNumbers: number[];
        missingKeys: number[]; duplicateKeys: number[]; extraKeys: number[]; conflictingKeys: number[];
        questionStates: Record<number, QuestionState>;
    };
};
type Reply<T> = { result: T; progress: Progress };

const data = await studyRequest as Bootstrap;
const homeHero = main.querySelector<HTMLElement>('#home-hero')!;
const homePrimary = homeHero.querySelector<HTMLAnchorElement>('#home-primary')!;
const homeContent = document.createElement('div');
const cards = new Map(data.cards.map(card => [card.id, card]));
const ungradedQuestions = new Map(data.ungradedQuestions.map(question => [question.id, question]));
const bankSource = data.links.find(link => link.label === 'Kérdésbank és állatfotók')!;
const optionLetters = 'abc';
const numberFormatter = new Intl.NumberFormat('hu-HU', { useGrouping: false, maximumFractionDigits: 20 });
const formatNumber = (value: number): string => numberFormatter.format(value)
    .replace(/\d+(?=,|$)/u, integer => integer.replace(/(\d)(?=(?:\d{3})+$)/gu, '$1\u00a0'));
const formatRatio = (count: number, total: number): string => `${formatNumber(count)}/${formatNumber(total)}`;
const formatOrigin = (origin: string): string => origin.replace(/( · )(\d+)(?=\. (?:kérdés|fotó)$)/u,
    (_, separator: string, ordinal: string) => separator + formatNumber(Number(ordinal)));
const chamberCards = data.cards.filter(card => card.kind === 'test');
const testCards = data.cards.filter(card => card.kind === 'test'
    || (card.kind === 'other' && (!card.id.startsWith('other-q-') || cards.get(card.id.slice(6))?.kind !== 'test')));
const ownCount = testCards.length - chamberCards.length;
const testIds = new Set(testCards.map(card => card.id));
const matchesKind = (card: Card, kind: Kind | null): boolean =>
    kind === 'test' ? testIds.has(card.id) : kind === null || card.kind === kind;
const testCountLabel = `${formatNumber(testCards.length)} pontozható kérdés${ownCount
    ? ` · ${formatNumber(chamberCards.length)} kamarai és ${formatNumber(ownCount)} saját kiegészítő kérdés` : ''}`;
const photoCards = data.cards.filter(card => card.kind === 'photo');
const photoAgeCount = photoCards.filter(card => card.ageGroup).length;
const photoCategories = {
    large: 'Nagyvad', small: 'Apróvad', protected: 'Védett faj',
    strict: 'Fokozottan védett faj', community: 'Közösségi jelentőségű faj',
};
const expectedPhotoCount = photoCards.length + data.audit.missingPhotos.length;
const photoNumberLimit = expectedPhotoCount + data.audit.skippedPhotoNumbers.length;
const photoFilterLabels = {
    all: 'Összes sorszám',
    unanswered: 'Fajnév még hátra',
    age: 'Korcsoport még hátra',
    review: 'Ismétlendő képek',
} as const;
type PhotoFilter = keyof typeof photoFilterLabels;
const { photoExamMix, oralPreparationMinutes } = data;
const seasonCards = data.cards.filter(card => card.kind === 'season');
const oralTickets = Object.keys(data.oralStudy.tickets).map(Number);
const oralParts = [1, 2, 3, 4, 5];
const oralCoverageByTicket = new Map(oralTickets.map(number => {
    const notes = oralParts.filter(part => data.oralStudy.tickets[number][part]?.length);
    const partial = notes.filter(part => data.oralStudy.partial[number]?.[part]).length;
    return [number, { notes: notes.length, partial }];
}));
const oralCoverageCounts = [...oralCoverageByTicket.values()];
const oralNoteTotal = oralCoverageCounts.reduce((sum, count) => sum + count.notes, 0);
const oralNotesForEveryPart = oralCoverageCounts.filter(count => count.notes === oralParts.length).length;
const partialOralCount = oralCoverageCounts.reduce((sum, count) => sum + count.partial, 0);
const oralWithoutGaps = oralCoverageCounts.filter(count => count.notes - count.partial === oralParts.length).length;
const oralPartTotal = oralTickets.length * oralParts.length;
const oralCoverage = `${formatRatio(oralNoteTotal, oralPartTotal)} alkérdéshez van jegyzet`;
const testTopics = new Map<string, number>();
for (const card of testCards) testTopics.set(card.lesson, (testTopics.get(card.lesson) ?? 0) + 1);
const seasonPickers = new Map<HTMLInputElement, flatpickr.Instance>();
const dateKey = new Intl.DateTimeFormat('sv-SE', { timeZone: data.timeZone, dateStyle: 'short' });
const displayDate = new Intl.DateTimeFormat('hu-HU', { timeZone: data.timeZone, dateStyle: 'medium', timeStyle: 'short' });
const views: View[] = ['kezdolap', 'utiterve', 'gyakorlas', 'anyagok', 'szobeli', 'haladas', 'forrasok', 'kor', 'eredmeny'];
const storagePrefix = 'vadaszvizsga-';
const dailyGoal = 3;
const progressChangeKey = `${storagePrefix}progress-change`;
const progressViews = new Set<View>(['kezdolap', 'utiterve', 'haladas', 'anyagok', 'szobeli', 'eredmeny']);
let progress = data.progress;
let progressNeedsRefresh = false;
let progressRevision = 0;
let progressReadInFlight: number | null = null;
let result: Result | null = null;
const savingRounds = new Set<string>();
const failedRounds = new Set<string>();
const roundSaveError = 'A mentés megszakadt. A köröd megmaradt és újra elküldhető.';
type OralDraw = { number: number; deadline: number };
type OralSession = { number: number; draw?: OralDraw | null; deadline?: number };
let oralNumber = 1;
let oralCoverageFilter: 'all' | 'complete' | 'incomplete' = 'all';
let oralDraw: OralDraw | null = null;
let announcedOralExpiry: OralDraw | null = null;
const oralSessionKey = `${storagePrefix}oral-session`;
const oralCheckDrafts = new Map<number, OralCheckDraft | null>();
const oralChecksSaving = new Set<number>();
const oralCheckDraftKey = (number: number): string => `${storagePrefix}oral-check-${number}`;

const readOralCheckDraft = (number: number): OralCheckDraft | null => {
    if (oralCheckDrafts.has(number)) return oralCheckDrafts.get(number) ?? null;
    let draft: OralCheckDraft | null = null;
    try {
        const saved: unknown = JSON.parse(sessionStorage.getItem(oralCheckDraftKey(number)) ?? 'null');
        const entries = Array.isArray(saved)
            ? (saved.length === oralParts.length ? oralParts.map(part => [String(part), saved[part - 1]]) : [])
            : saved && typeof saved === 'object' ? Object.entries(saved) : [];
        if (entries.length && entries.every(([part, value]) => /^[1-5]$/.test(part)
            && (value === null || typeof value === 'boolean'))) draft = Object.fromEntries(entries);
    } catch {
        // The form remains usable with storage disabled.
    }
    oralCheckDrafts.set(number, draft);
    return draft;
};

const writeOralCheckDraft = (number: number, checks: OralCheckDraft | null): void => {
    oralCheckDrafts.set(number, checks);
    try {
        if (checks) sessionStorage.setItem(oralCheckDraftKey(number), JSON.stringify(checks));
        else sessionStorage.removeItem(oralCheckDraftKey(number));
    } catch {
        // The current tab keeps the changes in memory.
    }
};

const oralCheckValues = (number: number): OralCheck => {
    const saved = progress.oralChecks?.[number];
    const draft = readOralCheckDraft(number);
    return oralParts.map(part => {
        const check = draft?.[part];
        return check === undefined ? saved?.[part - 1] ?? null : check;
    });
};

try {
    const saved = JSON.parse(sessionStorage.getItem(oralSessionKey) ?? 'null') as OralSession | null;
    if (saved && oralTickets.includes(saved.number)) {
        oralNumber = saved.number;
        const draw = saved.draw ?? { number: saved.number, deadline: saved.deadline ?? 0 };
        if (oralTickets.includes(draw.number) && Number.isSafeInteger(draw.deadline) && draw.deadline > 0) oralDraw = draw;
    }
} catch {
    // Private browsing can disable storage.
}
const selectOral = (number: number, deadline = 0): void => {
    clearRecording();
    oralNumber = number;
    if (deadline) oralDraw = { number, deadline };
    try {
        sessionStorage.setItem(oralSessionKey, JSON.stringify({ number, draw: oralDraw }));
    } catch {
        // The ticket remains usable in memory.
    }
};
let recording: MediaRecorder | null = null;
let recordingRequest: object | null = null;
let oralAudio = '';
let oralAudioError = '';
let photoNumber: number | null = photoCards[0]?.photo ?? null;
let photoFilter: PhotoFilter = 'all';
let bankFilter: BankFilter = 'all';
let bankPage = 0;
let bankQuestion: number | null = null;
const bankPageSize = 100;
const seasonRuleLimit = 400;

const asksPhotoAge = (round: Draft, id: string): boolean =>
    Boolean(round.ageAnswers && cards.get(id)?.ageGroup
        && (round.mode === 'photoTimed' || Object.hasOwn(round.ageAnswers, id)));

const draftTopicLesson = (round: Draft): string | undefined => {
    if (round.mode !== 'test') return undefined;
    if (typeof round.topicLesson === 'string' && Object.hasOwn(data.lessons, round.topicLesson)) return round.topicLesson;
    const title = round.writtenPool?.topic;
    if (!title) return undefined;
    return Object.keys(data.lessons).find(lesson => data.lessons[lesson].title === title);
};

const restoreDraft = (value: Draft | undefined): Draft | undefined => {
    if (!value || !Object.hasOwn(data.modes, value.mode) || !Array.isArray(value.ids)
        || !Number.isInteger(value.index) || value.index < 0 || value.index >= value.ids.length
        || typeof value.id !== 'string' || !/^[0-9a-f-]{36}$/.test(value.id)
        || !Number.isSafeInteger(value.deadline) || value.deadline < 0 || typeof value.complete !== 'boolean'
        || !value.answers || typeof value.answers !== 'object' || Array.isArray(value.answers)
        || Object.values(value.answers).some(answer => typeof answer !== 'string')) return undefined;
    const originalIds = value.ids;
    if (value.ageAnswers !== undefined && (!value.ageAnswers || typeof value.ageAnswers !== 'object'
        || Array.isArray(value.ageAnswers) || (value.mode !== 'photoTimed' && value.mode !== 'review')
        || Object.entries(value.ageAnswers).some(([id, age]) => !originalIds.includes(id)
            || (cards.has(id) && !cards.get(id)?.ageGroup)
            || !['', 'Fiatal', 'Középkorú', 'Öreg'].includes(age)))) return undefined;
    if (value.seasonRuleAnswers !== undefined && (!value.seasonRuleAnswers || typeof value.seasonRuleAnswers !== 'object'
        || Array.isArray(value.seasonRuleAnswers) || Object.entries(value.seasonRuleAnswers).some(([id, rule]) =>
            !originalIds.includes(id) || (cards.has(id) && cards.get(id)?.kind !== 'season')
            || typeof rule !== 'string' || rule.length > seasonRuleLimit))) return undefined;
    const { kind, size, seconds, each } = data.modes[value.mode];
    const shortTest = value.mode === 'test' && value.ids.length < size;
    if (value.ids.length > size || (kind !== null && kind !== 'other' && !shortTest && value.ids.length !== size)
        || value.ids.some(id => typeof id !== 'string') || new Set(value.ids).size !== value.ids.length
        || (seconds && !value.deadline)) return undefined;
    const pool = value.writtenPool;
    const ownQuestions = pool?.ownQuestions ?? 0;
    if (pool !== undefined && (!pool || kind !== 'test'
        || !Number.isSafeInteger(pool.size) || pool.size < value.ids.length
        || !Number.isSafeInteger(ownQuestions) || ownQuestions < 0 || ownQuestions > pool.size
        || !Number.isSafeInteger(pool.matchedKeys) || pool.matchedKeys < pool.size - ownQuestions
        || (pool.topic !== undefined && (value.mode !== 'test' || typeof pool.topic !== 'string' || !pool.topic.trim())))) {
        delete value.writtenPool;
    }
    const shortTopicTest = shortTest && Boolean(value.writtenPool?.topic);
    if (shortTest && (value.writtenPool?.size !== value.ids.length
        || (!shortTopicTest && value.writtenPool.ownQuestions === undefined))) return undefined;
    if (value.ids.some(id => {
        const card = cards.get(id);
        return card && !matchesKind(card, kind);
    })) return undefined;
    const shortTopicLesson = shortTopicTest ? value.ids.map(id => cards.get(id)?.lesson).find(Boolean) : undefined;
    if (shortTopicTest && (!shortTopicLesson
        || value.ids.some(id => cards.has(id) && cards.get(id)?.lesson !== shortTopicLesson))) return undefined;
    for (const [id, answer] of Object.entries(value.answers)) {
        const options = cards.get(id)?.options;
        if (options && !options.includes(answer)) {
            const original = options.find(option => option.replaceAll('\n', '') === answer);
            if (original !== undefined) value.answers[id] = original;
        }
    }
    const missing = value.ids.findIndex(id => !cards.has(id));
    if (missing >= 0) {
        const existing = new Set(value.ids);
        const fallbackIds = new Set(progress.review);
        const replacement = data.cards.filter(card => !existing.has(card.id)
            && (kind === null ? fallbackIds.has(card.id) : matchesKind(card, kind)));
        const topicLesson = shortTopicLesson ?? draftTopicLesson(value);
        const fromTopic = topicLesson ? replacement.filter(card => card.lesson === topicLesson) : [];
        const missingCount = value.ids.filter(id => !cards.has(id)).length;
        const keepTopic = fromTopic.length >= missingCount;
        if (shortTopicTest && !keepTopic) return undefined;
        const candidates = keepTopic ? fromTopic : replacement;
        const ids = value.ids.map(id => cards.has(id) ? id : candidates.shift()?.id ?? '');
        if (ids.includes('')) return undefined;
        const answers = Object.fromEntries(Object.entries(value.answers).filter(([id]) => existing.has(id) && cards.has(id)));
        value = { ...value, ids, answers, index: Math.min(value.index, missing), complete: false };
        if (keepTopic && topicLesson) value.topicLesson = topicLesson;
        else delete value.topicLesson;
        if (!shortTest) delete value.writtenPool;
        if (value.ageAnswers) {
            value.ageAnswers = Object.fromEntries(Object.entries(value.ageAnswers).filter(([id]) => ids.includes(id)));
        }
        if (value.seasonRuleAnswers) {
            value.seasonRuleAnswers = Object.fromEntries(Object.entries(value.seasonRuleAnswers).filter(([id]) => ids.includes(id)));
        }
        if (each) value.deadline = 0;
    }
    // Earlier photo rounds saved the timed answer before advancing the index.
    if (!value.complete && each) {
        while (Object.hasOwn(value.answers, value.ids[value.index])) {
            if (value.index === value.ids.length - 1) {
                value.complete = true;
                break;
            }
            value.index++;
            value.deadline = 0;
        }
    }
    return value;
};

const roundKey = (mode: Mode): string => `${storagePrefix}round-${mode}`;
const activeKey = `${storagePrefix}active-mode`;
const modeNames = Object.keys(data.modes) as Mode[];

const readStoredRound = (key: string): Draft | undefined => {
    try {
        return restoreDraft(JSON.parse(localStorage.getItem(key) ?? 'null'));
    } catch {
        return undefined;
    }
};

const readDrafts = (): DraftStore => {
    const store: DraftStore = { active: null, rounds: {} };
    try {
        for (const mode of modeNames) {
            const saved = readStoredRound(roundKey(mode));
            if (saved?.mode === mode) store.rounds[mode] = saved;
        }
        const preferred = sessionStorage.getItem(activeKey) ?? localStorage.getItem(activeKey);
        store.active = modeNames.find(mode => mode === preferred && store.rounds[mode])
            ?? modeNames.find(mode => store.rounds[mode]) ?? null;
        if (store.active) sessionStorage.setItem(activeKey, store.active);
    } catch {
        // Any successfully read rounds remain available.
    }
    return store;
};
const draftStore = readDrafts();
let draft = draftStore.active ? draftStore.rounds[draftStore.active] ?? null : null;
const quizFormKey = (id: string): string => `${storagePrefix}form-${id}`;

const clearQuizForm = (id: string): void => {
    try {
        sessionStorage.removeItem(quizFormKey(id));
    } catch {
        // Unsubmitted form state is optional.
    }
};

const storeRound = (round: Draft): void => {
    draftStore.rounds[round.mode] = round;
    try {
        localStorage.setItem(roundKey(round.mode), JSON.stringify(round));
    } catch {
        // The current tab still has the round in memory.
    }
};

const rememberActiveMode = (mode: Mode): void => {
    try {
        sessionStorage.setItem(activeKey, mode);
        localStorage.setItem(activeKey, mode);
    } catch {
        // Current-tab practice still works with storage disabled.
    }
};

const persist = (): void => {
    if (!draft) return;
    storeRound(draft);
    rememberActiveMode(draft.mode);
};

const removeDraft = (mode: Mode, id: string): void => {
    clearQuizForm(id);
    failedRounds.delete(id);
    if (draftStore.rounds[mode]?.id === id) delete draftStore.rounds[mode];
    if (draft?.id === id) draft = null;
    try {
        if (readStoredRound(roundKey(mode))?.id === id) localStorage.removeItem(roundKey(mode));
        if (sessionStorage.getItem(activeKey) === mode) sessionStorage.removeItem(activeKey);
    } catch {
        // The in-memory draft was already removed.
    }
};

const escape = (value: string): string => value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]!);

const newTabNotice = '<span class="visually-hidden"> (új lapon nyílik meg)</span>';

const source = ({ label, url, detail }: Source & { detail?: string }): string =>
    `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer nofollow">${escape(label)}${newTabNotice}
        ${detail ? `<small>${escape(detail)}</small>` : ''}</a>`;

const sources = (links: Source[]): string => `<div class="source-links">${links.map(source).join('')}</div>`;
const list = (items: string[]): string => `<ul class="list">${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;

const materialReference = (): { kind: 'kerdes' | 'foto'; number: number } | null => {
    const match = /^#anyagok\/(kerdes|foto)\/([1-9]\d{0,3})$/.exec(location.hash);
    if (!match) return null;
    const kind = match[1] === 'kerdes' ? 'kerdes' : 'foto';
    const number = Number(match[2]);
    const limit = kind === 'kerdes' ? data.audit.bankQuestions : photoNumberLimit;
    return number <= limit ? { kind, number } : null;
};

const route = (): View => {
    if (location.hash.startsWith('#eredmeny/')) return 'eredmeny';
    if (location.hash.startsWith('#anyagok/')) return 'anyagok';
    if (location.hash.startsWith('#szobeli/')) return 'szobeli';
    const hash = location.hash.slice(1) as View;
    if (!location.hash || location.hash === '#main') return 'kezdolap';
    return views.includes(hash) ? hash : 'not-found';
};
const oralReference = (): { number: number; part: number | null } | null => {
    const match = /^#szobeli\/([1-9]\d?)(?:\/([1-5]))?$/.exec(location.hash);
    if (!match || !oralTickets.includes(Number(match[1]))) return null;
    return { number: Number(match[1]), part: match[2] ? Number(match[2]) : null };
};
const go = (view: View): void => {
    if (route() === view) render();
    else location.hash = view;
};
const head = (title: string, description: string): string =>
    `<div class="page-head"><h1>${escape(title)}</h1><p>${escape(description)}</p></div>`;
const button = (action: string, text: string, style = ''): string =>
    `<button type="button" class="button ${style}" data-action="${escape(action)}">${escape(text)}</button>`;
const tile = (icon: string, title: string, text: string, mode: Mode): string => `
    <button type="button" class="tile tile-button" data-action="start-${mode}">
    <span class="tile-icon" aria-hidden="true">${icon}</span>
    <span class="tile-title">${escape(title)}</span><span class="tile-text">${escape(text)}</span></button>`;

const stat = (value: string, label: string): string =>
    `<div class="stat"><strong>${escape(value)}</strong><small>${escape(label)}</small></div>`;

const daysBetween = (first: string, last: string): number =>
    (Date.parse(last) - Date.parse(first)) / 86_400_000;

const dailyContent = (today: string): string => {
    const completed = progress.activityDay === today ? progress.today : 0;
    const daysSincePractice = progress.streakThrough ? daysBetween(progress.streakThrough, today) : Infinity;
    const streak = daysSincePractice === 0 || daysSincePractice === 1 ? progress.streak : 0;
    return `<h2>Napi cél</h2>
    <p>${completed >= dailyGoal ? 'Mai cél teljesítve.' : 'Teljesíts három gyakorlókört legalább egy-egy válasszal.'}</p>
    <progress max="${dailyGoal}" value="${Math.min(dailyGoal, completed)}" aria-label="Napi cél"></progress>
    <div class="stat-list">${stat(formatRatio(completed, dailyGoal), 'mai kör')}
        ${stat(`${formatNumber(streak)} nap`, 'sorozat')}${stat(`${formatNumber(progress.xp)} XP`, 'gyűjtött pont')}</div>`;
};

const daily = (): string => {
    const today = dateKey.format(Date.now());
    return `<div class="panel" id="daily-goal" data-day="${today}">${dailyContent(today)}</div>`;
};

const currentMilestone = (today: string): number => today < data.studyStartsOn
    ? -1 : data.milestones.findIndex(milestone => today <= milestone.until);
const examDay = data.studyEndOn;
const plannedStudyDays = daysBetween(data.studyStartsOn, examDay);
const examTimestamp = data.examAt === null ? null : Date.parse(data.examAt);
type StudyWindow = { days: number; open: boolean };

const studyWindow = (today: string, now: number): StudyWindow => {
    if (examTimestamp === null) {
        const days = Math.max(0, daysBetween(today, examDay));
        return { days, open: days > 0 };
    }
    const seconds = Math.max(0, Math.ceil((examTimestamp - now) / 1000));
    return { days: Math.floor(seconds / 86_400), open: seconds > 0 };
};

const roadmapTitle = ({ days, open }: StudyWindow): string => {
    if (days > 0) return `${formatNumber(days)} napos útiterv`;
    return open ? 'Útiterv · Kevesebb mint 1 nap van hátra' : 'Útiterv';
};

const studyStartLabel = new Intl.DateTimeFormat('hu-HU', { month: 'long', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(data.studyStartsOn));

const studyStatus = (today: string, current: number): string => {
    if (today < data.studyStartsOn) return `Az első felkészülési nap ${studyStartLabel}`;
    if (current < 0) return 'Tekintsd át a korábban hibás kérdéseket.';
    const day = daysBetween(data.studyStartsOn, today) + 1;
    return `${formatNumber(day)}. felkészülési nap · ${data.milestones[current].title}`;
};

const studyStatusLine = (today: string, current = currentMilestone(today)): string =>
    `<p id="study-status" data-day="${today}">${escape(studyStatus(today, current))}</p>`;

const home = (): string => `
    <div class="section-head"><h2>Gyakorlás</h2><a href="#gyakorlas">Összes gyakorló</a></div>
    <div class="card-grid">
        ${tile('◫', data.sampleCatalogue ? 'Rövid mintateszt' : 'Írásbeli teszt', `${testCountLabel}.`, 'test')}
        ${data.sampleCatalogue ? '' : tile('◉', 'Fajfelismerés', `${formatNumber(photoCards.length)} kamarai állatfotó.`, 'photo')}
        ${tile('◷', 'Vadászati idények', `${formatNumber(seasonCards.length)} idénybejegyzés. Jelöld be a határnapokat a naptárban.`, 'season')}
    </div>
    <div class="split">${daily()}<div class="panel"><h2>Aktuális mérföldkő</h2>
        ${studyStatusLine(dateKey.format(Date.now()))}
        <div class="source-links"><a href="#utiterve">Mérföldkövek</a>
        <a href="#szobeli">Szóbeli vázlatok</a></div></div></div>`;

type CoverageKind = Exclude<Kind, 'other'>;

const answeredByKind = (): Record<CoverageKind, number> => {
    const answered = { test: 0, photo: 0, season: 0 };
    for (const id of progress.seen) {
        const kind = cards.get(id)?.kind;
        if (testIds.has(id)) answered.test++;
        else if (kind === 'photo' || kind === 'season') answered[kind]++;
    }
    return answered;
};

const oralReadiness = (): string => {
    const completedOral = oralTickets.filter(number =>
        oralParts.every(part => progress.oralChecks?.[number]?.[part - 1] === true)).length;
    return `${formatNumber(completedOral)} tételnél jelölted mind az öt alkérdést helyesnek.`;
};

const readiness = (answered = answeredByKind()): string => `
    <div class="rules-grid">
        <div class="tile"><strong>${formatNumber(progress.bestMock)}/50</strong><h3>Írásbeli részpróba</h3><p>Cél 40/50 az app kérdéseiből.</p>
            <p>${formatNumber(answered.test)} / ${formatNumber(testCards.length)} kipróbált írásbeli kérdés</p>
            <p>${escape(testCountLabel)}.</p>
            <p><a href="#anyagok">Kérdésbank állapota</a></p></div>
        <div class="tile"><strong>${formatNumber(progress.bestSeason)}/10</strong><h3>Idények</h3><p>Legjobb alapidény-pontszám.</p>
            <p>${typeof progress.bestSeasonChecked === 'number'
                ? `A jogi válasszal együtt ${formatRatio(progress.bestSeasonChecked, 10)} a legjobb önellenőrzött eredményed. Cél 9/10.`
                : 'A jogi válaszokat az eredménynél ellenőrizheted.'}</p>
            <p>${formatNumber(answered.season)} / ${formatNumber(seasonCards.length)} megválaszolt idénybejegyzés</p>
            <p>${formatNumber(progress.confirmedSeasonRules?.length ?? 0)} / ${formatNumber(seasonCards.length)} helyesnek jelölt jogi válasz</p></div>
        <div class="tile" id="photo-readiness"><strong>${formatNumber(progress.bestPhoto)}/15</strong><h3>Fajfelismerés</h3>
            <p>Legjobb fajpont az időzített próbán.</p>
            ${latestPhotoSummary(progress.latestPhotoTimed)}
            <p>${formatNumber(answered.photo)} / ${formatNumber(photoCards.length)} megválaszolt fajfotó</p>
            <p>${formatNumber(progress.seenAge?.length ?? 0)} / ${formatNumber(photoAgeCount)} képhez adtál korcsoportválaszt</p>
            <p>${formatNumber(photoCards.length)} / ${formatNumber(expectedPhotoCount)} kamarai fotó elérhető.</p>
            ${data.audit.missingPhotos.length ? `<p>Hiányzó fotók · ${data.audit.missingPhotos.map(number =>
                `<a href="#anyagok/foto/${number}" aria-label="${formatNumber(number)}. hiányzó fotó adatlapja">${formatNumber(number)}.</a>`).join(' ')}</p>` : ''}</div>
        <div class="tile"><strong>${formatRatio(progress.oral.length, oralTickets.length)}</strong><h3>Átnézett szóbeli jegyzet</h3>
            <p id="oral-readiness">${oralReadiness()}</p>
            <p>${formatNumber(oralNoteTotal - partialOralCount)} / ${formatNumber(oralPartTotal)} alkérdéshez van hiányjelzés nélküli vázlat.</p>
            <p>${formatNumber(partialOralCount)} részleges, ${formatNumber(oralPartTotal - oralNoteTotal)} jegyzet nélküli alkérdés.</p>
            <p><a href="#szobeli">Szóbeli vázlatok</a></p></div>
    </div>`;

type CoverageItem = [label: string, completed: number, total: number];

const coverageItems = (answered: Record<CoverageKind, number>): CoverageItem[] => [
    ['Írásbeli kérdések', answered.test, testCards.length],
    ['Fajfotók', answered.photo, photoCards.length],
    ['Korcsoportos képek', progress.seenAge?.length ?? 0, photoAgeCount],
    ['Alapidény-bejegyzések', answered.season, seasonCards.length],
    ['Idényjogi önellenőrzések', progress.confirmedSeasonRules?.length ?? 0, seasonCards.length],
    ['Szóbeli tételek', progress.oral.length, oralTickets.length],
];

const coveragePlan = ({ days, open }: StudyWindow, coverage: CoverageItem[]): string => {
    if (!open) return '';
    const practiceDays = Math.max(1, days);

    return `<section class="panel" id="coverage-plan"><h2>Napi ütem az elérhető anyaghoz</h2>
        <p>A napi cél 10% ráhagyással felfelé kerekítve.</p>
        ${list(coverage.map(([label, completed, total]) => {
            const remaining = Math.max(0, total - completed);
            const target = Math.min(remaining, Math.ceil(110 * remaining / (100 * practiceDays)));
            return `${label} · ${formatNumber(remaining)} maradt · naponta ${formatNumber(target)}`;
        }))}
        <p>A fajfotó és a hozzá tartozó korcsoport egy körben is megválaszolható.</p></section>`;
};

const milestoneTargetLabel = (active: boolean): string =>
    active ? 'Eddigi haladás és a szakasz végi cél' : 'Lefedettségi cél a szakasz végére';

const milestoneTargetList = (until: string, active: boolean, coverage: CoverageItem[]): string => {
    const days = daysBetween(data.studyStartsOn, until) + 1;
    return list(coverage.map(([label, completed, total]) => {
        const target = Math.ceil(total * days / plannedStudyDays);
        if (!active) return `${label} · ${formatNumber(target)}`;
        return `${label} · ${formatNumber(completed)} / ${formatNumber(target)}${completed >= target ? ' · cél elérve' : ''}`;
    }));
};

const milestoneTargets = (until: string, active: boolean, coverage: CoverageItem[]): string =>
    `<details class="milestone-targets"${active ? ' open' : ''}>
        <summary>${milestoneTargetLabel(active)}</summary>
        ${milestoneTargetList(until, active, coverage)}</details>`;

const roadmap = (): string => {
    const now = Date.now();
    const today = dateKey.format(now);
    const remaining = studyWindow(today, now);
    const current = currentMilestone(today);
    const answered = answeredByKind();
    const coverage = coverageItems(answered);
    return `<div class="page-head"><h1 id="roadmap-title">${roadmapTitle(remaining)}</h1>${studyStatusLine(today, current)}</div>` +
        readiness(answered) + `<div id="study-coverage">${coveragePlan(remaining, coverage)}</div>` +
        `<div class="section-head"><h2>Mikor hol tarts?</h2></div><div class="stack">${data.milestones.map((stage, index) => `
            <section class="panel road-card${index === current ? ' active' : ''}"${index === current ? ' aria-current="step"' : ''}>
                <span class="dates">${escape(stage.dates)}</span>
                <div><h2>${escape(stage.title)}</h2>${list(stage.tasks)}
                    ${milestoneTargets(stage.until, index === current, coverage)}</div>
            </section>`).join('')}</div>
            <div class="section-head"><h2>A képes vizsga pontozása</h2></div>
            <div class="panel"><p>Mind a 8 nagyvadfotón és a 4 apróvadfotón helyes fajnév kell. A három védett vagy fokozottan védett képből legalább kettő kell, a fokozottan védett fajt hibátlanul kell azonosítani. Védett faj vadászhatóval való összetévesztése esetén a szóbeli megszakad. Az öt trófeás képből négyet kell helyesen minősíteni.</p>
            <p>A próba 15 fajnévre és az öt trófeás kép korcsoportjára ad külön pontszámot. Az elejthetőség szóbeli minősítése még a vizsgán vár rád.</p>
            <p class="note">A vizsgarendelet időállapota ${escape(data.theoryVersion)}</p>
            ${sources([{ label: 'Hivatalos vizsgaszabályzat', url: 'https://njt.jog.gov.hu/jogszabaly/2022-19-20-7R' }])}</div>`;
};

const refreshStudyDay = (now: number): void => {
    const status = main.querySelector<HTMLElement>('#study-status');
    const goal = main.querySelector<HTMLElement>('#daily-goal');
    if (!status && !goal) return;
    const today = dateKey.format(now);
    if (goal && goal.dataset.day !== today) {
        goal.dataset.day = today;
        goal.innerHTML = dailyContent(today);
    }
    const heading = main.querySelector<HTMLElement>('#roadmap-title');
    if (heading) {
        const remaining = studyWindow(today, now);
        const title = roadmapTitle(remaining);
        if (heading.textContent !== title) {
            heading.textContent = title;
            main.querySelector<HTMLElement>('#study-coverage')!.innerHTML = coveragePlan(remaining, coverageItems(answeredByKind()));
        }
    }
    if (!status || status.dataset.day === today) return;

    const current = currentMilestone(today);
    status.dataset.day = today;
    status.textContent = studyStatus(today, current);
    if (!heading) return;

    const coverage = coverageItems(answeredByKind());
    main.querySelectorAll<HTMLElement>('.road-card').forEach((step, index) => {
        const active = index === current;
        if (step.classList.contains('active') === active) return;
        step.classList.toggle('active', active);
        if (active) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');

        const targets = step.querySelector<HTMLDetailsElement>('.milestone-targets')!;
        targets.querySelector('summary')!.textContent = milestoneTargetLabel(active);
        targets.querySelector('ul')!.outerHTML = milestoneTargetList(data.milestones[index].until, active, coverage);
        if (active) targets.open = true;
    });
};

const writtenPoolDescription = (pool?: WrittenPool): string => {
    if (!pool) return 'Az indításkori kérdéskészlet ismeretlen.';
    const counts = `${formatNumber(pool.size)} kérdés${pool.ownQuestions ? ` · ${formatNumber(pool.size - pool.ownQuestions)} kamarai és ${formatNumber(pool.ownQuestions)} saját kiegészítő kérdés` : ''}`;
    if (pool.topic) return `Indításkori készlet a „${pool.topic}” témakörben · ${counts}.`;
    if (pool.ownQuestions !== undefined) return `Indításkori készlet · ${counts}.`;
    return `Indításkor ${formatNumber(pool.size)} / ${formatNumber(pool.matchedKeys)} kamarai kérdés volt gyakorolható.`;
};

const writtenPoolCaption = (pool?: WrittenPool): string => {
    if (!pool) return 'Ismeretlen indításkori készlet';
    if (pool.topic) return `${pool.topic} · ${formatNumber(pool.size)} kérdés`;
    if (pool.ownQuestions !== undefined) return `Indítási készlet · ${formatNumber(pool.size)} kérdés`;
    return `Indítási készlet · ${formatNumber(pool.size)} / ${formatNumber(pool.matchedKeys)}`;
};

const testTopicOptions = (): string => {
    const unanswered = new Map(testTopics);
    let allUnanswered = testCards.length;
    for (const id of new Set(progress.seen)) {
        const card = cards.get(id);
        if (!card || !testIds.has(id)) continue;
        unanswered.set(card.lesson, unanswered.get(card.lesson)! - 1);
        allUnanswered--;
    }
    return `<option value="">Vegyes kérdések · ${formatNumber(allUnanswered)} új / ${formatNumber(testCards.length)}</option>` +
        [...testTopics].map(([topic, total]) =>
            `<option value="${escape(topic)}">${escape(data.lessons[topic].title)} · ${formatNumber(unanswered.get(topic) ?? 0)} új / ${formatNumber(total)}</option>`
        ).join('');
};

const practice = (): string => {
    const descriptions: Record<Mode, string> = {
        test: 'Legfeljebb tíz kérdés a közös írásbeli készletből, azonnali visszajelzéssel. A kijelölt témakör minden kérdése azonos eséllyel kerülhet a körbe.',
        other: 'A korábban elkezdett saját kör innen folytatható.',
        mock: 'Ötven kérdés a közös írásbeli készletből, ötven perc alatt. A válaszaidat a beadásig javíthatod. Az idő nézetváltáskor is telik.',
        photo: 'Nyolc kép, saját tempóban. Írd be a faj nevét, majd nézd át a vázlatot.',
        photoTimed: '15 kép vizsgabontásban, képenként 20 másodperc. Csoportonként a megválaszolatlan képek kerülnek előre a sorsolásban. Az öt trófeás képen külön korcsoportpontot kapsz.',
        season: `Tíz faj alapidénye és a hozzájuk tartozó jogi feltételek a ${data.seasonVersion} időállapot szerint. A mentett eredménynél jelöld, melyik jogi válaszod helyes.`,
        seasonAll: `Mind a ${formatNumber(seasonCards.length)} faj-, ivar- és korcsoportbejegyzés egy folytatható körben. A jogi válaszokat a megoldásoknál értékelheted.`,
        review: `${formatNumber(progress.review.length)} feladat vár ismétlésre a legutóbb hibás válaszokból.`,
    };
    return head('Gyakorlás', 'Válassz egy rövid kört, vagy mérd fel magad vizsgaidőben.') +
        '<div class="actions practice-links"><a class="button quiet" href="#anyagok">Anyaglista megnyitása</a></div>' +
        `<div class="card-grid">${(Object.keys(data.modes) as Mode[]).map(mode => {
            const saved = draftStore.rounds[mode];
            const written = data.modes[mode].kind === 'test';
            if ((mode === 'other' && !saved) || (data.sampleCatalogue && data.modes[mode].kind === 'photo')
                || (mode === 'mock' && testCards.length < data.modes.mock.size && !saved)) return '';
            return `<section class="panel stack"><h2>${escape(data.modes[mode].name)}</h2>
            <p>${escape(descriptions[mode])}</p>
            ${written ? `<p class="note">${saved ? escape(writtenPoolDescription(saved.writtenPool))
                : `${escape(testCountLabel)}.`}</p>` : ''}
            ${mode === 'test' && !saved ? `<label class="practice-topic">Témakör <select class="field" id="test-topic">
                ${testTopicOptions()}
            </select></label>` : ''}
            <div class="actions">${!saved && mode === 'review' && progress.review.length === 0
                ? '<span class="note">A hibás feladatok itt jelennek meg.</span>'
                : button(`start-${mode}`, saved ? 'Folytatás' : 'Kezdés', 'secondary')}
            ${mode === 'test' && !saved ? button('test-unanswered', 'Új kérdések először', 'quiet') : ''}
            ${saved && !saved.complete ? button(`discard-${mode}`, 'Kör elvetése', 'quiet') : ''}</div></section>`;
        }).join('')}</div>`;
};

const lessonContent = (lesson: Lesson): string =>
    `${list(lesson.points)}<p class="note">${escape(lesson.recall)}</p>${sources(lesson.links)}`;
const oralNoteContent = ([, response, citations]: OralNote): string =>
    `<p>${escape(response)}</p>${sources(citations.map(id => data.oralStudy.sources[id]))}`;
const oralAnswer = (key: string): string => {
    const note = data.oralStudy.answers[key];
    return `<div class="oral-answer"><p class="oral-prompt">${escape(note[0])}</p>
        <details class="help"><summary>Mintaválasz megnyitása</summary>${oralNoteContent(note)}</details></div>`;
};

const oralRecordingControls = (): string => `
    <div class="actions">${recording ? button('oral-record-stop', 'Felvétel leállítása', 'secondary')
        : recordingRequest ? '<p role="status" tabindex="-1">Mikrofonengedélyre vár…</p>'
        : button('oral-record', oralAudio ? 'Új felvétel' : 'Felvétel indítása', 'secondary')}</div>
    ${oralAudioError ? `<p class="error" role="status">${escape(oralAudioError)}</p>` : ''}`;

const oralRecordingPlayer = (): string => oralAudio
    ? `<audio controls src="${escape(oralAudio)}" aria-label="Saját szóbeli válasz"></audio>` : '';

const oralRecording = (): string => {
    if (window.isSecureContext === false) {
        return '<p class="note">Hangfelvételhez HTTPS-kapcsolat kell. Ezen a számítógépen a helyi címen is működhet.</p>';
    }
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return '<p class="note">Ebben a böngészőben a hangfelvétel nem érhető el. A mintaválasz elolvasható.</p>';
    }
    return `<details class="oral-recorder" ${recording || recordingRequest || oralAudio || oralAudioError ? 'open' : ''}>
        <summary>Gyakorlás hangfelvétellel</summary>
        <p class="note">Rögzítsd a válaszod, majd hallgasd vissza és vesd össze a mintával. A felvétel ebben a nézetben marad.</p>
        <div id="oral-recording-controls">${oralRecordingControls()}</div>${oralRecordingPlayer()}</details>`;
};

const oralCheckSummary = (checks: OralCheck | undefined): string =>
    `Saját értékelés · ${formatRatio(checks?.filter(check => check === true).length ?? 0, oralParts.length)} helyes ·
    ${formatNumber(checks?.filter(check => check !== null).length ?? 0)} értékelt.`;

const oralCheckStatus = (number: number): string => {
    if (oralChecksSaving.has(number)) return 'Mentés…';
    const saved = oralCheckSummary(progress.oralChecks?.[number]);
    return readOralCheckDraft(number) ? `${saved} Van mentetlen módosítás.` : saved;
};

const oralReviewTickets = (): number[] => oralTickets.filter(number => progress.oralChecks?.[number]?.includes(false));
const oralReviewLabel = (count: number): string => `Ismétlendő tétel húzása (${formatNumber(count)}) · ${formatNumber(oralPreparationMinutes)} perc`;

const oralTicketLabel = (number: number): string => {
    const coverage = oralCoverageByTicket.get(number)!;
    const reviewed = progress.oral.includes(number) ? ', jegyzet átnézve' : '';
    return `${formatNumber(number)}. tétel, ${formatRatio(coverage.notes - coverage.partial, oralParts.length)} alkérdéshez van hiányjelzés nélküli vázlat${reviewed}`;
};

const oralTicketGrid = (): string => [...oralCoverageByTicket].filter(([, coverage]) => {
    const complete = coverage.notes - coverage.partial === oralParts.length;
    return oralCoverageFilter === 'all' || complete === (oralCoverageFilter === 'complete');
}).map(([number, coverage]) => {
    const done = progress.oral.includes(number);
    const ratio = formatRatio(coverage.notes - coverage.partial, oralParts.length);
    return `<button type="button" class="oral-number ${done ? 'done' : ''} ${number === oralNumber ? 'selected' : ''}"
        data-action="oral-${number}" aria-label="${oralTicketLabel(number)}"
        aria-pressed="${number === oralNumber}">${formatNumber(number)}<small>${ratio}</small></button>`;
}).join('');

const oralMarkLabel = (checked: boolean): string =>
    checked ? 'Jelölés visszavonása' : 'Átvettem az elérhető jegyzetet';

const oralGapIndex = (): string => {
    const gaps = oralTickets.flatMap(number => oralParts.filter(part =>
        !data.oralStudy.tickets[number][part]?.length || data.oralStudy.partial[number]?.[part]
    ).map(part => `<li><a href="#szobeli/${number}/${part}">${formatRatio(number, part)}. ${escape(data.oralStudy.titles[number][part - 1])}</a></li>`));
    return gaps.length ? `<details class="oral-index oral-gap-index">
        <summary>Alkérdések hiányjelzéssel (${formatNumber(gaps.length)})</summary><ul>${gaps.join('')}</ul></details>` : '';
};

const oral = (): string => {
    const official = data.links.find(link => link.label === 'Mind az 50 szóbeli tétel')!;
    const checked = progress.oral.includes(oralNumber);
    const ticket = data.oralStudy.tickets[oralNumber];
    const titles = data.oralStudy.titles[oralNumber];
    const coverage = oralCoverageByTicket.get(oralNumber)!;
    const checks = oralCheckValues(oralNumber);
    const reviewCount = oralReviewTickets().length;
    const oralWithGaps = oralTickets.length - oralWithoutGaps;
    return head('Szóbeli tételek', 'Mondd fel hangosan a választ, majd ellenőrizd a mintaválasz alapján és jelöld az állapotod.') +
        `<section class="panel"><h2>${oralCoverage}</h2>
            <p class="note">${formatRatio(oralNotesForEveryPart, oralTickets.length)} tételnél mind az öt alkérdéshez van jegyzet. A megjelölt részleges vázlatok száma: ${formatNumber(partialOralCount)}.</p>
            <p><span id="oral-mark-count">${formatNumber(progress.oral.length)}</span>/${formatNumber(oralTickets.length)} tétel elérhető jegyzete átnézve.</p>
            <progress id="oral-mark-progress" value="${progress.oral.length}" max="${oralTickets.length}" aria-label="Átnézett szóbeli jegyzetek"></progress>
            <div class="actions oral-actions">${button('oral-draw', `${oralDraw ? 'Új tétel húzása' : 'Véletlen tétel'} · ${formatNumber(oralPreparationMinutes)} perc`, 'secondary')}
                <button type="button" class="button secondary" data-action="oral-review-draw"${reviewCount ? '' : ' hidden'}>${oralReviewLabel(reviewCount)}</button>
                <output id="oral-clock" class="quiz-clock" role="timer" ${oralDraw ? '' : 'hidden'}
                    aria-label="Szóbeli felkészülési idő${oralDraw ? ` · ${formatNumber(oralDraw.number)}. tétel` : ''}"></output>
                <span id="oral-clock-status" class="visually-hidden" role="status"></span>
                ${oralDraw && oralDraw.number !== oralNumber ? button('oral-resume', `Vissza a húzott ${formatNumber(oralDraw.number)}. tételhez`, 'quiet') : ''}</div>
            <details class="oral-index"><summary>Tétel kiválasztása</summary>
            <label class="practice-topic">Vázlat állapota <select id="oral-coverage-filter" class="field">
                <option value="all"${oralCoverageFilter === 'all' ? ' selected' : ''}>Mind az ${formatNumber(oralTickets.length)} tétel</option>
                <option value="complete"${oralCoverageFilter === 'complete' ? ' selected' : ''}${oralWithoutGaps ? '' : ' disabled'}>Nincs jelzett hiány · ${formatNumber(oralWithoutGaps)}</option>
                <option value="incomplete"${oralCoverageFilter === 'incomplete' ? ' selected' : ''}${oralWithGaps ? '' : ' disabled'}>Van jelzett hiány · ${formatNumber(oralWithGaps)}</option>
            </select></label>
            <p class="note">A 4/5 azt jelenti, hogy öt alkérdésből négyhez van hiányjelzés nélküli vázlat.</p>
            <div class="oral-grid" id="oral-ticket-grid">${oralTicketGrid()}</div></details>
            ${oralGapIndex()}
            <section class="oral-detail" aria-labelledby="oral-title">
                <h3 id="oral-title" tabindex="-1">${formatNumber(oralNumber)}. tétel <span id="oral-mark-state"${checked ? '' : ' hidden'}>· jegyzet átnézve</span></h3>
                <p class="note">Az öt alkérdésből ${formatNumber(coverage.notes)} kapott jegyzetet.${coverage.partial ? ` ${formatNumber(coverage.partial)} alkérdés vázlata részleges.` : ''}</p>
                ${oralRecording()}
                <form id="oral-check-form" data-number="${oralNumber}">
                ${oralParts.map(number => {
                    const keys = ticket[number];
                    const partial = data.oralStudy.partial[oralNumber]?.[number];
                    const check = checks?.[number - 1];
                    return `<section class="oral-part"><h4 id="oral-part-${number}" tabindex="-1">${formatNumber(number)}. ${escape(titles[number - 1])}</h4>
                        ${partial ? `<p class="note">A vázlatból még hiányzik: ${escape(partial)}</p>` : ''}
                        ${keys?.length ? keys.map(oralAnswer).join('') : '<p class="note">Nincs helyi vázlat.</p>'}
                        <label>Saját értékelés
                            <select class="field" name="part-${number}" aria-label="${formatNumber(number)}. alkérdés saját értékelése">
                                <option value=""${check == null ? ' selected' : ''}>Még nincs értékelve</option>
                                <option value="true"${check === true ? ' selected' : ''}>Helyes és teljes</option>
                                <option value="false"${check === false ? ' selected' : ''}>Ismétlendő</option>
                            </select>
                        </label></section>`;
                }).join('')}
                <p class="note" id="oral-check-status" role="status">${oralCheckStatus(oralNumber)}</p>
                <button class="button secondary" type="submit"${oralChecksSaving.has(oralNumber) ? ' disabled' : ''}>Önellenőrzés mentése</button>
                </form>
                <div class="actions">${button('oral-mark', oralMarkLabel(checked))}
                    ${source(official)}</div>
                <p class="error" id="oral-feedback" role="status"></p>
            </section></section>`;
};

const history = (): string => head('Haladás', 'Itt nyithatod vissza a mentett köröket és követheted a szóbeli felkészülésed.') +
    readiness() + `<div class="split">${daily()}<div class="panel"><h2>Ismétlés</h2>
    <p>${formatNumber(progress.total)} befejezett kör · ${formatNumber(progress.seen.length)} különböző feladat</p>
    <p>${formatNumber(progress.review.length)} ismétlendő feladat</p>
    ${progress.review.length ? `<div class="source-links">${button('start-review', 'Ismétlés indítása', 'secondary')}</div>` : ''}
    </div></div><div class="section-head"><h2>Mentett tesztek</h2></div><section class="panel history-scroll">
    ${progress.history.length ? `<table class="history-table"><thead><tr><th scope="col">Időpont</th><th scope="col">Gyakorló</th><th scope="col">Eredmény</th><th scope="col">XP</th></tr></thead>
    <tbody>${progress.history.map(attempt => {
        const info = data.modes[attempt.mode];
        return `<tr><td>${escape(displayDate.format(new Date(attempt.completed_at)))}</td>
            <td>${escape(info.name)}${info.kind === 'test' ? `<br><small>${escape(writtenPoolCaption(attempt.writtenPool))}</small>` : ''}</td>
            <td><a href="#eredmeny/${escape(attempt.id)}" aria-label="Megoldások megnyitása, ${formatNumber(attempt.correct)} / ${formatNumber(attempt.total)} pont">${formatRatio(attempt.correct, attempt.total)}</a></td><td>+${formatNumber(attempt.xp)}</td></tr>`;
    }).join('')}</tbody></table>`
        : '<p class="empty">Az első befejezett gyakorlás után itt látod az eredményt.</p>'}</section>`;

const linksPage = (): string => head('Linkgyűjtemény', `Kamarai, kiadói és szakmai források. Ellenőrizve ${data.checkedOn}`) +
    `<div class="stack">${[...new Set(data.links.map(link => link.group))].map(group =>
        `<section class="panel"><h2>${escape(group)}</h2><ul class="link-list">${data.links.filter(link => link.group === group)
            .map(link => `<li>${source(link)}</li>`).join('')}</ul></section>`).join('')}
        <section class="panel"><h2>A felhasznált kiadás</h2>
        ${data.sampleCatalogue ? '<p>A nyilvános minta saját feladatokat, szóbeli vázlatokat és idényeket tartalmaz.</p>' : `<p>OMVK 2025 · ${formatNumber(data.audit.bankQuestions)} számozott kérdés, ebből ${formatNumber(chamberCards.length)} pontozható.</p>
        ${data.audit.missingKeys.length ? `<p>Hiányzó megoldások · ${data.audit.missingKeys.map(formatNumber).join(', ')}.</p>` : ''}
        ${data.audit.duplicateKeys.length ? `<p>Ismétlődő megoldások · ${data.audit.duplicateKeys.map(formatNumber).join(', ')}.</p>` : ''}
        ${data.audit.extraKeys.length ? `<p>Kérdés nélküli megoldások · ${data.audit.extraKeys.map(formatNumber).join(', ')}.</p>` : ''}
        ${data.audit.conflictingKeys.length ? `<p>Eltérő válaszok azonos sorszámhoz: ${data.audit.conflictingKeys.map(formatNumber).join(', ')}.</p>` : ''}
        <p>A fotósorozat ${formatNumber(data.audit.numberedPhotos)} számozott képet tartalmaz.</p>
        ${data.audit.skippedPhotoNumbers.length ? `<p>A 2026-os nyomtatott kötet és a kamarai fotómappa kihagyja a(z) ${data.audit.skippedPhotoNumbers.map(formatNumber).join('. és ')}. sorszámot.</p>` : ''}
        ${data.audit.missingPhotos.length ? `<p>Hiányzó fotók · ${data.audit.missingPhotos.map(formatNumber).join(', ')}.</p>` : ''}`}
        <p>Idények · ${escape(data.seasonVersion)} jogszabályi időállapot, összevetve a 2026/27-es OMVK naptárral.</p></section></div>`;

const shuffle = <T,>(values: T[]): T[] => {
    const mixed = [...values];
    for (let i = mixed.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
    }
    return mixed;
};

const newAttemptId = (): string => {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    // getRandomValues is also available when a phone opens the app over local HTTP.
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
};

const resumeRound = (mode: Mode): boolean => {
    const saved = readStoredRound(roundKey(mode));
    const round = saved?.mode === mode ? saved : draftStore.rounds[mode];
    if (!round) return false;

    draft = round;
    draftStore.rounds[mode] = round;
    rememberActiveMode(mode);
    go('kor');
    if (round.complete) void finish();
    return true;
};

const start = (mode: Mode, preferUnanswered = false): void => {
    result = null;
    if (resumeRound(mode)) return;
    if (mode === 'other') return;
    const info = data.modes[mode];
    const topic = mode === 'test' ? main.querySelector<HTMLSelectElement>('#test-topic')?.value : undefined;
    const available = data.cards.filter(card => info.kind !== null && matchesKind(card, info.kind) && (!topic || topic === card.lesson));
    const size = mode === 'test' ? Math.min(info.size, available.length) : info.size;
    let chosen = mode === 'seasonAll' ? available : shuffle(available);
    if (preferUnanswered || mode === 'photo' || mode === 'photoTimed' || mode === 'season') {
        const seen = new Set(progress.seen);
        const seenAge = new Set(progress.seenAge);
        const confirmedRules = new Set(progress.confirmedSeasonRules);
        const priority = (card: Card): number => Number((mode === 'photoTimed' && card.ageGroup ? seenAge : seen).has(card.id))
            + Number(mode === 'season' && confirmedRules.has(card.id));
        chosen.sort((first, second) => priority(first) - priority(second));
    }
    if (mode === 'season') {
        const species = new Set<string>();
        chosen = chosen.filter(card => {
            const name = card.prompt.split(' · ', 1)[0];
            if (species.has(name)) return false;
            species.add(name);
            return true;
        });
    }
    if (mode === 'photoTimed') {
        chosen = shuffle(Object.entries(photoExamMix).flatMap(([group, size]) =>
            chosen.filter(card => (card.largeGroup ?? card.category) === group && (group !== 'trophy' || card.ageGroup)).slice(0, size)));
    }
    const ids = mode === 'review' ? shuffle(progress.review.filter(id => cards.has(id))).slice(0, info.size)
        : chosen.slice(0, size).map(card => card.id);
    if (ids.length === 0 || (mode !== 'review' && ids.length < size)) return;
    const reviewAgeIds = mode === 'review' ? ids.filter(id => (progress.reviewAge ?? []).includes(id)) : [];
    const topicTitle = topic ? data.lessons[topic]?.title : undefined;
    draft = {
        id: newAttemptId(), mode, ids, index: 0, answers: {}, complete: false,
        ...(mode === 'photoTimed' ? { ageAnswers: {} } : {}),
        ...(reviewAgeIds.length ? { ageAnswers: Object.fromEntries(reviewAgeIds.map(id => [id, ''])) } : {}),
        ...(topic ? { topicLesson: topic } : {}),
        ...(info.kind === 'test' ? { writtenPool: { size: available.length, matchedKeys: data.audit.matchedKeys,
            ownQuestions: available.filter(card => card.kind === 'other').length,
            ...(topicTitle ? { topic: topicTitle } : {}) } } : {}),
        deadline: info.seconds ? Date.now() + info.seconds * 1000 : 0,
    };
    result = null;
    persist();
    go('kor');
};

const normalizeSpecies = (text: string): string => text.normalize('NFD')
    .replace(/[\p{M}\p{Z}\p{Pd}\t-\r\uFEFF]+/gu, '').toLowerCase();

const photoNames = (name: string): string[] => [name, ...(data.photoAliases[name] ?? [])];
const gameSpecies = new Set([
    ...seasonCards.map(card => card.prompt.split(' · ', 1)[0]),
    ...data.photoGameAliases,
].flatMap(photoNames).map(normalizeSpecies));

const sortSeasonRanges = (answer: string): string => answer.split(';').sort().join(';');

const isCorrectAnswer = (card: Card, answer: string): boolean => {
    if (card.kind === 'photo') {
        const name = normalizeSpecies(answer);
        return photoNames(card.answer).some(option => normalizeSpecies(option) === name);
    }
    if (card.kind === 'season') return sortSeasonRanges(answer) === sortSeasonRanges(card.answer);
    return answer === card.answer;
};

const formatAnswer = (card: Card, answer: string): string => {
    if (answer === '') return 'Kihagyva';
    if (card.kind !== 'season') return answer;
    if (answer === 'all') return 'Egész évben';
    if (answer === 'none') return 'Vadászati idény nélkül';
    const months = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
    const formatDay = (part: string): string => {
        const [month, day] = part.split('-');
        return `${months[Number(month) - 1]} ${day === 'end' ? 'utolsó napja' : `${Number(day)}.`}`;
    };
    return answer.split(';').map(range => range.split('|').map(formatDay).join(' – ')).join(' és ');
};

const bankStatusLabels: Record<QuestionState, string> = {
    practice: 'Gyakorolható',
    source: 'Nincs a gyakorlóban',
    key: 'Nincs egyértelmű megoldás',
    options: 'Ellenőrizendő válaszlehetőségek',
};

const bankFilterLabels: Record<BankFilter, string> = {
    all: `Mind az ${formatNumber(data.audit.bankQuestions)} kérdés`,
    unanswered: 'Megválaszolatlan pontozható kérdések',
    inventory: 'Csak leltárban szereplő kérdések',
    key: 'Kérdések egyértelmű megoldás nélkül',
};

const filteredBankNumbers = (): number[] => {
    const numbers = Array.from({ length: data.audit.bankQuestions }, (_, index) => index + 1);
    if (bankFilter === 'all') return numbers;
    const seen = new Set(progress.seen);
    return numbers.filter(number => {
        const state = data.audit.questionStates[number];
        if (bankFilter === 'unanswered') return state === 'practice' && !seen.has(`q-${number}`);
        if (bankFilter === 'inventory') return state === 'source' || state === 'options';
        return state === 'key';
    });
};

const bankPageOf = (number: number): number => Math.floor((number - 1) / bankPageSize);

const ensureVisibleBankPage = (numbers: number[]): void => {
    if (!numbers.some(number => bankPageOf(number) === bankPage)) bankPage = bankPageOf(numbers[0] ?? 1);
};

const bankPageOptions = (numbers: number[]): string => numbers.length
    ? [...new Set(numbers.map(bankPageOf))].map(page => `<option value="${page}"${page === bankPage ? ' selected' : ''}>
        ${formatNumber(page * bankPageSize + 1)}–${formatNumber(Math.min((page + 1) * bankPageSize, data.audit.bankQuestions))}</option>`).join('')
    : '<option value="">—</option>';

const bankIndex = (numbers: number[]): string => {
    if (!numbers.length) return '<p class="note" role="status">Ebben a szűrésben nincs kérdés.</p>';
    const seen = new Set(progress.seen);
    const page = numbers.filter(number => bankPageOf(number) === bankPage);
    return `<ul class="material-index" aria-label="Kérdések gyakorlási állapota">${page.map(number => {
        const state = data.audit.questionStates[number];
        const status = state === 'practice' && seen.has(`q-${number}`) ? 'Válaszoltál' : bankStatusLabels[state];
        return `<li><button type="button" class="bank-question" data-action="bank-${number}" aria-controls="bank-preview">
            <strong>${formatNumber(number)}.</strong> ${escape(status)}</button></li>`;
    }).join('')}</ul>`;
};

const selectBankQuestion = (number: number): void => {
    bankQuestion = number;
    bankPage = bankPageOf(number);
    if (bankFilter !== 'all' && !filteredBankNumbers().includes(number)) bankFilter = 'all';
};

const updateBankIndex = (numbers: number[]): void => {
    const page = main.querySelector<HTMLSelectElement>('#bank-page')!;
    page.disabled = numbers.length === 0;
    page.innerHTML = bankPageOptions(numbers);
    main.querySelector('#bank-index')!.innerHTML = bankIndex(numbers);
    const count = main.querySelector('#bank-filter-count')!;
    const label = `${formatNumber(numbers.length)} sorszám`;
    if (count.textContent !== label) count.textContent = label;
};

const keyIssue = (question: UnscoredQuestion): string => {
    const number = Number(question.id.slice(2));
    if (data.audit.conflictingKeys.includes(number)) {
        return `A ${formatNumber(number)}. kérdéshez több eltérő megoldás szerepel a forrásban. A kérdés pontozás nélkül nyitható meg.`;
    }
    const missing = `A ${formatNumber(number)}. kérdéshez nincs megoldás a forrásban.`;
    const row = question.keyRowAtPosition;
    if (!row) return missing;
    const position = `A megoldások között a ${formatNumber(number)}. helyen „${row.text}” áll.`;
    if (data.audit.extraKeys.includes(row.number)) {
        return `${missing} ${position} A Wordben ${formatNumber(row.number)}. sorszámú kérdés nincs.`;
    }
    if (data.audit.duplicateKeys.includes(row.number)) {
        return `${missing} ${position} A ${formatNumber(row.number)}. sorszám a megoldások között ismétlődik.`;
    }
    return `${missing} ${position}`;
};

const bankPreview = (): string => {
    if (bankQuestion === null) return '';
    const id = `q-${bankQuestion}`;
    const scored = cards.get(id);
    const ungraded = ungradedQuestions.get(id);
    const question = scored ?? ungraded;
    const status = data.audit.questionStates[bankQuestion];
    if (!question?.options) return `<h3 id="bank-preview-title" tabindex="-1">OMVK 2025 · ${formatNumber(bankQuestion)}. kérdés</h3>
        <p class="note">${escape(bankStatusLabels[status])}.</p>
        ${status === 'source' ? `<p>A kamarai forrásban szerepel a három válaszlehetőség és a megoldás.
            Az appban ehhez a tételhez a leltári sorszám látható.</p>${source(bankSource)}` : ''}`;
    const answerLetter = scored ? optionLetters[question.options.indexOf(scored.answer)] : '';
    const noteKey = data.ungradedNotes?.[id];
    const note = ungraded && noteKey ? data.oralStudy.answers[noteKey] : undefined;
    const inferred = ungraded ? data.sourceInferredAnswers?.[id] : undefined;
    return `<h3 id="bank-preview-title" tabindex="-1">${escape(formatOrigin(question.origin))}</h3>
        <p>${escape(question.prompt)}</p>
        <ol class="bank-options" type="a">${question.options.map(option => `<li>${escape(option)}</li>`).join('')}</ol>
        ${scored ? `<details class="help"><summary>Pontozott válasz</summary>
            <p class="solution"><span aria-hidden="true">✓</span> ${answerLetter}) ${escape(scored.answer)}</p></details>${hint(scored)}`
            : ungraded ? `<p class="note">${escape(keyIssue(ungraded))}</p>${source(bankSource)}
                ${inferred ? `<p class="note">Forrásból levezetett válasz · ${escape(inferred)}</p>` : ''}
                ${note ? `<details class="help"><summary>Forrásjegyzet · ${escape(note[0])}</summary>${oralNoteContent(note)}</details>` : ''}` : ''}`;
};

const filteredPhotoNumbers = (): number[] => {
    if (photoFilter === 'all') return Array.from({ length: photoNumberLimit }, (_, index) => index + 1);
    const seen = new Set(photoFilter === 'age' ? progress.seenAge : progress.seen);
    const review = new Set(progress.review);
    return photoCards.filter(card => {
        if (photoFilter === 'review') return review.has(card.id);
        return (photoFilter !== 'age' || card.ageGroup) && !seen.has(card.id);
    }).map(card => card.photo!);
};

const selectVisiblePhoto = (numbers: number[]): void => {
    if (photoNumber === null || !numbers.includes(photoNumber)) photoNumber = numbers[0] ?? null;
};

const photoIndexOptions = (numbers: number[]): string => numbers.length ? numbers.map(number =>
    `<option value="${number}"${number === photoNumber ? ' selected' : ''}>
        ${formatNumber(number)}.${data.audit.skippedPhotoNumbers.includes(number) ? ' · számozási ugrás'
            : data.audit.missingPhotos.includes(number) ? ' · hiányzik a forrásból' : ''}</option>`).join('')
    : '<option value="">—</option>';

const photoPreview = (): string => {
    if (photoNumber === null) return '<p class="note" role="status">Ebben a szűrésben nincs kép.</p>';
    const card = cards.get(`p-${photoNumber}`);
    if (!card) {
        const labels = ['Kamarai fotómappa', 'A fajfotók készítői', 'Nyomtatott kamarai vizsgakötet'];
        const photoSources = data.links.filter(link => labels.includes(link.label));
        const explanation = data.audit.skippedPhotoNumbers.includes(photoNumber)
            ? `A(z) ${formatNumber(photoNumber)}. sorszám számozási ugrás. Ehhez a sorszámhoz a 2026-os nyomtatott kötetben és a kamarai fotómappában sincs kép.`
            : `A(z) ${formatNumber(photoNumber)}. sorszámhoz nem érhető el kép a közzétett mappában.`;
        return `<p>${escape(explanation)}</p>${sources(photoSources)}`;
    }
    const aliases = data.photoAliases[card.answer];
    return `<p class="print-only photo-print-title">Kamarai fajfotó · ${formatNumber(photoNumber)}.</p>
        <img class="quiz-picture" src="photo.php?id=${photoNumber}" alt="${formatNumber(photoNumber)}. kamarai fajfotó"
        width="740" height="390" loading="lazy" decoding="async">
        <div class="actions">${button('photo-print', 'Kép nyomtatása', 'quiet')}</div>
        <p class="error" id="photo-print-status" role="status"></p>
        <details class="help"><summary>${card.ageGroup ? 'Faj és korcsoport' : 'Faj neve'}</summary><p>${escape(card.answer)}</p>
        ${card.ageGroup ? `<p>Korcsoport · ${escape(card.ageGroup)} a kamarai képfelirat szerint.</p>` : ''}
        ${aliases?.length ? `<p>Elfogadott névváltozatok · ${escape(aliases.join(' · '))}</p>` : ''}
        ${card.photoDetail ? `<p>${escape(card.photoDetail)}</p>` : ''}</details>
        ${hint(card)}`;
};

const seasonMaterialRows = (): string => {
    const confirmed = new Set(progress.confirmedSeasonRules);
    return seasonCards.map(card => `<tr><th scope="row">${escape(card.prompt)}</th>
        <td>${escape(formatAnswer(card, card.answer))}
            ${confirmed.has(card.id) ? '<div><small class="note">Jogi válasz helyesnek jelölve</small></div>' : ''}
            ${card.note ? `<details><summary>Jogi feltétel</summary><p>${escape(card.note)}</p>
                ${card.seasonSource ? sources([card.seasonSource]) : ''}</details>` : ''}</td></tr>`).join('');
};

const materials = (): string => {
    const bankNumbers = filteredBankNumbers();
    ensureVisibleBankPage(bankNumbers);
    const numbers = filteredPhotoNumbers();
    selectVisiblePhoto(numbers);
    return head('Anyaglista', 'Nézd át a sorszámokat, a kamarai fotókat és az összes országos alapidényt.') +
    `<div class="stack">
        <section class="panel" id="bank-overview"><h2>Elérhető tananyag</h2>
            ${list([
                `Írásbeli · ${testCountLabel}, ${formatNumber(testCards.length)} megoldás, ${formatNumber(testCards.reduce((sum, card) => sum + (card.options?.length ?? 0), 0))} válaszlehetőség.`,
                `Fajfelismerés · ${formatNumber(photoCards.length)} fotó, ebből ${formatNumber(photoAgeCount)} korcsoportválasszal.`,
                `Idények · ${formatNumber(seasonCards.length)} alapidény válasszal.`,
                `Szóbeli · ${formatNumber(oralTickets.length)} tétel, ${formatNumber(oralNoteTotal)} alkérdéshez jegyzet, ebből ${formatNumber(partialOralCount)} részleges.`,
            ])}
            ${testTopics.size ? `<details class="help"><summary>Írásbeli kérdések témakörönként</summary>
                ${list([...testTopics].map(([topic, count]) => `${data.lessons[topic]?.title ?? topic} · ${formatNumber(count)} kérdés`))}</details>` : ''}
        </section>
        <section class="panel"><h2>Írásbeli kérdésbank</h2>
            <p>A kamarai forrás ${formatNumber(data.audit.bankQuestions)} kérdéséből ${formatNumber(chamberCards.length)} pontozható az appban${data.audit.matchedKeys > chamberCards.length
                ? `. További ${formatNumber(data.audit.matchedKeys - chamberCards.length)} kérdés csak sorszámmal szerepel` : ''}.</p>
            ${ungradedQuestions.size ? `<details class="help"><summary>Hiányos vagy ellentmondó megoldások · ${formatNumber(ungradedQuestions.size)} kérdés</summary>
                ${list([...ungradedQuestions.values()].map(keyIssue))}
                <div class="source-links" id="bank-key-issues">${[...ungradedQuestions.values()].map(question => {
                    const number = Number(question.id.slice(2));
                    return button(`bank-open-${number}`, `${formatNumber(number)}. kérdés megnyitása`, 'quiet');
                }).join('')}</div></details>` : ''}
            <label class="material-select">Kérdések szűrése <select class="field" id="bank-filter">
                ${Object.entries(bankFilterLabels).map(([filter, label]) =>
                    `<option value="${filter}"${filter === bankFilter ? ' selected' : ''}>${label}</option>`).join('')}
            </select></label>
            <p id="bank-filter-count" class="note" role="status">${formatNumber(bankNumbers.length)} sorszám</p>
            <label class="material-select">Kérdéssorszám <select class="field" id="bank-page"${bankNumbers.length ? '' : ' disabled'}>
                ${bankPageOptions(bankNumbers)}</select></label>
            <div id="bank-index">${bankIndex(bankNumbers)}</div>
            <section id="bank-preview" class="bank-preview" aria-label="Kiválasztott kamarai kérdés">${bankPreview()}</section>
        </section>
        <section class="panel" id="material-photos"><h2>Kamarai fajfotók</h2>
            <p>${formatNumber(photoCards.length)} kép. A sorszám az eredeti képsorozaté.</p>
            ${photoCards.length ? `<details class="help"><summary>Fotók kategóriánként</summary>
                ${list(Object.entries(photoCategories).map(([category, label]) =>
                    `${label} · ${formatNumber(photoCards.filter(card => card.category === category).length)} fotó`))}</details>` : ''}
            <label class="material-select">Fotók szűrése <select class="field" id="photo-filter">
                ${Object.entries(photoFilterLabels).map(([filter, label]) =>
                    `<option value="${filter}"${filter === photoFilter ? ' selected' : ''}>${label}</option>`).join('')}
            </select></label>
            <label class="material-select">Képsorszám <select class="field" id="photo-index"${numbers.length ? '' : ' disabled'}>
                ${photoIndexOptions(numbers)}</select></label>
            <div id="photo-preview" class="photo-preview" tabindex="-1" role="region"
                aria-label="Kiválasztott kamarai fotó">${photoPreview()}</div>
        </section>
        <section class="panel"><h2>Országos alapidények</h2>
            <p>${formatNumber(seasonCards.length)} faj-, ivar- és korcsoportbejegyzés · ${escape(data.seasonVersion)} jogszabályi időállapot</p>
            <div class="actions practice-links">${button('start-seasonAll', draftStore.rounds.seasonAll
                ? 'Összes idény · folytatás' : `Mind a ${formatNumber(seasonCards.length)} idény gyakorlása`, 'secondary')}</div>
            <table class="season-table"><thead><tr><th scope="col">Faj, ivar vagy korcsoport</th><th scope="col">Alapidény</th></tr></thead>
            <tbody>${seasonMaterialRows()}</tbody></table>
            ${sources(data.lessons.idenyek.links)}
        </section>
    </div>`;
};

const hint = (card: Card, open = false): string => {
    if (card.kind === 'other') {
        const original = cards.get(card.id.replace(/^other-/, ''));
        return original ? hint(original, open) : '';
    }
    const lesson = data.lessons[card.lesson];
    const key = card.kind === 'photo' ? data.photoNotes[card.answer]
        : data.writtenNotes[card.id] ?? data.ungradedNotes?.[card.id];
    const note = key ? data.oralStudy.answers[key] : undefined;
    const label = data.writtenKeyNotices?.[card.id] ?? lesson.title;
    const related = note
        ? oralTickets.filter(number => Object.values(data.oralStudy.tickets[number]).some(keys => keys.includes(key)))
        : Object.keys(data.oralTopics).map(Number).filter(number => data.oralTopics[number].includes(card.lesson));
    const title = card.kind === 'photo' && note ? 'Felismerési bélyegek' : `Tananyag · ${label}`;
    const checkedOn = card.kind === 'season' ? data.seasonCheckedOn : card.kind === 'photo' ? data.photoCheckedOn : data.checkedOn;
    return `<details class="help"${open ? ' open' : ''}><summary>${escape(title)}</summary>
        ${note ? oralNoteContent(note) : lessonContent(lesson)}${related.length ? `<div class="source-links">${related.slice(0, 3).map(number =>
            `<a class="button quiet" href="#szobeli/${number}" target="_blank" rel="noopener">${formatNumber(number)}. szóbeli tétel${newTabNotice}</a>`
        ).join('')}</div>` : ''}
        ${card.note ? `<p>${escape(card.note)}</p>` : ''}
        <p class="note">${card.kind === 'season' ? escape(formatOrigin(card.origin)) : source({ label: formatOrigin(card.origin), url: bankSource.url })}
        ${card.kind === 'season' ? `· Időállapot ${escape(data.seasonVersion)}` : ''}
        · Ellenőrizve ${escape(checkedOn)}</p></details>`;
};

const photoForm = (askAge: boolean): string => `
    <form class="photo-form" id="photo-form">
        <label>Faj neve<input class="field" name="species" type="text" maxlength="100" ${askAge ? '' : 'required'}
            autocomplete="off" autocapitalize="off" enterkeyhint="done" spellcheck="false"></label>
        ${askAge ? `<label>Korcsoport<select class="field" name="age">
            <option value="">Nincs válasz</option><option>Fiatal</option><option>Középkorú</option><option>Öreg</option>
        </select></label>` : ''}
        <button class="button" type="submit">Ellenőrzés</button>
        <p class="error" id="photo-error" role="status"></p>
    </form>`;

const seasonRange = (removable = false): string => `
    <fieldset class="season-range" data-season-range>
        <legend>Időszak</legend>
        <div class="season-dates">
            <div class="season-date-control"><label>Kezdőnap
                <input class="field" name="from" type="text" placeholder="HH.NN." required data-season-date>
            </label></div>
            <div class="season-date-control"><label>Zárónap
                <input class="field" name="to" type="text" placeholder="HH.NN." required data-season-date>
            </label></div>
        </div>
        <label class="check-field"><input type="checkbox" name="last"> A zárónap február utolsó napja</label>
        ${removable ? button('season-remove', 'Időszak törlése', 'quiet') : ''}
    </fieldset>`;

const seasonForm = (): string => `
    <form class="season-form" id="season-form">
        <label>Idény típusa<select class="field" name="kind" id="season-kind">
            <option value="range">Időszak megadása</option><option value="all">Egész évben</option>
            <option value="none">Vadászati idény nélkül</option>
        </select></label>
        <fieldset class="season-periods" id="season-periods" aria-label="Idény időszakai">
            <div class="season-ranges" id="season-ranges">${seasonRange()}</div>
            ${button('season-add', 'Új időszak', 'quiet')}
        </fieldset>
        <label>Jogi feltételek és hivatkozás emlékezetből
            <textarea class="field" name="season-rule" rows="3" maxlength="${seasonRuleLimit}"></textarea>
        </label>
        <p class="error" id="season-error" role="status"></p>
        <div><button class="button" type="submit">Ellenőrzés</button></div>
    </form>`;

const seasonRuleFeedback = (card: Card, response?: string): string => {
    const { annex, weekend } = data.seasonSources;
    const hasDateRange = card.answer !== 'all' && card.answer !== 'none';
    const links = [annex];
    if (hasDateRange) links.push(weekend);
    if (card.seasonSource) links.push(card.seasonSource);

    return `
        ${response ? `<p class="season-rule-answer"><strong>Jogi válaszod</strong> · ${escape(response)}</p>` : ''}
        <p class="note"><strong>Jogi önellenőrzés</strong> · Az alapidényt a 79/2004. (V. 4.) FVM rendelet 5. mellékletének I. része rögzíti.</p>
        ${hasDateRange ? `<p class="note">${escape(weekend.note)}</p>` : ''}
        ${card.note ? `<p class="note">${escape(card.note)}</p>` : ''}
        ${sources(links)}`;
};

const readSeasonRule = (form: HTMLFormElement): string | null => {
    const field = form.querySelector<HTMLTextAreaElement>('[name="season-rule"]')!;
    const answer = field.value.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim();
    if (answer.length <= seasonRuleLimit) return answer;
    form.querySelector('#season-error')!.textContent = `A jogi válasz legfeljebb ${formatNumber(seasonRuleLimit)} karakter lehet.`;
    field.focus();
    return null;
};

const mockControls = (round: Draft, answered: number): string => `
    <div class="actions">
        ${round.index > 0 ? button(`mock-question-${round.index - 1}`, 'Előző', 'secondary') : ''}
        ${round.index + 1 < round.ids.length ? button(`mock-question-${round.index + 1}`, 'Következő', 'secondary') : ''}
        ${round.answers[round.ids[round.index]] ? button('mock-clear', 'Válasz törlése', 'quiet') : ''}
    </div>
    <details class="mock-index"><summary>Kérdéslista · ${formatRatio(answered, round.ids.length)} megválaszolva</summary>
        <div class="mock-grid">${round.ids.map((id, index) => {
            const done = Boolean(round.answers[id]);
            return `<button type="button" class="mock-number${done ? ' done' : ''}" data-action="mock-question-${index}"
                aria-label="${formatNumber(index + 1)}. kérdés, ${done ? 'megválaszolva' : 'megválaszolatlan'}"
                ${round.index === index ? 'aria-current="step"' : ''}>${formatNumber(index + 1)}</button>`;
        }).join('')}</div>
    </details>
    <div class="actions">${button('mock-submit', 'Teszt beadása')}
        <a class="button quiet" href="#gyakorlas">Vissza a gyakorlókhoz</a></div>`;

const quiz = (): string => {
    if (!draft) return practice();
    if (draft.complete) {
        const saving = savingRounds.has(draft.id);
        const saveError = failedRounds.has(draft.id) ? roundSaveError : '';
        const status = saving ? 'A befejezett kör mentése folyamatban van.' : saveError || 'A kör eredménye mentésre vár.';
        return `<section class="panel quiz"><h1 tabindex="-1">Eredmény mentése</h1>
            <p role="status" class="${saveError ? 'error' : 'note'}">${escape(status)}</p>
            ${saving ? '' : button('retry', saveError ? 'Próbáld újra' : 'Eredmény mentése')}</section>`;
    }
    const info = data.modes[draft.mode];
    const card = cards.get(draft.ids[draft.index])!;
    const answers = draft.answers;
    const answer = answers[card.id];
    const answered = answer !== undefined;
    const mock = draft.mode === 'mock';
    const answeredCount = mock ? draft.ids.filter(id => Boolean(answers[id])).length : draft.index + Number(answered);
    const timed = Boolean(info.each || info.seconds);
    const status = !mock && answered && isCorrectAnswer(card, answer);
    const feedback = status ? 'Helyes válasz.' : answer ? 'Hibás válasz.' : 'Kihagyva.';
    const solutionLabel = card.options ? 'Pontozott válasz' : 'Megoldás';
    const selectedOption = answered ? card.options?.indexOf(answer) : -1;
    const options = (card.options ?? []).map((option, index) => {
        const state = mock || !answered ? '' : option === card.answer ? 'correct' : option === answer ? 'wrong' : '';
        return `<button class="option ${state}" type="button" data-action="answer-${index}"
            ${mock || !answered ? `aria-keyshortcuts="${index + 1}"` : ''}
            ${mock ? `aria-pressed="${selectedOption === index}"` : answered ? 'disabled' : ''}>
            <span class="letter" aria-hidden="true">${optionLetters[index]})</span>
            <span class="option-body"><span>${escape(option)}</span>${state ? `<span class="option-status">
                <span aria-hidden="true">${state === 'correct' ? '✓' : '×'}</span> ${state === 'correct' ? 'Helyes válasz' : 'Hibás válasz'}</span>` : ''}</span></button>`;
    }).join('');
    const askAge = asksPhotoAge(draft, card.id);
    const ageCorrect = draft.ageAnswers?.[card.id] === card.ageGroup;
    const response = card.options ? `<div class="option-list">${options}</div>`
        : answered ? '' : card.kind === 'photo' ? photoForm(askAge) : seasonForm();
    return `<section class="panel quiz">
        <div class="quiz-meta"><span id="quiz-position">${escape(info.name)} · ${formatNumber(draft.index + 1)} / ${formatNumber(draft.ids.length)}</span>
            ${timed ? '<output class="quiz-clock" id="quiz-clock" role="timer" aria-label="Hátralévő gyakorlási idő"></output>' : ''}</div>
        <progress value="${answeredCount}" max="${draft.ids.length}" aria-label="${mock ? 'Megválaszolt kérdések' : 'Gyakorlás állása'}"></progress>
        ${card.options ? `<p class="note">${escape(formatOrigin(card.origin))}</p>` : ''}
        <h1 id="quiz-question" tabindex="-1" aria-describedby="quiz-position">${escape(card.prompt)}</h1>
        ${card.kind === 'season' && !answered ? '<p class="note">Add meg az alapidényt. A jogi választ a megoldásnál magad ellenőrizheted.</p>' : ''}
        ${card.photo ? `<img class="quiz-picture" id="quiz-photo" src="photo.php?id=${card.photo}" alt="A feladatban felismerendő állat" width="740" height="390">
        <div id="photo-load-error" hidden><p class="error" role="status">A fotó betöltése sikertelen.</p>
        ${button('photo-retry', 'Kép újratöltése', 'secondary')}</div>` : ''}
        ${response}
        ${answered && !mock ? `<p class="feedback ${status ? 'correct' : answer ? 'wrong' : 'skipped'}" role="status">
            <strong><span aria-hidden="true">${status ? '✓' : answer ? '×' : '–'}</span> ${feedback}</strong>
            ${status ? '' : `${solutionLabel} · `}
            ${escape(formatAnswer(card, card.answer))}</p>` : ''}
        ${answered && askAge && !timed ? `<p class="feedback ${ageCorrect ? 'correct' : 'wrong'}" role="status">
            <strong><span aria-hidden="true">${ageCorrect ? '✓' : '×'}</span> ${ageCorrect ? 'Helyes korcsoport ·' : 'A kép korcsoportja ·'}</strong>
            ${escape(card.ageGroup ?? '')}</p>` : ''}
        ${answered && card.photoDetail ? `<p class="note">${escape(card.photoDetail)}</p>` : ''}
        ${answered && card.kind === 'season' ? seasonRuleFeedback(card, draft.seasonRuleAnswers?.[card.id]) : ''}
        ${timed || (card.kind === 'photo' && !answered) ? '' : hint(card)}
        ${mock ? mockControls(draft, answeredCount)
        : `<div class="actions">${answered ? button('next', draft.index + 1 === draft.ids.length ? 'Eredmény mentése' : 'Következő kérdés')
            : button('skip', card.kind === 'season' ? 'Alapidény kihagyása' : 'Kihagyom', 'quiet')}
        <a class="button quiet" href="#gyakorlas">Szünet</a></div>`}
        ${card.options && (mock || !answered) ? '<p class="note keyboard-note">A válaszokon állva az 1–3 billentyűvel is választhatsz.</p>' : ''}</section>`;
};

let resultError = '';
let staleSeasonResultId = '';
const requestedResult = (): string => location.hash.startsWith('#eredmeny/') ? location.hash.slice('#eredmeny/'.length) : '';

const requestJson = async <T,>(url: string, options: RequestInit = {}): Promise<
    { ok: true; value: T } | { ok: false; status: number }
> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        if (!response.ok) return { ok: false, status: response.status };
        return { ok: true, value: await response.json() as T };
    } finally {
        window.clearTimeout(timer);
    }
};

const loadResult = async (): Promise<void> => {
    const id = requestedResult();
    if (!id || result?.id === id) {
        if (route() === 'eredmeny' && result?.id === staleSeasonResultId) void refreshSeasonResult(result);
        return;
    }
    resultError = '';
    render();
    try {
        const response = await requestJson<Result>(`api.php?attempt=${encodeURIComponent(id)}`);
        if (requestedResult() !== id) return;
        if (response.ok) {
            result = response.value;
            if (result.id === staleSeasonResultId) void refreshSeasonResult(result);
        } else {
            resultError = response.status === 404 ? 'A mentett kör nem található.' : 'Az eredmény betöltése sikertelen.';
        }
    } catch {
        if (requestedResult() === id) resultError = 'Az eredmény betöltése sikertelen.';
    }
    if (requestedResult() === id) {
        const focusResult = document.activeElement === main;
        render();
        if (focusResult) focusQuizHeading();
    }
};

const assessPhotoSpecies = (items: Entry[]) => {
    const pictures = items.map(item => ({ item, card: cards.get(item.id) }));
    const matchesExam = items.length === data.modes.photoTimed.size && new Set(items.map(item => item.id)).size === items.length
        && Object.entries(photoExamMix).every(([group, size]) =>
            pictures.filter(({ card }) => (card?.largeGroup ?? card?.category) === group).length === size);
    if (!matchesExam) return null;

    const largeCorrect = pictures.filter(({ item, card }) => item.ok && card?.category === 'large').length;
    const smallCorrect = pictures.filter(({ item, card }) => item.ok && card?.category === 'small').length;
    const largeTotal = photoExamMix.trophy + photoExamMix.tarvad;
    const protectedSpecies = pictures.filter(({ card }) => card?.category === 'protected' || card?.category === 'strict')
        .map(({ item }) => item);
    const protectedCorrect = protectedSpecies.filter(item => item.ok).length;
    const strictlyProtected = pictures.find(({ card }) => card?.category === 'strict')!.item;
    const confusedWithGame = protectedSpecies.filter(item => !item.ok && gameSpecies.has(normalizeSpecies(item.answer)))
        .map(item => item.id);
    const criteria = [
        { label: 'Nagyvadfotók', value: formatRatio(largeCorrect, largeTotal), target: `Cél ${formatRatio(largeTotal, largeTotal)}`, met: largeCorrect === largeTotal },
        { label: 'Apróvadfotók', value: formatRatio(smallCorrect, photoExamMix.small), target: `Cél ${formatRatio(photoExamMix.small, photoExamMix.small)}`, met: smallCorrect === photoExamMix.small },
        { label: 'Védett képek összesen', value: formatRatio(protectedCorrect, photoExamMix.protected + photoExamMix.strict), target: 'Legalább 2 helyes', met: protectedCorrect >= 2 },
        { label: 'Fokozottan védett faj', value: strictlyProtected.ok ? 'Helyes' : normalizeSpecies(strictlyProtected.answer) ? 'Hibás' : 'Kihagyva',
            target: 'Helyes fajnév kell', met: strictlyProtected.ok },
    ];
    return { criteria, met: criteria.every(criterion => criterion.met) && confusedWithGame.length === 0, confusedWithGame };
};

const photoSpeciesAssessment = (assessment: ReturnType<typeof assessPhotoSpecies>): string => {
    if (!assessment) return '<p class="note">Ehhez a körhöz az összesített fajpont érhető el.</p>';
    const { met, criteria, confusedWithGame } = assessment;
    return `<section class="photo-assessment" aria-labelledby="photo-assessment-title">
        <h2 id="photo-assessment-title">Fajfelismerés</h2>
        <p><strong>${met ? 'A fajfelismerési cél teljesült.' : 'A fajfelismerési célhoz még gyakorolj.'}</strong></p>
        <dl class="photo-assessment-grid">${criteria.map(criterion => `<div><dt>${criterion.label}</dt><dd>${criterion.value}</dd>
            <dd class="photo-criterion ${criterion.met ? 'correct' : 'wrong'}"><span aria-hidden="true">${criterion.met ? '✓' : '×'}</span>
                <span class="visually-hidden">${criterion.met ? 'Teljesült.' : 'Még nem teljesült.'}</span> ${criterion.target}</dd></div>`).join('')}</dl>
        ${confusedWithGame.length ? `<p class="error">Védett képre vadászható faj nevét adtad meg.
            Érintett képek száma ${formatNumber(confusedWithGame.length)}.</p>` : ''}
        <p class="note">Az összetévesztést az országos jogszabályi fajlista magyar nevei alapján ellenőrizzük. Időállapot ${escape(data.seasonVersion)}.</p>
    </section>`;
};

const photoAgeScore = (items: Entry[]): { correct: number; total: number } => ({
    correct: items.filter(item => item.ageOk === true).length,
    total: items.filter(item => item.ageOk !== undefined).length,
});

const photoAgeAssessment = (saved: Result): string => {
    const { correct, total } = photoAgeScore(saved.items);
    if (total === 0) {
        return saved.mode === 'photoTimed' ? '<p class="note">Ebben a körben nincs mentett korcsoportpont.</p>' : '';
    }
    const goal = saved.mode === 'photoTimed' && total === photoExamMix.trophy
        ? ` <span>${correct >= 4 ? 'A korcsoportos gyakorlási cél teljesült.' : 'A korcsoportos gyakorlási cél 4/5.'}</span>` : '';
    return `<p><strong>Korcsoport: ${formatNumber(correct)} / ${formatNumber(total)}</strong> · a kamarai képfelirat alapján.${goal}</p>`;
};

const latestPhotoSummary = (saved: Progress['latestPhotoTimed']): string => {
    if (!saved) return '<p>20 másodperc képenként.</p>';
    const assessment = assessPhotoSpecies(saved.items);
    const age = photoAgeScore(saved.items);
    const speciesStatus = assessment === null ? 'Ebben a körben összesített fajpont áll rendelkezésre.'
        : assessment.met ? 'A fajfelismerési cél teljesült.' : 'A fajfelismerési célhoz még gyakorolj.';
    return `<p><a href="#eredmeny/${escape(saved.id)}">Legutóbbi próba · ${formatRatio(saved.correct, saved.total)}</a></p>
        <p>${speciesStatus}</p>
        <p>${age.total ? `Korcsoport · ${formatRatio(age.correct, age.total)}${age.total === photoExamMix.trophy ? ' · cél 4/5' : ''}`
            : 'Ehhez a körhöz nincs mentett korcsoportpont.'}</p>`;
};

const seasonCheckValue = (ok: boolean | undefined): string => ok === undefined ? '' : String(ok);
const seasonCheckKey = (attemptId: string, itemId: string): string => `${attemptId}/${itemId}`;
const pendingSeasonValues = new Map<string, string>();
const canCheckSeasonRule = (item: Entry): boolean => item.ok && Boolean(item.seasonRuleAnswer?.trim());
const needsReview = (item: Entry): boolean => !item.ok || item.ageOk === false || item.seasonRuleOk === false;
const resultStatus = (item: Entry): string => {
    if (cards.get(item.id)?.kind !== 'season') return needsReview(item) ? 'Ismétlendő' : 'Helyes';
    if (!item.ok) return 'Alapidény ismétlendő';
    if (item.seasonRuleOk === true) return 'Teljes válasz';
    if (item.seasonRuleOk === false) return 'Jogi válasz ismétlendő';
    return canCheckSeasonRule(item) ? 'Jogi válasz átnézésre vár' : 'Nincs mentett jogi válasz';
};
const seasonCheckPicker = (attemptId: string, item: Entry): string => {
    if (!canCheckSeasonRule(item)) return '';
    const pending = pendingSeasonValues.get(seasonCheckKey(attemptId, item.id));
    const value = pending ?? seasonCheckValue(item.seasonRuleOk);
    return `
    <label>Jogi válasz önértékelése
        <select class="field" data-season-check="${escape(item.id)}"${pending !== undefined ? ' disabled' : ''}>
            <option value=""${value === '' ? ' selected' : ''}>Átnézésre vár</option>
            <option value="true"${value === 'true' ? ' selected' : ''}>Helyes a lényegi tartalma</option>
            <option value="false"${value === 'false' ? ' selected' : ''}>Hiányos vagy hibás</option>
        </select>
    </label><p class="note" data-season-check-status role="status">${pending !== undefined ? 'Mentés…' : ''}</p>`;
};

const seasonCheckedSummary = (saved: Result): string => {
    const correct = saved.items.filter(item => item.seasonRuleOk === true).length;
    const waiting = saved.items.filter(item => item.seasonRuleOk === undefined && canCheckSeasonRule(item)).length;
    const missing = saved.items.filter(item => item.ok && !canCheckSeasonRule(item)).length;
    const target = data.modes[saved.mode].target;
    const messages = [`${formatNumber(correct)} / ${formatNumber(saved.total)} teljes válasz önellenőrzés után.`];
    if (target) messages.push(`Cél ${formatRatio(target, saved.total)}.`);
    if (target && correct >= target) messages.push('Elérted a célt.');
    if (waiting) messages.push(`${formatNumber(waiting)} jogi válasz vár átnézésre.`);
    if (missing) messages.push(`${formatNumber(missing)} helyes alapidényhez nincs mentett jogi válasz.`);
    return messages.join(' ');
};

const results = (): string => {
    if (requestedResult() && requestedResult() !== result?.id) {
        return `<section class="panel"><h1>Mentett kör</h1><p role="status">${escape(resultError || 'Betöltés…')}</p>
            ${resultError ? button('reload-result', 'Újrapróbálás') : ''}<a href="#haladas">Haladás</a></section>`;
    }
    if (!result) return history();
    const attemptId = result.id;
    const info = data.modes[result.mode];
    const speciesAssessment = result.mode === 'photoTimed' ? assessPhotoSpecies(result.items) : null;
    const conflicts = new Set(speciesAssessment?.confusedWithGame);
    const priority = (item: Entry): number => conflicts.has(item.id) ? 2 : Number(needsReview(item));
    const reviewItems = [...result.items].sort((first, second) => priority(second) - priority(first));
    return `<section class="panel quiz"><p class="eyebrow">Eredmény mentve</p>
        <h1 id="result-title" tabindex="-1">${escape(info.name)}</h1><div class="result-score">${formatNumber(result.correct)} / ${formatNumber(result.total)}</div>
        <p class="badge">+${formatNumber(result.xp)} XP${info.kind !== 'season' && info.target
            ? (result.correct >= info.target ? ' · Elérted a célpontszámot' : ` · Célpontszám ${formatNumber(info.target)}`) : ''}</p>
        ${info.kind === 'test' ? `<p class="note">${escape(writtenPoolDescription(result.writtenPool))}</p>` : ''}
        ${info.kind === 'season' ? '<p class="note">A pontszám az alapidényeket mutatja. A jogi feltételeket a megoldásoknál ellenőrizheted.</p>' : ''}
        ${info.kind === 'season' ? `<p id="season-checked-score" role="status">${escape(seasonCheckedSummary(result))}</p>
            <p class="note">A teljes válaszhoz helyes alapidény és helyesnek jelölt írásos jogi válasz kell.</p>` : ''}
        ${result.mode === 'photoTimed' ? `<p class="note">Az összesített pontszám a helyes fajneveket mutatja.</p>
            ${photoSpeciesAssessment(speciesAssessment)}` : ''}
        ${photoAgeAssessment(result)}
        ${result.mode === 'photoTimed' ? '<p class="note">A vizsgán a 4/5-ös trófeaminősítéshez a korcsoportot és az elejthetőséget együtt értékelik.</p>' : ''}
        <div class="source-links"><a class="button secondary" href="#haladas">Haladás</a>
            ${info.kind === 'test' ? '<a class="button quiet" href="#anyagok">Kérdésbank állapota</a>' : ''}
            <span id="result-review-action"${progress.review.length ? '' : ' hidden'}>${button('start-review', 'Hibák újragyakorlása')}</span></div>
        <div class="result-list"><h2>Megoldások</h2>${reviewItems.map(item => {
            const card = item.card ?? cards.get(item.id);
            if (!card) {
                const reference = /^(q|other-q|p)-(\d+)$/u.exec(item.id);
                const label = reference ? `${formatNumber(Number(reference[2]))}. ${reference[1] === 'p' ? 'fotó' : 'kérdés'}` : item.id;
                return `<details class="panel oral-panel"><summary>${escape(label)} · korábbi feladat</summary>
                    <p>Mentett válasz: ${escape(item.answer || 'Kihagyva')}</p><p>${item.ok ? 'Helyes' : 'Hibás'} · az akkori pontozás szerint.</p></details>`;
            }
            return `<details class="panel oral-panel"><summary><span data-result-status>${resultStatus(item)}</span> · ${escape(card.photo ? `Fajfotó ${formatNumber(card.photo)}` : card.prompt)}
                ${conflicts.has(item.id) ? '<span class="error">· Védett faj tévesztése</span>' : ''}</summary>
                ${card.photo ? `<img class="quiz-picture" src="photo.php?id=${card.photo}" loading="lazy" decoding="async" alt="${escape(card.answer)}" width="740" height="390">` : ''}
                ${card.options && item.answer && !item.ok
                    ? `<p class="incorrect-answer"><strong><span aria-hidden="true">×</span> Hibás válaszod:</strong> ${escape(formatAnswer(card, item.answer))}</p>`
                    : `<p>Válaszod: ${escape(formatAnswer(card, item.answer))}</p>`}
                <p class="solution"><strong><span aria-hidden="true">✓</span> Megoldás:</strong> ${escape(formatAnswer(card, card.answer))}</p>
                ${conflicts.has(item.id)
                    ? '<p class="error">Védett fajt vadászható fajjal tévesztettél össze.</p>' : ''}
                ${card.kind === 'season' ? seasonRuleFeedback(card, item.seasonRuleAnswer) + seasonCheckPicker(attemptId, item) : ''}
                ${item.ageOk !== undefined ? `<p>Korcsoportválaszod: ${escape(item.ageAnswer || 'Kihagyva')} · ${item.ageOk ? 'helyes' : 'hibás'}.
                    A képfelirat szerint: ${escape(card.ageGroup ?? '')}.</p>` : ''}
                ${card.photoDetail ? `<p class="note">${escape(card.photoDetail)}</p>` : ''}${hint(card)}</details>`;
        }).join('')}</div></section>`;
};

const api = async <T,>(body: Record<string, unknown>): Promise<Reply<T>> => {
    const revision = progressRevision;
    const response = await requestJson<Reply<T>>('api.php', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('Sikertelen mentés');
    if (revision === progressRevision) {
        progress = response.value.progress;
    } else {
        progressNeedsRefresh = true;
    }
    progressRevision++;
    try {
        const scope = body.action === 'seasonRuleCheck' && typeof body.id === 'string' ? `${body.id}/` : '';
        localStorage.setItem(progressChangeKey, scope + newAttemptId());
    } catch {
        // The saved response is still available to this tab.
    }
    void refreshSharedProgress();
    return response.value;
};

const updateOralProgressView = (): void => {
    const form = main.querySelector<HTMLFormElement>('#oral-check-form');
    if (!form) return;
    const number = Number(form.dataset.number);
    const checked = progress.oral.includes(number);
    const count = oralReviewTickets().length;

    updateText(main.querySelector('#oral-mark-count'), formatNumber(progress.oral.length));
    main.querySelector<HTMLProgressElement>('#oral-mark-progress')!.value = progress.oral.length;
    main.querySelector<HTMLElement>('#oral-mark-state')!.hidden = !checked;
    updateText(main.querySelector('[data-action="oral-mark"]'), oralMarkLabel(checked));
    for (const ticket of main.querySelectorAll<HTMLButtonElement>('#oral-ticket-grid button')) {
        const ticketNumber = Number(ticket.dataset.action!.slice(5));
        ticket.classList.toggle('done', progress.oral.includes(ticketNumber));
        ticket.setAttribute('aria-label', oralTicketLabel(ticketNumber));
    }
    const review = main.querySelector<HTMLButtonElement>('[data-action="oral-review-draw"]')!;
    review.hidden = count === 0;
    updateText(review, oralReviewLabel(count));
    oralCheckValues(number).forEach((check, index) => {
        const field = form.elements.namedItem(`part-${index + 1}`) as HTMLSelectElement;
        const value = check === null ? '' : String(check);
        if (field.value !== value) field.value = value;
    });
    updateText(form.querySelector('#oral-check-status'), oralCheckStatus(number));
};

const saveOralCheck = async (form: HTMLFormElement): Promise<void> => {
    const number = Number(form.dataset.number);
    const pending = readOralCheckDraft(number);
    if (!pending || oralChecksSaving.has(number)) return;
    const parts = oralParts.filter(part => Object.hasOwn(pending, part));
    const checks = oralCheckValues(number);
    oralChecksSaving.add(number);
    form.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = true;
    form.querySelector('#oral-check-status')!.textContent = oralCheckStatus(number);
    let message = 'Mentve.';
    try {
        const saved = (await api<null>({ action: 'oralCheck', number, checks, parts })).progress.oralChecks[number];
        progress.oralChecks = { ...progress.oralChecks, [number]: saved };
        const readiness = main.querySelector('#oral-readiness');
        if (readiness) readiness.textContent = oralReadiness();
        const remaining = Object.entries(readOralCheckDraft(number) ?? {}).filter(([key, value]) => {
            const part = Number(key);
            return !parts.includes(part) || value !== checks[part - 1];
        });
        writeOralCheckDraft(number, remaining.length ? Object.fromEntries(remaining) : null);
    } catch {
        message = 'Az önellenőrzés mentése sikertelen. Próbáld újra.';
    } finally {
        oralChecksSaving.delete(number);
        if (route() === 'szobeli') updateOralProgressView();
        const current = main.querySelector<HTMLFormElement>(`#oral-check-form[data-number="${number}"]`);
        if (current) {
            current.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = false;
            current.querySelector('#oral-check-status')!.textContent = `${message} ${oralCheckStatus(number)}`;
        }
    }
};

let pendingSeasonCheck: Promise<unknown> = Promise.resolve();
let seasonResultRevision = 0;

const updateSeasonCheckField = (field: HTMLSelectElement, item: Entry): void => {
    const value = seasonCheckValue(item.seasonRuleOk);
    if (field.value !== value) field.value = value;
    updateText(field.closest('details')?.querySelector<HTMLElement>('[data-result-status]') ?? null, resultStatus(item));
};

const refreshSeasonResult = async (saved: Result): Promise<void> => {
    const revision = ++seasonResultRevision;
    const isCurrent = (): boolean => revision === seasonResultRevision && route() === 'eredmeny'
        && result === saved && (!requestedResult() || requestedResult() === saved.id);
    try {
        while (isCurrent()) {
            const writes = pendingSeasonCheck;
            await writes.catch(() => undefined);
            if (!isCurrent()) return;
            if (writes !== pendingSeasonCheck) continue;
            const response = await requestJson<Result>(`api.php?attempt=${encodeURIComponent(saved.id)}`);
            if (!isCurrent() || !response.ok) return;
            // If an edit started during the read, fetch again once that write has finished.
            if (writes !== pendingSeasonCheck) continue;

            const byId = new Map(response.value.items.map(item => [item.id, item]));
            for (const field of main.querySelectorAll<HTMLSelectElement>('[data-season-check]')) {
                const item = saved.items.find(entry => entry.id === field.dataset.seasonCheck);
                const latest = item && byId.get(item.id);
                if (!item || !latest) continue;
                item.seasonRuleOk = latest.seasonRuleOk;
                updateSeasonCheckField(field, item);
            }
            updateText(main.querySelector('#season-checked-score'), seasonCheckedSummary(saved));
            if (staleSeasonResultId === saved.id) staleSeasonResultId = '';
            return;
        }
    } catch {
        // Leave the current results available if the refresh fails.
    }
};

const saveSeasonCheck = async (field: HTMLSelectElement, itemId: string): Promise<void> => {
    const saved = result;
    const item = saved?.items.find(entry => entry.id === itemId);
    const feedback = field.parentElement?.nextElementSibling;
    if (!saved || cards.get(itemId)?.kind !== 'season' || !item || !feedback) return;

    const key = seasonCheckKey(saved.id, itemId);
    if (pendingSeasonValues.has(key)) return;
    const correct = field.value === '' ? null : field.value === 'true';
    pendingSeasonValues.set(key, seasonCheckValue(correct ?? undefined));
    field.disabled = true;
    feedback.textContent = 'Mentés…';
    let success = false;
    try {
        const write = pendingSeasonCheck.catch(() => undefined)
            .then(() => api<null>({ action: 'seasonRuleCheck', id: saved.id, itemId, correct }));
        pendingSeasonCheck = write;
        await write;
        item.seasonRuleOk = correct ?? undefined;
        success = true;
    } catch {
        // The result still contains the last confirmed value.
    } finally {
        pendingSeasonValues.delete(key);
    }

    if (route() !== 'eredmeny' || result?.id !== saved.id || (requestedResult() && requestedResult() !== saved.id)) return;
    const currentItem = result.items.find(entry => entry.id === itemId);
    const currentField = Array.from(main.querySelectorAll<HTMLSelectElement>('[data-season-check]'))
        .find(select => select.dataset.seasonCheck === itemId);
    if (!currentItem || !currentField) return;
    if (success) currentItem.seasonRuleOk = item.seasonRuleOk;
    updateSeasonCheckField(currentField, currentItem);
    currentField.disabled = false;
    const currentFeedback = currentField.parentElement?.nextElementSibling;
    if (currentFeedback) currentFeedback.textContent = success ? 'Mentve' : 'A jelölés mentése sikertelen. Próbáld újra.';
    const score = main.querySelector('#season-checked-score');
    if (score) score.textContent = seasonCheckedSummary(result);
    main.querySelector('#result-review-action')?.toggleAttribute('hidden', progress.review.length === 0);
};

const focusQuizHeading = (): boolean => {
    const heading = main.querySelector<HTMLElement>('.quiz h1[tabindex="-1"]');
    if (!heading) return false;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'nearest' });
    return true;
};

const finish = async (focusHeading = true, candidate = draft): Promise<void> => {
    if (!candidate || savingRounds.has(candidate.id)) return;
    // Another tab can save just before the clock expires, while its storage event is still queued.
    const latest = candidate.mode === 'mock' ? readStoredRound(roundKey('mock')) : undefined;
    if (latest?.mode === 'mock' && latest.id !== candidate.id) {
        draftStore.rounds.mock = latest;
        if (draft?.id === candidate.id) {
            draft = latest;
            if (route() === 'kor') render();
        }
        return;
    }
    const round = latest?.mode === 'mock' ? latest : candidate;
    const { mode, id, ids, answers, ageAnswers, seasonRuleAnswers, writtenPool } = round;
    const showingRound = (): boolean => route() === 'kor' && draft?.id === id;
    savingRounds.add(id);
    failedRounds.delete(id);
    round.complete = true;
    if (draft?.id === id) draft = round;
    storeRound(round);
    if (showingRound()) {
        render();
        if (focusHeading) focusQuizHeading();
    }
    try {
        const reply = await api<Result>({
            action: 'attempt', id, mode, writtenPool, items: ids.map(item => ({
                id: item, answer: answers[item] ?? '',
                ...(asksPhotoAge(round, item) ? { ageAnswer: ageAnswers?.[item] ?? '' } : {}),
                ...(cards.get(item)?.kind === 'season' ? { seasonRuleAnswer: seasonRuleAnswers?.[item] ?? '' } : {}),
            })),
        });
        const view = route();
        const showResult = showingRound();
        removeDraft(mode, id);
        if (showResult) {
            result = reply.result;
            location.hash = `eredmeny/${id}`;
        } else if (view === 'eredmeny') {
            const displayedResultId = requestedResult() || result?.id;
            if (!displayedResultId || displayedResultId === id) {
                result = reply.result;
                render();
            } else {
                main.querySelector('#result-review-action')?.toggleAttribute('hidden', progress.review.length === 0);
            }
        } else if (view === 'gyakorlas' || (view === 'kor' && !draft)) {
            updatePracticeView();
        } else {
            updateProgressView();
        }
    } catch {
        failedRounds.add(id);
    } finally {
        savingRounds.delete(id);
        if (failedRounds.has(id) && showingRound()) {
            const focusRetry = main.contains(document.activeElement);
            render();
            if (focusRetry) main.querySelector<HTMLElement>('[data-action="retry"]')?.focus();
        }
    }
};

const next = (focusHeading = true): void => {
    if (!draft || draft.complete) return;
    clearQuizForm(draft.id);
    if (draft.index + 1 === draft.ids.length) {
        void finish(focusHeading);
        return;
    }
    draft.index++;
    if (data.modes[draft.mode].each) draft.deadline = 0;
    persist();
    render();
    if (focusHeading && route() === 'kor') focusQuizHeading();
};

const editableMock = (current: Draft): Draft | undefined => {
    const saved = readStoredRound(roundKey('mock'));
    if (saved?.mode !== 'mock') return current;
    draftStore.rounds.mock = saved;
    draft = saved;
    if (saved.id === current.id && !saved.complete) return saved;
    render();
    return undefined;
};

const moveMockQuestion = (index: number): void => {
    if (!draft || draft.mode !== 'mock' || draft.complete || !Number.isInteger(index) || !draft.ids[index]) return;
    const item = draft.ids[index];
    const round = editableMock(draft);
    if (!round) return;
    if (Date.now() >= round.deadline) {
        tick();
        return;
    }
    const position = round.ids.indexOf(item);
    if (position >= 0) {
        round.index = position;
        persist();
    }
    render();
    focusQuizHeading();
};

const answer = (value: string, { age = '', seasonRule = '' } = {}): void => {
    if (!draft || draft.complete) return;
    const item = draft.ids[draft.index];
    if (draft.mode === 'mock') {
        const round = editableMock(draft);
        if (!round) return;
        if (Date.now() >= round.deadline) {
            tick();
            return;
        }
        const position = round.ids.indexOf(item);
        if (position < 0) {
            render();
            return;
        }
        const advance = value !== '' && !round.answers[item] && position + 1 < round.ids.length;
        if (value) round.answers[item] = value;
        else delete round.answers[item];
        round.index = advance ? position + 1 : position;
        persist();
        render();
        if (advance) focusQuizHeading();
        else {
            const focus = main.querySelector<HTMLElement>('.option[aria-pressed="true"]')
                ?? main.querySelector<HTMLElement>('#quiz-question');
            focus?.focus({ preventScroll: true });
        }
        return;
    }
    if (draft.answers[item] !== undefined) return;
    if (data.modes[draft.mode].each && !draft.deadline && (value !== '' || age !== '')) return;
    if (draft.deadline && Date.now() >= draft.deadline) {
        tick();
        return;
    }
    if (draft.ageAnswers && asksPhotoAge(draft, item)) draft.ageAnswers[item] = age;
    if (seasonRule) (draft.seasonRuleAnswers ??= {})[item] = seasonRule;
    draft.answers[item] = value;
    if (data.modes[draft.mode].seconds || data.modes[draft.mode].each) next();
    else {
        clearQuizForm(draft.id);
        persist();
        render();
        main.querySelector<HTMLElement>('[data-action="next"]')?.focus({ preventScroll: true });
    }
};

const minuteClock = (milliseconds: number): string => {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const updateText = (element: HTMLElement | null, text: string): void => {
    if (element && element.textContent !== text) element.textContent = text;
};

const tick = (): void => {
    const now = Date.now();
    refreshStudyDay(now);
    const oralClock = document.querySelector<HTMLOutputElement>('#oral-clock');
    if (oralClock && oralDraw) {
        const remaining = oralDraw.deadline - now;
        const text = remaining <= 0 ? 'Lejárt a felkészülési idő' : minuteClock(remaining);
        updateText(oralClock, text);
        if (remaining <= 0 && announcedOralExpiry !== oralDraw) {
            updateText(main.querySelector<HTMLElement>('#oral-clock-status'), text);
            announcedOralExpiry = oralDraw;
        }
    }
    const inQuiz = route() === 'kor';
    const mock = draftStore.rounds.mock;
    if (mock && !mock.complete && mock.deadline <= now && (!inQuiz || draft?.id !== mock.id)) {
        void finish(false, mock);
    }
    if (!draft || draft.complete || !inQuiz) return;
    const clock = document.querySelector<HTMLOutputElement>('#quiz-clock');
    if (!draft.deadline) {
        if (data.modes[draft.mode].each) updateText(clock, 'Betöltés');
        return;
    }
    updateText(clock, minuteClock(draft.deadline - now));
    if (draft.deadline > now) return;
    const focusHeading = main.contains(document.activeElement);
    if (data.modes[draft.mode].seconds) void finish(focusHeading);
    else {
        draft.answers[draft.ids[draft.index]] = '';
        next(focusHeading);
    }
};

const pages: Record<View, () => string> = {
    kezdolap: home, utiterve: roadmap, gyakorlas: practice, anyagok: materials, szobeli: oral,
    haladas: history, forrasok: linksPage, kor: quiz, eredmeny: results,
    'not-found': () => document.querySelector<HTMLTemplateElement>('#not-found-panel')!.innerHTML,
};
const configureSeasonPicker = (picker: flatpickr.Instance): void => {
    picker.calendarContainer.classList.add('recurring-calendar');
    const month = picker.monthsDropdownContainer;
    const days = picker.daysContainer;
    if (!month || !days) return;
    month.setAttribute('aria-label', 'Hónap');
    picker.input.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        picker.open();
        month.focus();
    });
    month.addEventListener('keydown', event => {
        if (event.key === 'Escape') return;
        // Preserve the browser's native select keyboard handling.
        event.stopPropagation();
        if (event.key !== 'Tab' || event.shiftKey) return;
        const currentMonthDay = '.flatpickr-day:not(.flatpickr-disabled, .prevMonthDay, .nextMonthDay)';
        const day = days.querySelector<HTMLElement>(currentMonthDay + '.selected')
            ?? days.querySelector<HTMLElement>(currentMonthDay);
        if (!day) return;
        event.preventDefault();
        day.focus();
    });
    days.addEventListener('keydown', event => {
        if (event.key === 'Tab' && event.shiftKey) {
            event.preventDefault();
            event.stopPropagation();
            month.focus();
        } else if (event.key === ' ' && event.target instanceof HTMLElement && event.target.matches('[role="button"]')) {
            event.preventDefault();
            if (!event.repeat) event.target.click();
        }
    });
};

const loadCalendarScript = (url: string): Promise<void> => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => {
        script.remove();
        reject(new Error('A naptár betöltése sikertelen.'));
    }, { once: true });
    document.head.append(script);
});

let calendarLoading: Promise<void> | null = null;
let calendarReady = false;

const mountSeasonPickers = (root: HTMLElement): void => {
    const fields = root.querySelectorAll<HTMLInputElement>('[data-season-date]');
    if (!fields.length) return;
    if (!calendarReady) {
        if (!calendarLoading) {
            const style = document.createElement('link');
            style.rel = 'stylesheet';
            style.href = calendarAssets.style;
            document.head.append(style);
            calendarLoading = loadCalendarScript(calendarAssets.script).then(() => loadCalendarScript(calendarAssets.locale)).then(() => {
                calendarReady = true;
            }).catch(error => {
                style.remove();
                calendarLoading = null;
                throw error;
            });
        }
        void calendarLoading.then(() => {
            if (root.isConnected && root.querySelector('[data-season-date]')) mountSeasonPickers(root);
        }).catch(() => {
            // Date fields remain editable when the optional picker cannot load.
        });
        return;
    }
    const calendar = window.flatpickr;
    if (!calendar) return;
    for (const field of fields) {
        if (seasonPickers.has(field)) continue;
        const [month, day] = parseDate(field.value).split('-').map(Number);
        seasonPickers.set(field, calendar(field, {
            locale: 'hu', dateFormat: 'm.d.', ariaDateFormat: 'F j.',
            now: new Date(2000, 0, 1), minDate: new Date(2000, 0, 1), maxDate: new Date(2000, 11, 31),
            defaultDate: month ? new Date(2000, month - 1, day) : undefined,
            monthSelectorType: 'dropdown', disableMobile: true, allowInput: true,
            appendTo: field.closest<HTMLElement>('.season-date-control') ?? undefined,
            onReady: (_dates, _text, picker) => configureSeasonPicker(picker),
            onDayCreate: (_dates, _text, _picker, day: HTMLElement) => {
                // The leap year is a calendar reference and does not represent the current date.
                day.classList.remove('today');
                day.removeAttribute('aria-current');
                day.setAttribute('role', 'button');
                if (day.classList.contains('flatpickr-disabled')) day.setAttribute('aria-disabled', 'true');
                if (day.classList.contains('selected')) {
                    day.setAttribute('aria-label', `${day.getAttribute('aria-label')}, kiválasztva`);
                }
            },
        }));
    }
};

const removeSeasonPickers = (root: ParentNode): void => {
    for (const [field, picker] of seasonPickers) {
        if (root === main || (root instanceof Element && root.contains(field))) {
            picker.destroy();
            seasonPickers.delete(field);
        }
    }
};

type QuizInput = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type QuizFormState = { item: string; rangeCount: number; values: (string | boolean)[] };
const quizFormSelector = '#photo-form, #season-form';
const quizFields = (root: ParentNode): NodeListOf<QuizInput> =>
    root.querySelectorAll('input[name], select[name], textarea[name]');
const isCheckbox = (field: QuizInput): field is HTMLInputElement =>
    field instanceof HTMLInputElement && field.type === 'checkbox';

const syncSeasonForm = (form: HTMLFormElement): void => {
    const periods = form.querySelector<HTMLFieldSetElement>('#season-periods')!;
    const kind = form.querySelector<HTMLSelectElement>('#season-kind')!;
    periods.hidden = periods.disabled = kind.value !== 'range';
    for (const range of periods.querySelectorAll('[data-season-range]')) {
        const end = range.querySelector<HTMLInputElement>('[name="to"]')!;
        end.disabled = range.querySelector<HTMLInputElement>('[name="last"]')!.checked;
        if (end.disabled) seasonPickers.get(end)?.close();
    }
};

const saveQuizForm = (form: HTMLFormElement | null): void => {
    if (!form || !draft) return;
    const state: QuizFormState = {
        item: draft.ids[draft.index],
        rangeCount: form.querySelectorAll('[data-season-range]').length,
        values: Array.from(quizFields(form), field => isCheckbox(field) ? field.checked : field.value),
    };
    try {
        sessionStorage.setItem(quizFormKey(draft.id), JSON.stringify(state));
    } catch {
        // The visible form remains usable with storage disabled.
    }
};

const restoreQuizForm = (): void => {
    const form = main.querySelector<HTMLFormElement>(quizFormSelector);
    if (!form || !draft) return;
    let saved: QuizFormState | null;
    try {
        saved = JSON.parse(sessionStorage.getItem(quizFormKey(draft.id)) ?? 'null');
    } catch {
        return;
    }
    if (saved?.item !== draft.ids[draft.index] || !Array.isArray(saved.values)) return;
    const firstRange = form.querySelector('[data-season-range]');
    const extraRanges = saved.rangeCount - (firstRange ? 1 : 0);
    if (!Number.isSafeInteger(extraRanges) || extraRanges < 0 || (!firstRange && extraRanges !== 0)) return;
    const expectedFields = quizFields(form).length + (firstRange ? quizFields(firstRange).length * extraRanges : 0);
    if (saved.values.length !== expectedFields) return;
    if (extraRanges) form.querySelector('#season-ranges')!.insertAdjacentHTML('beforeend', seasonRange(true).repeat(extraRanges));
    quizFields(form).forEach((field, index) => {
        const value = saved.values[index];
        if (isCheckbox(field)) field.checked = value === true;
        else if (typeof value === 'string') field.value = value;
    });
    if (firstRange) syncSeasonForm(form);
};

const captureQuizForm = (event: Event): void => {
    if (event.target instanceof HTMLElement) saveQuizForm(event.target.closest(quizFormSelector));
};

const startPhotoClock = (image: HTMLImageElement): void => {
    if (document.hidden || !image.isConnected || route() !== 'kor'
        || !draft || draft.complete || draft.deadline) return;
    const seconds = data.modes[draft.mode].each;
    if (!seconds) return;
    draft.deadline = Date.now() + seconds * 1000;
    persist();
    tick();
};

const watchQuizPhoto = (): void => {
    const image = main.querySelector<HTMLImageElement>('#quiz-photo');
    if (!draft || draft.complete || !image) return;
    const failed = (): void => {
        const status = main.querySelector<HTMLElement>('#photo-load-error');
        if (!image.isConnected || !status) return;
        status.hidden = false;
    };
    if (image.complete) {
        if (image.naturalWidth > 0) startPhotoClock(image);
        else failed();
    } else {
        image.addEventListener('load', () => startPhotoClock(image), { once: true });
        image.addEventListener('error', failed, { once: true });
    }
};

const render = (): void => {
    const view = route();
    const oralTarget = oralReference();
    if (oralTarget && oralNumber !== oralTarget.number) selectOral(oralTarget.number);
    const reference = materialReference();
    if (reference?.kind === 'kerdes') {
        selectBankQuestion(reference.number);
    } else if (reference?.kind === 'foto') {
        photoNumber = reference.number;
        if (photoFilter !== 'all' && !filteredPhotoNumbers().includes(photoNumber)) photoFilter = 'all';
    }
    const openOralIndexes = view === 'szobeli' ? [...main.querySelectorAll<HTMLDetailsElement>('.oral-index')].map(index => index.open) : [];
    const current = view === 'kor' || view === 'eredmeny' ? 'gyakorlas' : view;
    for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-route]')) {
        if (link.dataset.route === current) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }
    removeSeasonPickers(main);
    if (view === 'kezdolap') {
        homeHero.hidden = false;
        homePrimary.dataset.action = draft ? 'resume' : 'start-test';
        homePrimary.textContent = draft ? `${data.modes[draft.mode].name} folytatása` : 'Napi gyakorlás';
        homeContent.innerHTML = home();
        if (!homeContent.isConnected) {
            if (homeHero.parentElement === main) main.append(homeContent);
            else main.replaceChildren(homeHero, homeContent);
        }
    } else {
        main.innerHTML = pages[view]();
    }
    if (openOralIndexes.length) main.querySelectorAll<HTMLDetailsElement>('.oral-index').forEach((index, position) => {
        index.open = openOralIndexes[position] ?? false;
    });
    restoreQuizForm();
    mountSeasonPickers(main);
    if (view === 'kor') watchQuizPhoto();
    tick();
};

const updateProgressView = (): void => {
    const view = route();
    if (view === 'eredmeny') {
        main.querySelector('#result-review-action')?.toggleAttribute('hidden', progress.review.length === 0);
        return;
    }
    if (view === 'szobeli') {
        updateOralProgressView();
        return;
    }
    if (view === 'anyagok') {
        if (bankFilter !== 'all' && bankFilter !== 'unanswered') return;
        const active = document.activeElement;
        const action = main.querySelector<HTMLButtonElement>('#bank-index button:focus')?.dataset.action;
        const numbers = filteredBankNumbers();
        ensureVisibleBankPage(numbers);
        updateBankIndex(numbers);
        const filter = main.querySelector<HTMLSelectElement>('#bank-filter');
        if (action) {
            const question = main.querySelector<HTMLButtonElement>(`#bank-index [data-action="${action}"]`);
            (question ?? filter)?.focus({ preventScroll: true });
        } else if (active instanceof HTMLSelectElement && active.id === 'bank-page' && active.disabled) {
            filter?.focus({ preventScroll: true });
        }
        return;
    }
    if (view === 'kezdolap') {
        const goal = main.querySelector<HTMLElement>('#daily-goal');
        if (goal) {
            const today = dateKey.format(Date.now());
            goal.dataset.day = today;
            goal.innerHTML = dailyContent(today);
        }
        const resume = main.querySelector<HTMLButtonElement>('[data-action="resume"]');
        if (resume && !draft) {
            resume.dataset.action = 'start-test';
            resume.textContent = 'Napi gyakorlás';
        }
        return;
    }
    if (!progressViews.has(view)) return;

    const focused = main.querySelector<HTMLElement>(':focus');
    const href = focused?.getAttribute('href');
    const action = focused?.dataset.action;
    const milestones = [...main.querySelectorAll<HTMLDetailsElement>('.milestone-targets')];
    const focusedMilestone = milestones.findIndex(milestone => milestone.firstElementChild === focused);
    const activeMilestone = milestones.findIndex(milestone => milestone.closest('.road-card.active'));
    render();
    const updatedMilestones = main.querySelectorAll<HTMLDetailsElement>('.milestone-targets');
    updatedMilestones.forEach((milestone, index) => {
        const newlyActive = activeMilestone !== index && milestone.closest('.road-card.active');
        if (milestones[index] && !newlyActive) milestone.open = milestones[index].open;
    });
    const nextFocus = focusedMilestone >= 0 ? updatedMilestones[focusedMilestone]?.querySelector<HTMLElement>('summary')
        : [...main.querySelectorAll<HTMLElement>('a[href], button[data-action]')].find(control =>
            (href && control.getAttribute('href') === href) || (action && control.dataset.action === action));
    nextFocus?.focus({ preventScroll: true });
};

const updatePracticeView = (): void => {
    const topic = main.querySelector<HTMLSelectElement>('#test-topic');
    const selectedTopic = topic?.value;
    const topicFocused = topic === document.activeElement;
    render();
    const updatedTopic = main.querySelector<HTMLSelectElement>('#test-topic');
    if (updatedTopic && selectedTopic !== undefined) {
        updatedTopic.value = selectedTopic;
        if (topicFocused) updatedTopic.focus({ preventScroll: true });
    }
};

const refreshSharedProgress = async (): Promise<void> => {
    const revision = progressRevision;
    if (!progressNeedsRefresh || !progressViews.has(route()) || revision === progressReadInFlight) return;
    progressReadInFlight = revision;
    try {
        const response = await requestJson<Progress>('api.php?progress=1');
        if (!response.ok || revision !== progressRevision) return;
        progress = response.value;
        progressNeedsRefresh = false;
        updateProgressView();
    } catch {
        // Keep the last saved view and retry on the next navigation or change.
    } finally {
        if (progressReadInFlight === revision) progressReadInFlight = null;
    }
};

const cancelRecording = (): void => {
    recordingRequest = null;
    const active = recording;
    recording = null;
    if (active && active.state !== 'inactive') active.stop();
    active?.stream.getTracks().forEach(track => track.stop());
};

const clearRecording = (): void => {
    cancelRecording();
    if (oralAudio) URL.revokeObjectURL(oralAudio);
    oralAudio = '';
    oralAudioError = '';
};

const updateOralRecording = (): void => {
    const controls = main.querySelector('#oral-recording-controls');
    if (!controls) return;
    const focused = controls.contains(document.activeElement);
    controls.innerHTML = oralRecordingControls();
    const player = controls.parentElement?.querySelector<HTMLAudioElement>('audio');
    if (oralAudio && !player) controls.insertAdjacentHTML('afterend', oralRecordingPlayer());
    if (player && player.getAttribute('src') !== oralAudio) player.src = oralAudio;
    if (focused) controls.querySelector<HTMLElement>('button, [tabindex="-1"]')?.focus({ preventScroll: true });
};

const startRecording = async (): Promise<void> => {
    if (recording || recordingRequest) return;
    const request = {};
    recordingRequest = request;
    oralAudioError = '';
    updateOralRecording();
    let stream: MediaStream | undefined;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (recordingRequest !== request || route() !== 'szobeli') {
            stream.getTracks().forEach(track => track.stop());
            return;
        }
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.addEventListener('dataavailable', event => {
            if (event.data.size) chunks.push(event.data);
        });
        recorder.addEventListener('error', () => {
            if (recording !== recorder) return;
            recording = null;
            recorder.stream.getTracks().forEach(track => track.stop());
            oralAudioError = 'A hangfelvétel megszakadt. Indíts új felvételt.';
            updateOralRecording();
        }, { once: true });
        recorder.addEventListener('stop', () => {
            if (recording !== recorder) return;
            recording = null;
            recorder.stream.getTracks().forEach(track => track.stop());
            if (chunks.length) {
                const nextAudio = URL.createObjectURL(new Blob(chunks, { type: chunks[0].type || recorder.mimeType }));
                if (oralAudio) URL.revokeObjectURL(oralAudio);
                oralAudio = nextAudio;
            } else {
                oralAudioError = 'A mikrofon nem rögzített hangot.';
            }
            updateOralRecording();
        }, { once: true });
        recorder.start();
        recording = recorder;
        const player = main.querySelector<HTMLAudioElement>('.oral-recorder audio');
        if (player && !player.paused) player.pause();
    } catch {
        stream?.getTracks().forEach(track => track.stop());
        if (recordingRequest === request) oralAudioError = 'A mikrofont nem sikerült elindítani. Ellenőrizd a böngésző engedélyét.';
    }
    if (recordingRequest === request) {
        recordingRequest = null;
        updateOralRecording();
    }
};

const markOral = async (control: HTMLButtonElement): Promise<void> => {
    control.disabled = true;
    const number = oralNumber;
    const feedback = main.querySelector<HTMLElement>('#oral-feedback')!;
    feedback.textContent = '';
    try {
        const reply = await api<null>({ action: 'oral', number, complete: !progress.oral.includes(number) });
        const checked = reply.progress.oral.includes(number);
        const marks = new Set(progress.oral);
        if (checked) marks.add(number);
        else marks.delete(number);
        progress.oral = [...marks];
        if (route() !== 'szobeli') {
            if (['kezdolap', 'utiterve', 'haladas'].includes(route())) render();
            return;
        }
        updateOralProgressView();
    } catch {
        feedback.textContent = 'Az állapot mentése nem sikerült.';
    } finally {
        control.disabled = false;
    }
};

const printPhoto = async (control: HTMLButtonElement): Promise<void> => {
    const preview = control.closest<HTMLElement>('#photo-preview');
    const image = preview?.querySelector('img');
    const status = preview?.querySelector<HTMLElement>('#photo-print-status');
    if (!image || !status) return;
    control.disabled = true;
    status.textContent = '';
    try {
        image.loading = 'eager';
        await image.decode();
        if (!image.isConnected) return;
        document.body.classList.add('print-photo');
        window.print();
    } catch {
        document.body.classList.remove('print-photo');
        status.textContent = 'A kép nyomtatása nem sikerült. Próbáld újra.';
    } finally {
        control.disabled = false;
    }
};

const expandedForPrint = new Set<HTMLDetailsElement>();
window.addEventListener('beforeprint', () => {
    if (document.body.classList.contains('print-photo')) return;
    const printableNotes = '.result-list > details, .bank-preview > details, .oral-answer > details';
    for (const details of main.querySelectorAll<HTMLDetailsElement>(`:is(${printableNotes}):not([open])`)) {
        details.open = true;
        expandedForPrint.add(details);
    }
    for (const image of main.querySelectorAll<HTMLImageElement>('.result-list img[loading="lazy"]')) image.loading = 'eager';
});
window.addEventListener('afterprint', () => {
    document.body.classList.remove('print-photo');
    for (const details of expandedForPrint) details.open = false;
    expandedForPrint.clear();
});

main.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement | HTMLAnchorElement>('button[data-action], #home-primary[data-action]');
    if (!target) return;
    if (target instanceof HTMLAnchorElement) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
    }
    const action = target.dataset.action!;
    const bankNumber = /^bank-(?:open-)?(\d+)$/.exec(action)?.[1];
    if (action.startsWith('start-')) start(action.slice(6) as Mode);
    else if (action === 'test-unanswered') start('test', true);
    else if (bankNumber) {
        const previousPage = bankPage;
        const previousFilter = bankFilter;
        selectBankQuestion(Number(bankNumber));
        if (bankPage !== previousPage || bankFilter !== previousFilter) {
            main.querySelector<HTMLSelectElement>('#bank-filter')!.value = bankFilter;
            updateBankIndex(filteredBankNumbers());
        }
        main.querySelector('#bank-preview')!.innerHTML = bankPreview();
        window.history.replaceState(null, '', `#anyagok/kerdes/${bankQuestion}`);
        main.querySelector<HTMLElement>('#bank-preview-title')?.focus();
    }
    else if (action.startsWith('answer-') && draft) {
        const selected = cards.get(draft.ids[draft.index])?.options?.[Number(action.slice(7))];
        if (selected !== undefined) answer(selected);
    } else if (action.startsWith('mock-question-')) moveMockQuestion(Number(action.slice('mock-question-'.length)));
    else if (action === 'mock-clear' && draft?.mode === 'mock') answer('');
    else if (action === 'mock-submit' && draft?.mode === 'mock') void finish();
    else if (action === 'resume') {
        if (draft) resumeRound(draft.mode);
    } else if (action === 'reload-result') void loadResult();
    else if (action === 'retry') void finish();
    else if (action.startsWith('discard-')) {
        const mode = action.slice(8) as Mode;
        const saved = draftStore.rounds[mode];
        if (!saved || saved.complete) return;
        removeDraft(mode, saved.id);
        render();
    }
    else if (action === 'photo-retry') {
        const image = main.querySelector<HTMLImageElement>('#quiz-photo');
        if (image) {
            const replacement = image.cloneNode(false) as HTMLImageElement;
            const url = new URL(image.src);
            url.searchParams.set('retry', String(Date.now()));
            replacement.src = url.href;
            image.replaceWith(replacement);
            main.querySelector<HTMLElement>('#photo-load-error')!.hidden = true;
            watchQuizPhoto();
        }
    }
    else if (action === 'photo-print' && target instanceof HTMLButtonElement) void printPhoto(target);
    else if (action === 'next') next();
    else if (action === 'skip') {
        const form = main.querySelector<HTMLFormElement>('#season-form');
        const seasonRule = form ? readSeasonRule(form) : '';
        if (seasonRule !== null) answer('', { seasonRule });
    } else if (action === 'season-add') {
        const ranges = main.querySelector('#season-ranges')!;
        ranges.insertAdjacentHTML('beforeend', seasonRange(true));
        const range = ranges.lastElementChild as HTMLElement;
        mountSeasonPickers(range);
        captureQuizForm(event);
        range.querySelector('input')?.focus();
    } else if (action === 'season-remove') {
        const range = target.closest('[data-season-range]')!;
        removeSeasonPickers(range);
        range.remove();
        const addButton = main.querySelector<HTMLButtonElement>('[data-action="season-add"]');
        saveQuizForm(addButton?.form ?? null);
        addButton?.focus();
    }
    else if (action === 'oral-mark' && target instanceof HTMLButtonElement) void markOral(target);
    else if (action === 'oral-record') void startRecording();
    else if (action === 'oral-record-stop' && recording && recording.state !== 'inactive') recording.stop();
    else if (action === 'oral-draw' || action === 'oral-review-draw') {
        const tickets = action === 'oral-review-draw' ? oralReviewTickets() : oralTickets;
        if (tickets.length === 0) return;
        const number = tickets[Math.floor(Math.random() * tickets.length)];
        selectOral(number, Date.now() + oralPreparationMinutes * 60_000);
        window.history.replaceState(null, '', `#szobeli/${number}`);
        render();
        main.querySelector<HTMLElement>('#oral-title')?.focus();
    } else if ((action === 'oral-resume' && oralDraw) || /^oral-\d+$/.test(action)) {
        const number = action === 'oral-resume' ? oralDraw!.number : Number(action.slice(5));
        window.history.replaceState(null, '', `#szobeli/${number}`);
        if (number !== oralNumber) {
            selectOral(number);
            render();
        }
        main.querySelector<HTMLElement>('#oral-title')?.focus();
    }
});

const parseDate = (value: string): string => {
    const match = /^(\d{1,2})\s*[-.,/]\s*(\d{1,2})\.?$/.exec(value.trim());
    if (!match) return '';
    const month = Number(match[1]);
    const day = Number(match[2]);
    if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(2000, month, 0)).getUTCDate()) return '';
    return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

main.addEventListener('input', captureQuizForm);
main.addEventListener('change', event => {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    if (field instanceof HTMLSelectElement && field.dataset.seasonCheck) {
        void saveSeasonCheck(field, field.dataset.seasonCheck);
    } else if (field.id === 'bank-filter') {
        if (!Object.hasOwn(bankFilterLabels, field.value)) return;
        bankFilter = field.value as BankFilter;
        const numbers = filteredBankNumbers();
        if (bankQuestion !== null && !numbers.includes(bankQuestion)) {
            bankQuestion = null;
            main.querySelector('#bank-preview')!.innerHTML = '';
            if (materialReference()?.kind === 'kerdes') window.history.replaceState(null, '', '#anyagok');
        }
        ensureVisibleBankPage(numbers);
        updateBankIndex(numbers);
    } else if (field.id === 'bank-page') {
        bankPage = Number(field.value);
        bankQuestion = null;
        main.querySelector('#bank-index')!.innerHTML = bankIndex(filteredBankNumbers());
        main.querySelector('#bank-preview')!.innerHTML = '';
        if (materialReference()?.kind === 'kerdes') window.history.replaceState(null, '', '#anyagok');
    } else if (field.id === 'photo-filter') {
        if (!Object.hasOwn(photoFilterLabels, field.value)) return;
        photoFilter = field.value as PhotoFilter;
        const numbers = filteredPhotoNumbers();
        selectVisiblePhoto(numbers);
        const index = main.querySelector<HTMLSelectElement>('#photo-index')!;
        index.disabled = numbers.length === 0;
        index.innerHTML = photoIndexOptions(numbers);
        main.querySelector('#photo-preview')!.innerHTML = photoPreview();
        if (materialReference()?.kind === 'foto') {
            window.history.replaceState(null, '', photoNumber === null ? '#anyagok' : `#anyagok/foto/${photoNumber}`);
        }
    } else if (field.id === 'photo-index' && field.value) {
        photoNumber = Number(field.value);
        main.querySelector('#photo-preview')!.innerHTML = photoPreview();
        window.history.replaceState(null, '', `#anyagok/foto/${photoNumber}`);
    } else if (field.form?.id === 'oral-check-form' && field.name.startsWith('part-')) {
        const number = Number(field.form.dataset.number);
        const part = Number(field.name.slice(5));
        const value = field.value === '' ? null : field.value === 'true';
        writeOralCheckDraft(number, { ...readOralCheckDraft(number), [part]: value });
        field.form.querySelector('#oral-check-status')!.textContent = oralCheckStatus(number);
    } else if (field.id === 'oral-coverage-filter') {
        oralCoverageFilter = field.value === 'complete' || field.value === 'incomplete' ? field.value : 'all';
        main.querySelector('#oral-ticket-grid')!.innerHTML = oralTicketGrid();
    } else if (field.form && (field.id === 'season-kind' || field.name === 'last')) {
        syncSeasonForm(field.form);
    }
    captureQuizForm(event);
});

main.addEventListener('submit', event => {
    const form = event.target as HTMLFormElement;
    if (form.id === 'oral-check-form') {
        event.preventDefault();
        void saveOralCheck(form);
        return;
    }
    if (form.id !== 'season-form' && form.id !== 'photo-form') return;
    event.preventDefault();
    const values = new FormData(form);
    if (form.id === 'photo-form') {
        const species = String(values.get('species') ?? '').trim();
        const age = String(values.get('age') ?? '');
        if (normalizeSpecies(species) || age) answer(species, { age });
        else form.querySelector('#photo-error')!.textContent = 'Írd be a faj nevét.';
        return;
    }
    const kind = String(values.get('kind'));
    const seasonRule = readSeasonRule(form);
    if (seasonRule === null) return;
    if (kind === 'all' || kind === 'none') {
        answer(kind, { seasonRule });
        return;
    }
    const ranges = Array.from(form.querySelectorAll('[data-season-range]'), range => {
        const from = parseDate(range.querySelector<HTMLInputElement>('[name="from"]')!.value);
        const last = range.querySelector<HTMLInputElement>('[name="last"]')!.checked;
        const to = last ? '02-end' : parseDate(range.querySelector<HTMLInputElement>('[name="to"]')!.value);
        return from && to ? `${from}|${to}` : '';
    });
    if (ranges.every(Boolean)) answer(sortSeasonRanges(ranges.join(';')), { seasonRule });
    else form.querySelector('#season-error')!.textContent = 'Minden időszakhoz válassz kezdő- és zárónapot.';
});

document.addEventListener('keydown', event => {
    if (mobileMenuIsOpen() || route() !== 'kor' || event.altKey || event.ctrlKey || event.metaKey || event.repeat
        || !(event.target instanceof HTMLElement) || !event.target.matches('.option')) return;
    if (/^[1-3]$/.test(event.key)) main.querySelector<HTMLButtonElement>(`[data-action="answer-${Number(event.key) - 1}"]`)?.click();
});

window.addEventListener('storage', event => {
    if (event.key === progressChangeKey && event.newValue !== null) {
        progressNeedsRefresh = true;
        progressRevision++;
        const [id, change] = event.newValue.split('/');
        if (change && (id === result?.id || id === requestedResult())) {
            staleSeasonResultId = id;
            if (route() === 'eredmeny' && result?.id === id) void refreshSeasonResult(result);
        }
        void refreshSharedProgress();
        return;
    }
    const mode = modeNames.find(name => event.key === roundKey(name));
    if (!mode) return;
    const previous = draftStore.rounds[mode];
    const saved = readStoredRound(roundKey(mode));
    const current = saved?.mode === mode ? saved : undefined;
    if (current) draftStore.rounds[mode] = current;
    else delete draftStore.rounds[mode];

    const activeRoundChanged = draft?.mode === mode && !savingRounds.has(draft.id);
    if (activeRoundChanged) draft = current ?? null;
    const view = route();
    const availabilityChanged = Boolean(previous) !== Boolean(current);
    if ((view === 'kor' && activeRoundChanged && draft)
        || (view === 'kezdolap' && activeRoundChanged && availabilityChanged)
        || (view === 'anyagok' && mode === 'seasonAll' && availabilityChanged)) {
        render();
        return;
    }

    const showsPractice = view === 'gyakorlas' || (view === 'kor' && !draft);
    if (!showsPractice || (!availabilityChanged && previous?.complete === current?.complete)) return;

    updatePracticeView();
});

const focusMaterialReference = (): boolean => {
    const reference = materialReference();
    if (!reference) return false;
    const target = main.querySelector<HTMLElement>(reference.kind === 'kerdes' ? '#bank-preview-title' : '#photo-preview');
    if (!target) return false;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
    return true;
};
const focusOralReference = (): boolean => {
    const reference = oralReference();
    if (!reference) return false;
    const target = main.querySelector<HTMLElement>(reference.part ? `#oral-part-${reference.part}` : '#oral-title');
    if (!target) return false;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
    return true;
};

window.addEventListener('hashchange', () => {
    const oralTarget = oralReference();
    if (oralTarget && main.querySelector<HTMLElement>('#oral-check-form')?.dataset.number === String(oralTarget.number)
        && focusOralReference()) return;
    if (route() !== 'szobeli') clearRecording();
    render();
    void loadResult();
    void refreshSharedProgress();
    if (!focusMaterialReference() && !focusOralReference()) {
        window.scrollTo(0, 0);
        const view = route();
        if ((view !== 'kor' && view !== 'eredmeny') || !focusQuizHeading()) main.focus({ preventScroll: true });
    }
});
window.addEventListener('pagehide', () => {
    if (!recording && !recordingRequest) return;
    oralAudioError = recording ? 'A felvétel az oldal elhagyásakor megszakadt.'
        : 'A mikrofonengedély kérése az oldal elhagyásakor megszakadt.';
    cancelRecording();
    updateOralRecording();
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    tick();
    if (route() === 'eredmeny' && result?.id === staleSeasonResultId) void refreshSeasonResult(result);
    void refreshSharedProgress();
    const image = main.querySelector<HTMLImageElement>('#quiz-photo');
    if (image?.complete && image.naturalWidth > 0) startPhotoClock(image);
});
render();
focusMaterialReference();
focusOralReference();
void loadResult();
if (route() === 'kor' && draft?.complete) void finish();
window.setInterval(tick, 1000);
