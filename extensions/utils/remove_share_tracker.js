//リンクコピー時にトラッキングパラメータを削除する
(() => {
    //X以外は動作しないようにする
    if(!['x.com', 'twitter.com'].includes(location.hostname)) return;

    //URLから除去対象のパラメータを取り除く
    const TARGET_PARAMS = "s|a";
    const PARAM_PATTERN = new RegExp(`[?&](?:${TARGET_PARAMS})=[^&#]*`, "g");
    const cleanText = (text) =>
        text.replace(
            /https?:\/\/(?:[\w-]+\.)*(?:x|twitter)\.com(?![\w-]|\.[\w-])\S*/gi,
            (url) => url.replace(PARAM_PATTERN, "").replace(/^([^?#]*)&/, "$1?"),
        );

    /* navigator.clipboard.writeText()のパターン(新クライアントで使われる) */
    const originalWriteText = Clipboard.prototype.writeText;
    Clipboard.prototype.writeText = function (text) {
        return originalWriteText.call(this, cleanText(String(text)));
    };

    /* document.execCommand()のパターン(新クライアントで使われる) */
    const originalExecCommand = Document.prototype.execCommand;
    Document.prototype.execCommand = function (...commandArguments) {
        const isCopyCommand = String(commandArguments[0]).toLowerCase() === "copy";
        const selectedText = isCopyCommand ? getSelection().toString() : "";
        const cleanedText = cleanText(selectedText);

        //copy以外や書き換えが不要な場合は元のexecCommandに任せる
        if (cleanedText === selectedText) {
            return originalExecCommand.apply(this, commandArguments);
        }

        //Clipboard APIにアップグレードしてコピーする
        originalWriteText
            .call(navigator.clipboard, cleanedText)
            .catch((error) => console.warn("writeText failed:", error));

        return true;
    };
})();