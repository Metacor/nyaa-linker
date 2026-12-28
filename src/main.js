let hotkeyListener, cardType, mbElmLis, mbHandled, mbLastHref, kitsuRun, kitsuObs;
/mangabaka\.(dev|org)/.test(location.href) && ((mbHandled = new Set()), (mbLastHref = location.href));
chrome.runtime.onMessage.addListener((request) => request.type === 'tabUpdated' && init());

async function init() {
    if (!chrome.runtime?.id) return;
    const loadUserSettings = await new Promise((resolve) => {
        chrome.storage.sync.get('settings', (res) => {
            resolve(res);
        });
    });

    const settings = loadUserSettings.settings;
    searchNyaa(settings);
}

async function searchNyaa(settings) {
    const domain = window.location.href;
    let media = window.location.pathname.includes('/manga/') ? 'manga' : 'anime';
    let titleJap, titleEng, btnSpace, btn, cardFlag, isSpicy;
    let categorySetting = settings.category_setting;
    let queryType = settings.query_setting;
    let hotkeyQueryType = settings.hotkey_query_setting;
    let customQuery = settings.custom_text_toggle_setting ? settings.custom_text_setting : '';

    const setCategory = (cat) => {
        if (media === 'manga') {
            const categories = { '0_0': '3_0', '1_2': '3_1', '1_3': '3_2', '1_4': '3_3' };
            return categories[cat];
        } else {
            return cat;
        }
    };

    categorySetting = setCategory(settings.category_setting);

    function createBtn(btnSpace) {
        !cardFlag && document.querySelector('.nyaaBtn') && document.querySelectorAll('.nyaaBtn').forEach((e) => e.remove()), (cardFlag = true);
        btn = btnSpace.appendChild(document.createElement('a'));
        btn.classList.add('nyaaBtn');
        settings.hide_button_setting && (btn.style.display = 'none');
    }

    function createSearch(query) {
        let subDomain, siteText;
        isSpicy
            ? ((subDomain = 'Sukebei.'), (siteText = 'Sukebei'), media === 'manga' ? (categorySetting = '0_0') : (categorySetting = '1_1'))
            : ((subDomain = ''), (siteText = 'Nyaa'));

        !btn.title && (btn.textContent = `Search on ${siteText}`);
        query && (query.includes('&') || query.includes('+')) && (query = query.replace(/&/g, '%26').replace(/\+/g, '%2B'));
        btn.href = `https://${subDomain}nyaa.si/?f=${settings.filter_setting}&c=${categorySetting}&q=${query}${customQuery}&s=${settings.sort_setting}&o=${settings.order_setting}`;
        btn.target = '_blank';
        startHotkeyListener();
    }

    function startHotkeyListener() {
        hotkeyListener && document.removeEventListener('keydown', hotkeyListener);
        hotkeyListener = (e) => {
            if (cardType || !btn) return;
            const validModifier = settings.hotkey_modifier_setting ? e[settings.hotkey_modifier_setting] : !e.ctrlKey && !e.shiftKey && !e.altKey;

            if (validModifier && e.key.toLowerCase() === settings.hotkey_key_setting) {
                settings.hotkey_query_setting !== 'inherit' && createSearch(getQuery(titleJap, titleEng, hotkeyQueryType));
                e.preventDefault();
                btn.dispatchEvent(new MouseEvent('click', { ctrlKey: settings.focus_setting }));
                createSearch(getQuery(titleJap, titleEng, queryType));
            }
        };
        document.addEventListener('keydown', hotkeyListener);
    }

    switch (true) {
        case domain.includes(`myanimelist.net`):
            const malMain = new RegExp(`myanimelist\\.net/${media}/\\d+`);
            if (malMain.test(domain)) {
                const engCheck = document.querySelector('.title-english');
                engCheck && (titleEng = engCheck.textContent);

                if (media === 'manga') {
                    const titleElm = document.querySelector('[itemprop="name"]');
                    titleJap = titleElm.textContent;
                    if (engCheck) {
                        engCheck.textContent = '';
                        titleJap = titleElm.textContent;
                        engCheck.textContent = titleEng;
                    }
                } else {
                    titleJap = document.querySelector('.title-name').textContent;
                }

                isSpicy = [...document.querySelectorAll('span[itemprop="genre"]')].some((el) => el.textContent.trim().toLowerCase() === 'hentai');

                btnSpace = document.getElementById('broadcast-block') || document.querySelector('.leftside').children[0];
                createBtn(btnSpace);
                btn.style.marginTop = '4px';
                btn.classList.add('left-info-block-broadcast-button');
                createSearch(getQuery(titleJap, titleEng, queryType));
            }

            const cardPaths = ['/genre', '/season', '/magazine', '/adapted'];
            if (cardPaths.some((path) => domain.includes(path))) {
                if (domain.includes('/adapted') && document.querySelector('.list.on')) return;

                for (const card of document.querySelectorAll('.seasonal-anime')) {
                    cardType = true;
                    titleJap = card.querySelector('.title h2').innerText;
                    titleEng = card.querySelector('.title h3')?.innerText;
                    isSpicy = [...card.querySelectorAll('.explicit a')].some((el) => el.title.toLowerCase().includes('hentai'));
                    !isSpicy && (categorySetting = setCategory(settings.category_setting));

                    createBtn(card.querySelector('.broadcast'));
                    btn.title = 'Search on Nyaa';
                    btn.style.background = 'url(https://i.imgur.com/9Fr2BRG.png) center/20px no-repeat';
                    btn.style.padding = '0 11px';
                    isSpicy && ((btn.title = 'Search on Sukebei'), (btn.style.border = '2px solid #ff80b0'), (btn.style.borderRadius = '50%'));
                    createSearch(getQuery(titleJap, titleEng, queryType));
                }
            }
            break;

        case domain.includes(`anime-planet.com/${media}/`) && !domain.endsWith(`/${media}/`):
            const skipPages = {
                generic: ['all', 'recommendations', 'tags'],
                anime: ['top-anime', 'seasons', 'watch-online', 'studios'],
                manga: ['top-manga', 'read-online', 'publishers', 'magazines', 'webtoons', 'light-novels'],
            };
            const pathSegment = domain.split(`/${media}/`)[1]?.split('/')[0].split('?')[0];
            if ([...skipPages.generic, ...(media === 'anime' ? skipPages.anime : skipPages.manga)].includes(pathSegment)) return;

            let titleMain = document.querySelector('[itemprop=name]').textContent;
            const subPage = location.pathname.split('/')[3];
            subPage && (titleMain = titleMain.replace(new RegExp(`\\s*-\\s*.*${subPage}.*$`, 'i'), '').trim());
            titleEng = titleMain;

            const titleAlt = document.getElementsByClassName('aka')[0];
            titleJap =
                titleAlt?.innerText
                    .replace(/^Alt titles?:\s*/i, '')
                    .split(',')[0]
                    .trim() || titleMain;

            createBtn(document.querySelector('.mainEntry'));
            btn.classList.add('button');
            document.querySelectorAll('.mainEntry > .button').forEach((button) => {
                typeof button === 'object' && (button.style.width = '180px');
            });
            createSearch(getQuery(titleJap, titleEng, queryType));
            break;

        case /animenewsnetwork\.com\/encyclopedia\/(anime|manga)\.php\?id=/.test(domain):
            domain.includes('manga.php') && (media = 'manga'), (categorySetting = setCategory(settings.category_setting));
            titleEng = document.getElementById('page_header').innerText.split(' (').shift();
            for (const altTitle of document.querySelectorAll('#infotype-2 > .tab')) {
                altTitle.textContent.includes('Japanese') && !titleJap && (titleJap = altTitle.textContent.split(' (').shift());
            }
            !titleJap && titleEng && (titleJap = titleEng);

            btnSpace = document.querySelector('#big-video') ? document.querySelector('#big-video') : document.querySelector('.fright');
            createBtn(btnSpace);
            btn.style.display !== 'none' && (btn.style.display = 'flex');
            btn.style.alignItems = 'center';
            btn.style.justifyContent = 'center';
            btn.style.height = '35px';
            btn.style.borderRadius = '3px';
            btn.style.background = '#2d50a7';
            btn.style.color = '#fff';
            btn.style.border = '1px solid black';
            btn.style.textDecoration = 'none';
            btnSpace.children[0].tagName === 'TABLE' && (btn.style.marginTop = '4px');
            createSearch(getQuery(titleJap, titleEng, queryType));
            break;

        case domain.includes(`anidb.net/${media}/`):
            if (/\/\d+(\/|$)/.test(window.location.pathname)) {
                titleJap = document.querySelector(".value > [itemprop='name']").textContent;
                titleEng = document.querySelector(".value > [itemprop='alternateName']").textContent;

                isSpicy = [...document.querySelectorAll('.tagname')].some((el) => el.textContent.trim().toLowerCase() === '18 restricted');

                btnSpace = document.querySelector('.resources > .value .english').appendChild(document.createElement('div'));
                btnSpace.classList.add('icons');
                createBtn(btnSpace);
                btn.classList.add('i_icon');
                btn.style.backgroundImage = "url('https://i.imgur.com/YG6H2nF.png')";
                btn.style.backgroundSize = 'contain';
                isSpicy ? (btn.title = 'Search on Sukebei') : (btn.title = 'Search on Nyaa');
                createSearch(getQuery(titleJap, titleEng, queryType));
            }
            break;

        case domain.includes(`anilist.co/${media}/`):
            await awaitLoadOf('.sidebar .type', 'text', 'Romaji');
            for (const data of document.getElementsByClassName('type')) {
                const setTitle = data.parentNode.children[1].textContent;
                data.textContent.includes('Romaji') && (titleJap = setTitle);
                data.textContent.includes('English') && (titleEng = setTitle);
                data.textContent.includes('Genres') ? (isSpicy = setTitle.toLowerCase().includes('hentai')) : null;
            }

            createBtn(document.querySelector('.cover-wrap-inner'));
            btn.style.display !== 'none' && (btn.style.display = 'flex');
            btn.style.alignItems = 'center';
            btn.style.justifyContent = 'center';
            btn.style.height = '35px';
            btn.style.borderRadius = '3px';
            btn.style.marginBottom = '20px';
            btn.style.background = 'rgb(var(--color-blue))';
            btn.style.color = 'rgb(var(--color-white))';
            createSearch(getQuery(titleJap, titleEng, queryType));
            break;

        case domain.includes(`kitsu.app/${media}/`): {
            // Titles come from Kitsu's API, so nothing on the page is ever clicked.
            const getSlug = () => window.location.pathname.split('/')[2];
            const slug = getSlug();
            const runKey = `/${media}/${slug}|${JSON.stringify(settings)}`;
            const stillHere = () => getSlug() === slug;
            if (!slug || runKey === kitsuRun) return;
            kitsuRun = runKey;
            kitsuObs?.disconnect();

            const kitsuMedia = await fetchKitsuMedia(media, slug);
            if (kitsuMedia) {
                const { titles, canonicalTitle, ageRating } = kitsuMedia;
                titleEng = titles?.en || titles?.en_us || undefined;
                titleJap = titles?.en_jp || titleEng || canonicalTitle;
                isSpicy = ageRating === 'R18';
            } else {
                // Request failed, or the title is 18+ (Kitsu's API hides those), so read what the page shows.
                await awaitLoadOf('.media--information', 'text', 'Status');
                if (!stillHere() || runKey !== kitsuRun) return;
                let titleUsa;
                for (const data of document.querySelectorAll('.media--information > ul > li')) {
                    const text = data.textContent;
                    const value = data.querySelector('span')?.textContent.replace(/\s+/g, ' ').trim() || undefined;
                    if (/Japanese \(R[oō]maji\)/.test(text)) titleJap = value;
                    else if (text.includes('English (American)')) titleUsa = value;
                    else if (text.includes('English')) titleEng = value;
                }
                titleEng ||= titleUsa;
                titleJap ||= titleEng || document.querySelector('.media--title h3')?.textContent.trim();
                isSpicy = kitsuMedia === null;
            }

            await awaitLoadOf('.library-state', 'container');
            if (!stillHere() || runKey !== kitsuRun) return;

            createBtn(document.querySelector('.library-state'));
            btn.classList.add('button', 'button--secondary');
            btn.style.background = '#f5725f';
            btn.style.marginTop = '10px';
            createSearch(getQuery(titleJap, titleEng, queryType));

            // Kitsu redraws this box (e.g. once your library entry loads); put the button back if it goes.
            kitsuObs = new MutationObserver(() => {
                if (!stillHere()) return;
                !btn.isConnected && document.querySelector('.library-state')?.appendChild(btn);
            });
            kitsuObs.observe(document.body, { childList: true, subtree: true });
            break;
        }

        case domain.includes('livechart.me'):
            if (domain.includes(`livechart.me/${media}/`)) {
                const animeDetails = document.querySelector('[data-controller="anime-details"]');
                if (animeDetails) {
                    titleJap = animeDetails.getAttribute('data-anime-details-romaji-title') || undefined;
                    titleEng = animeDetails.getAttribute('data-anime-details-english-title') || undefined;
                } else {
                    break;
                }

                createBtn(document.querySelector('.lc-poster-col'));
                btn.classList.add('lc-btn', 'lc-btn-sm', 'lc-btn-outline');
                createSearch(getQuery(titleJap, titleEng, queryType));
            } else {
                let cardSelector, cardSpace;
                if (domain.includes('/franchises/') || domain.includes('/studios/') || domain.includes('/tags/')) {
                    cardSelector = '.lc-anime';
                    cardSpace = '.lc-anime-card--related-links';
                } else {
                    cardSelector = '.anime';
                    cardSpace = '.related-links';
                }

                for (const card of document.querySelectorAll(cardSelector)) {
                    cardType = true;
                    titleJap = card.getAttribute('data-romaji');
                    card.getAttribute('data-english') ? (titleEng = card.getAttribute('data-english')) : (titleEng = undefined);

                    createBtn(card.querySelector(cardSpace));
                    btn.style.background = 'url(https://i.imgur.com/9Fr2BRG.png) center/20px no-repeat';
                    btn.style.padding = '15px';
                    btn.style.margin = 0;
                    btn.classList.add('action-button');
                    btn.title = 'Search on Nyaa';
                    createSearch(getQuery(titleJap, titleEng, queryType));
                }
            }
            break;

        case /mangabaka\.(dev|org)/.test(domain):
            cardType = !/^\/\d+$/.test(location.pathname);
            (media = 'manga'), (categorySetting = setCategory(categorySetting));
            mbElmLis && document.removeEventListener('mb:element:ready', mbElmLis);
            mbElmLis = (elm) => {
                mbLastHref !== location.href && (mbHandled.clear(), (mbLastHref = location.href));
                handleMangabakaCard(elm.detail);
            };
            document.addEventListener('mb:element:ready', mbElmLis);

            document.querySelectorAll('[data-browser-extension-injection].ratings-list').forEach((ratings) => {
                const card = ratings.closest('.bg-card');
                if (!card || card.querySelector('.nyaaBtn')) return;
                s_roman = cardType ? card.querySelector('div.line-clamp-2[title]')?.title : document.querySelector('h2')?.innerHTML;
                s_title = cardType ? card.querySelector('a.line-clamp-2[title]')?.title : document.querySelector('h1')?.innerHTML;

                handleMangabakaCard({
                    element_id: ratings.id,
                    name: 'ratings',
                    series: {
                        romanized_title: s_roman?.trim(),
                        title: s_title?.trim(),
                    },
                    list_config: { mode: 'list_dense' },
                });
            });

            function handleMangabakaCard(detail) {
                if (!detail?.element_id || detail?.name !== 'ratings') return;
                const ratingContainer = document.getElementById(detail.element_id);
                if (!ratingContainer || ratingContainer.querySelector('.nyaaBtn')) return;

                titleJap = detail.series?.romanized_title || detail.series?.title || '';
                titleEng = detail.series?.title || '';

                if (mbHandled.has(`${detail.element_id}|${titleJap}`)) return;
                mbHandled.add(`${detail.element_id}|${titleJap}`);

                ratingContainer.querySelectorAll('.nyaaBtn').forEach((e) => e.remove());
                createBtn(ratingContainer);
                btn.title = 'Search on Nyaa';
                const px = ['list_dense', 'grid_dense'].includes(detail.list_config?.mode) ? { h: 'h-8', w: '58px' } : { h: 'h-10', w: '66px' };
                btn.classList.add('bg-secondary', 'hover:bg-secondary/80', 'inline-flex', 'items-center', 'justify-center', 'rounded-md', px.h);
                const img = btn.appendChild(document.createElement('img'));
                img.className = 'size-5';
                img.src = 'https://i.imgur.com/9Fr2BRG.png';
                createSearch(getQuery(titleJap, titleEng, queryType));
            }
            break;
    }
}

