// メディアビューワー停止用
class OpdUtils {
    constructor() {
        this.Init = (column_frame, opd_settings) => {
            const column_window = column_frame.contentWindow;
            //ヘルパースクリプト追加
            const helper_script = column_window.document.createElement('script');
            helper_script.src = chrome.runtime.getURL("extensions/utils_helper.js");
            column_window.document.head.appendChild(helper_script);

            //リンクコピー時のトラッキングパラメータを削除する
            if(opd_settings.is_remove_share_tracker) {
                const target_script = column_window.document.createElement('script');
                target_script.src = chrome.runtime.getURL("extensions/utils/remove_share_tracker.js");
                column_window.document.head.appendChild(target_script);
            }
        }
    }
}