(() => {
    const isNewClient = Object?.keys(document.querySelector('html')?.dataset).some(key => ['appEnv', 'appVersion'].includes(key));
    if (!isNewClient) return;

    //内部で表示をデスクトップサイズにして、ナビゲーションバーやタイムラインの投稿欄を復活させる
    const query = '(width >= 512px)';
    const normalize = (text) => text.replace(/\s+/g, '');
    const descriptor = Object.getOwnPropertyDescriptor(MediaQueryList.prototype, 'matches');
    Object.defineProperty(MediaQueryList.prototype, 'matches', {
        configurable: true,
        get() {
            return normalize(this.media) === normalize(query) ? true : descriptor.get.call(this);
        },
    });

    //ナビゲーションバーなどのサイズ調整をする
    document.head.insertAdjacentHTML('beforeend', `
        <style>
            @media (max-width: 511.98px) {
                :root { --opd-sidebar-zoom: 0.90; --opd-sidebar-width: calc(72px * var(--opd-sidebar-zoom) + 1px); --opd-sidebar-on: 1; }
                :where(div.hidden:has(nav a[href="/i/history"])) { display: block !important; position: fixed; inset: 0 auto 0 0; z-index: 39; overflow-y: auto; background: var(--x-bg-primary, Canvas); border-inline-end: 1px solid rgba(127, 127, 127, .3); zoom: var(--opd-sidebar-zoom); --x-page-height: calc(100dvh / var(--opd-sidebar-zoom)); }
                div:has(> [data-bottom-bar]) { display: none !important; }
                body { padding-inline-start: calc((var(--opd-sidebar-width) + 8px) * var(--opd-sidebar-on)); }
                div:has(> [data-slot="xds-combobox-list"]) { left: calc(var(--opd-sidebar-width) * var(--opd-sidebar-on)); }
            }
        </style>
    `);

    //サイズ変更のイベントを送ってReact側に読み直させる
    const fiberKey = Object.keys(document.documentElement).find((key) => key.startsWith('__reactFiber$'));
    if (!fiberKey) return;

    let fiber = document.documentElement[fiberKey];
    while (fiber?.return) fiber = fiber.return;

    const target = normalize(query);
    const lists = [];
    while (fiber) {
        const data = fiber.updateQueue?.memoCache?.data;
        if (data) for (const slot of data) for (const entry of slot ?? []) if (entry instanceof MediaQueryList && normalize(entry.media) === target) lists.push(entry);
        if (fiber.child) {
            fiber = fiber.child;
            continue;
        }
        while (fiber && !fiber.sibling) fiber = fiber.return;
        fiber = fiber?.sibling;
    }
    lists.forEach((list) => list.dispatchEvent(new Event('change')));
    if (lists.length === 0) console.warn('MediaQueryList Notfound!');
})()