function getQuery(titleJap, titleEng, queryType) {
    !titleJap && !titleEng && init();
    titleJap && (titleJap = titleJap.replace(/["]/g, ''));
    titleEng && (titleEng = titleEng.replace(/["]/g, ''));
    let query = `"${titleJap}"|"${titleEng}"`;

    if (!titleEng || titleJap.toLowerCase() === titleEng.toLowerCase()) {
        query = titleJap;
        return query;
    } else {
        let baseJap = getBaseTitle(titleJap);
        let baseEng = getBaseTitle(titleEng);

        if (queryType == 'default') {
            baseJap == titleJap && baseEng == titleEng ? (query = query) : (query = `"${titleJap}"|"${titleEng}"|"${baseJap}"|"${baseEng}"`);
        }
        if (queryType == 'base') {
            baseJap == baseEng ? (query = query) : (query = `"${baseJap}"|"${baseEng}"`);
        }
        if (queryType == 'fuzzy') {
            query = titleJap;
        }

        return query;
    }
}

function getBaseTitle(baseTitle) {
    const hasSeason = /(?<![\w])(season)(?![\w])/i;
    const hasNum = /(?<![\w])[0-9]+(?:st|[nr]d|th)(?![\w])/i;
    const hasWord = /(?<![\w])(first|second|third|fourth|fifth|(the final|final))(?![\w])/i;
    const hasPart = /(?<![\w])(part )/i;
    const hasEndPunc = /[?!.]$/;

    baseTitle = baseTitle
        .replace(/[\(\)\[\]\{\}][^()\[\]\{\}]*[\)\]\{\}]/g, '')
        .replace(/([♡♥☆★♪∞])(?=\w)/g, ' ')
        .replace(/[♡♥☆★♪∞](?!\w)/g, '')
        .trim();

    baseTitle.includes(': ') && (baseTitle = baseTitle.split(': ').shift());
    baseTitle.includes(' - ') && (baseTitle = baseTitle.split(' - ').pop());
    hasPart.test(baseTitle) && (baseTitle = baseTitle.split(/( part)/i).shift());

    if (hasSeason.test(baseTitle)) {
        if (hasNum.test(baseTitle) || hasWord.test(baseTitle)) {
            let titleNum, titleWord;
            hasNum.test(baseTitle) && (titleNum = baseTitle.match(hasNum)[0]);
            hasWord.test(baseTitle) && (titleWord = baseTitle.match(hasWord)[0]);
            titleNum && (baseTitle = baseTitle.split(` ${titleNum}`).shift());
            titleWord && (baseTitle = baseTitle.split(` ${titleWord}`).shift());
        } else {
            baseTitle = baseTitle.split(/( season)/i).shift();
        }
    }

    while (hasEndPunc.test(baseTitle)) {
        baseTitle = baseTitle.split(baseTitle.match(hasEndPunc)[0]).shift();
    }

    return baseTitle;
}

// Resolves to the title's attributes, null if Kitsu doesn't list it (18+), or undefined if the request failed.
async function fetchKitsuMedia(media, slug) {
    try {
        const filter = /^\d+$/.test(slug) ? 'id' : 'slug';
        const res = await fetch(
            `${window.location.origin}/api/edge/${media}?filter[${filter}]=${slug}&fields[${media}]=titles,canonicalTitle,ageRating`,
            { headers: { Accept: 'application/vnd.api+json' } }
        );
        if (!res.ok) return undefined;
        const { data } = await res.json();
        return data?.[0]?.attributes ?? null;
    } catch {
        return undefined;
    }
}

const awaitLoadOf = (selector, loadType, input) =>
    new Promise((resolve) => {
        const matchSelector = () => {
            const root = input instanceof Element ? input : document;

            if (loadType === 'text') {
                const elms = document.querySelectorAll(selector);
                for (const elm of elms) if (elm.textContent.includes(input)) return elm;
            } else if (loadType === 'count') {
                if (!root) return null;
                const elms = root.querySelectorAll(selector);
                if (elms.length >= (root.childElementCount || 1)) return Array.from(elms);
            } else if (loadType === 'container') {
                const elm = document.querySelector(selector);
                if (elm && elm.childElementCount >= 1) return elm;
            }
            return null;
        };

        const initialMatch = matchSelector();
        if (initialMatch) return resolve(initialMatch);

        const mutObs = new MutationObserver(() => {
            const elm = matchSelector();
            if (elm) {
                mutObs.disconnect();
                resolve(elm);
            }
        });

        mutObs.observe(document.body, { childList: true, subtree: true });
    });
