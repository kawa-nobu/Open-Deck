(() => {
    document.head.insertAdjacentHTML('beforeend', `
        <style>
            @media (max-width: 511.98px) {
                div.hidden:has(> form) { display: block !important; }
            }
        </style>
    `);
})()