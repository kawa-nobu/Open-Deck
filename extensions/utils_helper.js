/* カラム内で使う細々とした機能を実装する */
(() => {
    console.log("UtilsWorking")

    //新クライアント環境判定フラグ
    const isNewClient = !!window.__TSR_ROUTER__ || !document.getElementById('react-root');

    /* ポスト画面などテキスト入力フォーカス状態を送信するようにする関数 */
    function sendTextFocusState() {
        //フォーカスされた時
        window.addEventListener('focusin', (e) => {
            if (e.target.getAttribute('contenteditable') === 'true' || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                window.parent.dispatchEvent(new CustomEvent('opd_post_focus', { detail: JSON.stringify(true) }));
            }
        });
        //フォーカスが外れた時
        window.addEventListener('focusout', (e) => {
            window.parent.dispatchEvent(new CustomEvent('opd_post_focus', { detail: JSON.stringify(false) }));
        });
    }

    /* カラム内の履歴を親や他のカラムから独立させる関数 */
    function isolateHistory() {
        //pushStateの差し替え後もreplaceStateを使えるように退避しておく
        const nativeReplaceState = History.prototype.replaceState.bind(history);
        const backHistory = [];
        const forwardHistory = [];

        //隔離したhistoryをisolatedとして読み取れるようにする
        history.isolated = { backHistory, forwardHistory };

        //現在の位置をsaveToへ保持して、takeFromの最後の位置へ移動する
        const moveHistory = (saveTo, takeFrom) => {
            const target = takeFrom.pop();
            if (!target) return;

            saveTo.push({ state: history.state, url: location.href });
            nativeReplaceState(target.state, "", target.url);

            //ページ側に履歴の移動を通知する
            dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
        };

        //呼び出し時はブラウザの履歴を増やさずにURLだけ置き換えて、戻り先は自前で保持しておく
        history.pushState = (state, title, url) => {
            backHistory.push({ state: history.state, url: location.href });

            //新しく遷移したら進む先の履歴を消しておく
            forwardHistory.length = 0;

            nativeReplaceState(state, title, url);
        };

        //戻る操作時、今の位置を進む先に保存して戻り先へ移動する
        history.back = () => moveHistory(forwardHistory, backHistory);

        //進む操作時、今の位置を戻り先に保存して進む先へ移動する
        history.forward = () => moveHistory(backHistory, forwardHistory);

        //ポスト画面などで使用されるgo()を自前の履歴操作に割り当てる
        history.go = (delta = 0) => {
            //0が指定されている時は再読込する
            if (delta === 0) return location.reload();

            //0以外の場合は、負の数ならその数だけ戻り、正の数ならその数だけ進む
            for (let index = 0; index < Math.abs(delta); index++) {
                delta < 0 ? history.back() : history.forward();
            }
        };

        //マウスの戻るや進むボタンでブラウザ自体の履歴を動かさないようにする
        addEventListener("mousedown", (e) => (e.button === 3 || e.button === 4) && e.preventDefault(), true);

        //マウスの戻るや進むボタンを自前の履歴操作に割り当てる
        addEventListener("mouseup", (e) => {
            if (e.button !== 3 && e.button !== 4) return;

            e.preventDefault();
            e.button === 3 ? history.back() : history.forward();
        }, true);
    }

    //戻る・進むなどのUIを追加する
    function appendNavigationUi() {
        //新クライアントのハイドレーションなどで判定領域が消された場合に付け直す
        customElements.define('opd-nav-edge', class extends HTMLElement {
            disconnectedCallback() {
                setTimeout(() => document.body.append(this), 0);
            }
        });
        //ボタンに使用するCSSを追加
        document.querySelector("head").insertAdjacentHTML("afterbegin", `
            <style>
                opd-nav-edge { position: fixed; top: 0; bottom: 0; width: 14px; z-index: 40; }
                opd-nav-edge > button { position: absolute; display: flex; align-items: center; justify-content: center; width: 32px; height: 48px; padding: 0; border: 0; border-radius: 0 12px 12px 0; background: var(--tab-color); color: var(--tab-text); cursor: pointer; filter: drop-shadow(0 0 2px #0005); visibility: hidden; opacity: 0; transition: opacity .15s .3s, visibility .15s .3s; }
                opd-nav-edge > button::before, opd-nav-edge > button::after { content: ''; position: absolute; left: 0; width: 12px; height: 12px; }
                opd-nav-edge > button::before { top: -12px; background: radial-gradient(circle at 100% 0, transparent 12px, var(--tab-color) 12.5px); }
                opd-nav-edge > button::after { bottom: -12px; background: radial-gradient(circle at 100% 100%, transparent 12px, var(--tab-color) 12.5px); }
                opd-nav-edge > button:hover { filter: drop-shadow(0 0 2px #0005) brightness(1.2); }
                opd-nav-edge:hover > button { visibility: visible; opacity: 1; transition: opacity .08s; }
                opd-nav-edge > button > span { width: 9px; height: 9px; border: solid currentColor; border-width: 0 0 2px 2px; border-radius: 1px; transform: translateX(2px) rotate(45deg); }
            </style>
        `);
        //ボタンを追加
        document.body.insertAdjacentHTML('beforeend', `
            <opd-nav-edge style="left: 0"><button aria-label="戻る" data-method="back" style="left: 0"><span></span></button></opd-nav-edge>
            <opd-nav-edge style="right: 0"><button aria-label="進む" data-method="forward" style="right: 0; transform: scaleX(-1)"><span></span></button></opd-nav-edge>
        `);

        //ボタンの動作を追加
        const [back_edge, forward_edge] = document.querySelectorAll('opd-nav-edge');
        [back_edge, forward_edge].forEach((edge) => {
            const button = edge.firstChild;
            button.addEventListener('click', () => history[button.dataset.method]());

            //表示判定用の領域に入った際に表示カラーとボタンを置く高さを決める
            edge.addEventListener('pointerenter', (event) => {
                const text = getComputedStyle(document.body).color;
                const background = [document.body, document.documentElement].map((element) => getComputedStyle(element).backgroundColor).find((color) => color !== 'rgba(0, 0, 0, 0)');
                edge.style.setProperty('--tab-text', text);
                edge.style.setProperty('--tab-color', `color-mix(in srgb, ${text} 12%, ${background})`);
                button.style.top = `${Math.min(Math.max(event.clientY - 24, 20), innerHeight - 68)}px`;
            });
        });

        //履歴変更が発生した際に行けない方向の領域を消す
        const update = () => {
            const isolated = history.isolated;
            if (isolated) {
                back_edge.hidden = isolated.backHistory.length === 0;
                forward_edge.hidden = isolated.forwardHistory.length === 0;
            } else {
                back_edge.hidden = !navigation.canGoBack;
                forward_edge.hidden = !navigation.canGoForward;
            }
        };
        navigation.addEventListener('currententrychange', update);
        update();
    }

    //新クライアントでは、戻る操作時に他のカラムの画面も戻ってしまうことがあるので履歴周りのAPIを独立させる
    if (isNewClient) isolateHistory();

    //ナビゲーションボタンを追加する
    appendNavigationUi();

    sendTextFocusState();

    //新クライアント向けCSS追加
    if (isNewClient) {
        document.querySelector("head").insertAdjacentHTML("beforeend", `<style opd_new_client_css>
            /* ナビゲーションバーを従来の様に横配置にする */
            div:has(> [data-bottom-bar]) {
              position: fixed; inset: 0 auto 0 4px; z-index: 100;
              display: flex; flex-direction: column; align-items: center; gap: 12px;
              width: auto; max-width: none; height: fit-content; margin: auto 0;
              & > [data-bottom-bar] {
                flex-direction: column; width: 56px !important; height: auto !important;
                & > :is(span, [inert]) { display: none }
                & > div { flex: none; aspect-ratio: 1 }
                & [aria-current] { background: #7f7f7f2e }
              }
              & > [data-compose-fab] { margin: 0 }
            }
            :root { --x-bottom-bar-clearance: 0px !important }
        </style>`);
    }
})();