// Chapter 2's last scene filmed again, only to show the setup in its new order (roles before invitations). A spare in a
// folder of its own: chapter 2 as agreed stays as it is until the final polish.
const own = require("./slice-2.cjs");
module.exports = { ...own, mouse: { x: 562.6, y: 398 }, scenes: own.scenes.filter(s => s.name === "4-brand") };
