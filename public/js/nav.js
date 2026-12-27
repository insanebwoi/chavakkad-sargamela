// The link to the photo frame shows on the public pages only while the team allows the frame (Admin → Results).
export const settings = fetch('/api/settings?public').then((r) => (r.ok ? r.json() : null)).catch(() => null);
const open = await settings;
if (open?.frame) document.getElementById('nav-frame').hidden = false;
