// Shared inline symbols. Text labels remain in the HTML for accessibility.
const paths = {
  play:'<path fill="currentColor" stroke="none" d="M5 3v18l16-9z"/>',
  pause:'<path stroke-width="4.3" stroke-linecap="butt" d="M8 4v16M16 4v16"/>',
  next:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back:'<path d="M21 12H4m7-7-7 7 7 7"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m2.7-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  guide:'<path d="M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1zM12 6v15M6 9h3m-3 4h3m6-4h3m-3 4h3"/>',
  gear:'<path d="M10 2h4l.7 3 2.1 1 2.8-1.1L22 8l-2.3 2v4l2.3 2-2.4 3.1-2.8-1.1-2.1 1-.7 3h-4l-.7-3-2.1-1-2.8 1.1L2 16l2.3-2v-4L2 8l2.4-3.1L7.2 6l2.1-1z"/><circle cx="12" cy="12" r="3.5"/>',
  retry:'<path d="M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6"/>',
  coffee:'<path d="M3 8h14v6a7 7 0 0 1-14 0zM17 9h2a3 3 0 1 1 0 6h-2M2 21h16M6 5V2m4 3V2m4 3V2"/>',
  source:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>',
  radio:'<circle cx="12" cy="12" r="2"/><path d="M7 7q-5 5 0 10M17 7q5 5 0 10M4 4q-8 8 0 16M20 4q8 8 0 16"/>',
  target:'<circle cx="12" cy="12" r="7.6"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1.7"/>',
  winch:'<path d="M13 3v10a5.5 5.5 0 1 1-11 0l3-3m8-3 4 4m1-7 3 3"/><circle cx="13" cy="4" r="2"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  yard:'<path d="m2 8 10-6 10 6v13H2zM6 21V11h12v10M6 15h12M6 18h12"/>',
  alloy:'<path d="m3 5 10-3 8 4v13l-10 3-8-4zM3 5l8 5 10-4M11 10v12M7 4l9 4v5"/>',
  crew:'<path d="m3 17 5-8 4 3 4-3 5 8-5-2-4 6-4-6zM12 3l-3 5h6z"/>',
  full:'<path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>',
  clip:'<rect x="2" y="5" width="20" height="14" rx="2"/><path fill="currentColor" stroke="none" d="M10 8v8l6-4z"/>',
  patch:'<path d="m12 2 9 4v8l-9 8-9-8V6zM7 9l5 6 5-6-5 3z"/>',
  arrow:'<path d="M5 19 19 5M8 5h11v11"/>'
}
export function icon(name) {
  return '<svg class="ic" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">'+(paths[name]||'')+'</svg>'
}
