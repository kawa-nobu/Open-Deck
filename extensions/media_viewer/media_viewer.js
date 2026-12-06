// メディアビューワー
class OpdExtMediaViewer {
    constructor() {
        //最高ビットレートな動画URLを取得する
        const getVideoUrl = (info) => {
            const variants = info.video_info?.variants?.filter(variant => variant.content_type === "video/mp4") ?? [];
            return variants.sort((a, b) => b.bitrate - a.bitrate)[0]?.url ?? "";
        };

        this.Preview = (media_info, pre_index, callback=()=>{}) => {
            let current_media_idx = pre_index;
            const media_viewer_div = document.createElement("div");
            const media_viewer_dialog = document.createElement("dialog");
            //キーボード操作系
            const key_abort_controller = new AbortController();
            const key_map = { ArrowLeft: "forward", ArrowRight: "next" };
            //マウスホイール操作系
            let last_wheel_time = 0;
            let wheel_ready = true;

            const mediaHTMLAt = (idx) => {
                const info = media_info[idx];
                if (!info) return "";

                if (["animated_gif","video"].includes(info.type)) {
                    return `
                    <video data-media
                        style="width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;"
                        src="${getVideoUrl(info)}"
                        controls
                        autoplay
                        playsinline
                    ></video>`;
                }

                if (info.type === "photo") {
                    return `
                        <img data-media
                            style="width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;"
                            src="${info.media_url_https + "?name=orig"}"
                        />`;
                }

                return "";
            };

            const stopVideo = (elem) => {
                if (!elem || elem.tagName !== "VIDEO") return;
                try {
                    elem.pause();
                    elem.removeAttribute("src");
                    elem.load();
                } catch (error) {}
            };

            //読み込み中表示状態の切り替えをする
            const setMediaLoading = (is_loading) => {
                media_viewer_dialog.querySelector("[data-loading]")?.toggleAttribute("hidden", !is_loading);
            };

            //メディアの読み込み完了やエラーで読み込み中表示を消す
            const watchLoading = (elem) => {
                //同じ要素に重複して状態監視をしない様にする
                if (elem.dataset.loadWatched) return;
                elem.dataset.loadWatched = "true";

                //読み込み完了のイベント名はvideoとimgで異なるので、切り替える
                const loaded_event = elem.tagName === "VIDEO" ? "loadeddata" : "load";

                elem.addEventListener(loaded_event, () => setMediaLoading(false));
                elem.addEventListener("error", () => setMediaLoading(false));
            };

            const setMedia = (idx) => {
                const current = media_viewer_dialog.querySelector("[data-media]");
                const nextInfo = media_info[idx];
                if (!current || !nextInfo) return;

                stopVideo(current);

                if (["animated_gif","video"].includes(nextInfo.type) && current.tagName === "VIDEO") {
                    setMediaLoading(true);
                    current.src = getVideoUrl(nextInfo);
                    current.load();
                    //キー操作などで高速に動画の移動を繰り返すと、ユーザー操作起因の無害なAbortErrorが出るため握りつぶす
                    current.play().catch((error) => {
                        //AbortErrorではないその他のエラーはエラーとして出す
                        if (error.name !== "AbortError") console.error(error);
                    });
                    return;
                }
                if (nextInfo.type === "photo" && current.tagName === "IMG") {
                    setMediaLoading(true);
                    current.src = nextInfo.media_url_https + "?name=orig";
                    return;
                }

                const wrapper = document.createElement("div");
                wrapper.innerHTML = mediaHTMLAt(idx);
                const next_elment = wrapper.firstElementChild;
                if (!next_elment) return;

                setMediaLoading(true);
                watchLoading(next_elment);
                current.replaceWith(next_elment);
                if (next_elment.tagName === "VIDEO") {
                    next_elment.addEventListener("loadedmetadata", () => {
                        next_elment.volume = 0.2;
                    }, {once: true});
                }
            };

            //メディアの前後移動処理
            const navigate = (direction) => {
                //前(forward)は-1、次(next)は+1する
                const step = { forward: -1, next: 1 }[direction];
                if (step === undefined) return;

                //先頭より前、末尾より後ろには移動しない
                const idx = current_media_idx + step;
                if (idx < 0 || idx >= media_info.length) return;

                //メディアを表示する
                current_media_idx = idx;
                setMedia(current_media_idx);

                //移動後の位置に合わせて前後ボタンの有効/無効を更新する
                this.SkipBtnDisabled(media_viewer_dialog, media_info, current_media_idx);
            };

            //キーボード操作処理
            document.addEventListener("keydown", (event) => {
                //IME変換中や修飾キー付きの操作はブラウザやページ側の動作を優先させたいので何もしない
                if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;

                const direction = key_map[event.key];
                //左右キー以外は対象外なので何もしない
                if (!direction) return;

                //動画のシークやページ側のショートカットが同時に動かないように止める
                event.preventDefault();
                event.stopPropagation();
                navigate(direction);
            }, {capture: true, signal: key_abort_controller.signal});

            //スクロールホイールやトラックパッド操作処理
            media_viewer_dialog.addEventListener("wheel", (event) => {
                event.preventDefault();
                //マウスホイールとトラックパッドの横スワイプの値が大きい方を使う
                const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
                const abs = Math.abs(delta);
                if (event.timeStamp - last_wheel_time >= 200 || abs <= 2) wheel_ready = true;
                last_wheel_time = event.timeStamp;
            
                //トラックパッドなど指が触れた程度の小さな動きで送らないように調整する
                if (!wheel_ready || abs < 25) return;
                wheel_ready = false;
                navigate(delta > 0 ? "next" : "forward");
            }, {passive: false, signal: key_abort_controller.signal});


            Object.assign(media_viewer_dialog, {
                id: "opd_media_viewer",
                style: "z-index:999999;border:none;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:12px;width:85vw;height:85vh;overflow:hidden;"
            });
            media_viewer_dialog.closedBy = "any";
            media_viewer_dialog.innerHTML = `
            <div style="width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;align-items:center;">
                <div class="opd_media_viewer_func_btn_circle" style="display:flex;width:100%;justify-content:flex-end;">
                    <button type="button" data-close><span class="media_viewer_icon_close opd_media_viewer_func_btn_icon_color"></span></button>
                </div>

                <div style="display:flex;flex-direction:row;flex:1;min-height:0;width:100%;align-items:center;gap:16px;">
                    <button type="button" class="opd_media_viewer_func_btn media_switch_btn" data-media-forward><span class="media_viewer_icon_forward opd_media_viewer_func_btn_icon_color"></span></button>
                    <div style="position:relative;flex:1;min-width:0;height:100%;display:flex;align-items:center;justify-content:center;">
                        <div class="opd_media_viewer_loading" data-loading style="position:absolute;"></div>
                        ${mediaHTMLAt(current_media_idx)}
                    </div>
                    <button type="button" class="opd_media_viewer_func_btn media_switch_btn" data-media-next><span class="media_viewer_icon_next opd_media_viewer_func_btn_icon_color"></span></button>
                </div>

                <div class="opd_media_viewer_func_btn_circle" style="width:100%;margin-top:10px;display:flex;justify-content:center;">
                    <button type="button" data-media-download><span class="media_viewer_icon_download opd_media_viewer_func_btn_icon_color"></span></button>
                </div>
            </div>
            `;
            media_viewer_div.appendChild(media_viewer_dialog);
            const append_viewer_element = document.body.appendChild(media_viewer_div);

            //初期表示時のメディア読み込み中表示を行う
            const initial_media = media_viewer_dialog.querySelector("[data-media]");
            if (initial_media) {
                watchLoading(initial_media);
            } else {
                setMediaLoading(false);
            }

            //Videoの音量設定
            let video_element = append_viewer_element.getElementsByTagName('video')[0];
            if(video_element){
                //音量の大きい動画が急に再生されるとびっくりするので、音量を下げておく
                video_element.volume = 0.2;
            }

            function media_viewer_close(){
                //キーボードのリスナーを解除する
                key_abort_controller.abort();

                video_element = append_viewer_element.getElementsByTagName('video')[0];
                if(video_element){
                    //稀にビューワーを閉じた後でもVideoが再生されてしまう場合があるので念のため、Videoを止めて消す
                    video_element.pause();
                    video_element.remove();
                }
                media_viewer_div.remove();

                //callbackを実行する
                callback();
            }

            //メディアビューワーを閉じる際の処理
            media_viewer_dialog.addEventListener("close", () => media_viewer_close());

            //閉じるボタンの動作
            media_viewer_dialog.querySelector("[data-close]")?.addEventListener("click", () => media_viewer_dialog.close());

            //背景クリックで閉じやすくする
            media_viewer_dialog.addEventListener("click", (event)=>{
                const tag_name = event.target.tagName;
                const allowed_tag = ["IMG", "VIDEO", "SPAN", "BUTTON"];
                if(!allowed_tag.includes(tag_name)){
                    media_viewer_dialog.close();
                }
            })


            this.SkipBtnDisabled(media_viewer_dialog, media_info, current_media_idx);

            //各種ボタンの動作
            media_viewer_dialog.querySelector("[data-media-forward]").addEventListener("click", () => navigate("forward"));
            media_viewer_dialog.querySelector("[data-media-next]").addEventListener("click", () => navigate("next"));

            media_viewer_dialog.querySelector("[data-media-download]").addEventListener("click", () => {
                this.DownloadMedia(media_info[current_media_idx]);
            })

            media_viewer_dialog.showModal();
        }

        this.SkipBtnDisabled = (dialog_elem, media_info, current_media_idx) => {
            const next_btn = dialog_elem.querySelector("[data-media-next]");
            const prev_btn = dialog_elem.querySelector("[data-media-forward]");
            if (!next_btn || !prev_btn) return;

            if (media_info.length === 1) {
                prev_btn.setAttribute("disabled", "");
                next_btn.setAttribute("disabled", "");
                return;
            }

            prev_btn.removeAttribute("disabled");
            next_btn.removeAttribute("disabled");

            switch (current_media_idx) {
                case 0:
                    prev_btn.setAttribute("disabled", "");
                    break;

                case media_info.length - 1:
                    next_btn.setAttribute("disabled", "");
                    break;
            }
        }
        this.DownloadMedia = async (media) => {
            let media_src = null;
            if (["animated_gif","video"].includes(media?.type)) {
                media_src = getVideoUrl(media);
                if(!media_src) return;
            }
            if (media?.type === "photo") {
                media_src = media.media_url_https + '?name=orig';
            }
            const res = await fetch(media_src);
            const blob = await res.blob();

            const a = document.createElement("a");
            const objectUrl = URL.createObjectURL(blob);

            a.href = objectUrl;
            a.download = media.id_str ?? "";
            document.body.appendChild(a);
            a.click();

            URL.revokeObjectURL(objectUrl);
            document.body.removeChild(a);
        }
    }
}