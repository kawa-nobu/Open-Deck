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

            //新クライアントのモバイル表示で失われた機能を戻す
            if(opd_settings.new_client_disable_mobile_ui) {
                const target_script = column_window.document.createElement('script');
                target_script.src = chrome.runtime.getURL("extensions/utils/repair_new_client_ui.js");
                column_window.document.head.appendChild(target_script);
            }
            //新クライアントのTLで投稿パネルを表示させる
            if(opd_settings.new_client_visible_tl_post_panel && opd_settings.new_client_disable_mobile_ui) {
                const target_script = column_window.document.createElement('script');
                target_script.src = chrome.runtime.getURL("extensions/utils/visible_new_client_tl_post_panel.js");
                column_window.document.head.appendChild(target_script);
            }
            //旧クライアントでタイムラインカラムにツイートフォームを表示する
            if (opd_settings.old_client_tl_visible_post_panel) {
                const target_script = column_window.document.createElement('script');
                target_script.src = chrome.runtime.getURL("extensions/utils/old_tl_visible_post_panel.js");
                column_window.document.head.appendChild(target_script);
            }
        }
    }
}