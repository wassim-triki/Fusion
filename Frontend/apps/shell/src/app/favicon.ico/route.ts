// Browsers ask for /favicon.ico on their own (module pages carry no icon link): Fusion's app icon, as `icon.svg`.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="15" fill="#2E2E38"/>
<g transform="translate(10.5 10.5) scale(1.792)"><path fill="#FFFFFF" d="M12 2A8 8 0 0 0 12 18Z"/><path fill="#FFE600" d="M12 6A8 8 0 0 1 12 22Z"/></g>
</svg>`;

export function GET() {
  return new Response(icon, {
    headers: {
      "Cache-Control": "public, max-age=86400",
      "Content-Type": "image/svg+xml",
    },
  });
}
