(()=>{
    const isNewClient = Object?.keys(document.querySelector('html')?.dataset).some(key => ['appEnv', 'appVersion'].includes(key));
    if (isNewClient) return;

    document.head.insertAdjacentHTML('beforeend', `
        <style>
            [role="progressbar"] + div:has([data-testid="tweetButtonInline"]):not([data-testid^="inline_reply"] *){display: block !important;}
        </style>
    `);
})()