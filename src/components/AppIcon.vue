<script setup>
defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 20 },
})

const icons = {
  home: '<path d="M4.6 10.9 12 4.6l7.4 6.3"/><path d="M6.6 9.6v8.6a1.4 1.4 0 0 0 1.4 1.4h2.3v-4.8h3.4v4.8H16a1.4 1.4 0 0 0 1.4-1.4V9.6"/>',
  calendar:
    '<rect x="3.6" y="5.4" width="16.8" height="15" rx="3.2"/><path d="M8.2 3.4v4M15.8 3.4v4M3.6 10.2h16.8"/><path d="M8 14h2M14 14h2M8 17.2h2M14 17.2h2"/>',
  paw: '<circle cx="12" cy="15.3" r="3.3"/><ellipse cx="6.7" cy="10.6" rx="1.7" ry="2.2"/><ellipse cx="17.3" cy="10.6" rx="1.7" ry="2.2"/><ellipse cx="9.2" cy="6.8" rx="1.7" ry="2.2"/><ellipse cx="14.8" cy="6.8" rx="1.7" ry="2.2"/>',
  cart: '<circle cx="9.6" cy="19.2" r="1.5"/><circle cx="17" cy="19.2" r="1.5"/><path d="M3.6 4.4h2.1l2.1 9.8a1.6 1.6 0 0 0 1.6 1.3h7.8a1.6 1.6 0 0 0 1.6-1.3l1.5-7.2H6.3"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M19.4 13.5c.07-.5.1-1 .1-1.5s-.03-1-.1-1.5l1.9-1.5-1.9-3.3-2.3 1a7.7 7.7 0 0 0-2.6-1.5L14.2 3h-4.4l-.3 2.2a7.7 7.7 0 0 0-2.6 1.5l-2.3-1-1.9 3.3L4.6 10.5c-.07.5-.1 1-.1 1.5s.03 1 .1 1.5l-1.9 1.5 1.9 3.3 2.3-1a7.7 7.7 0 0 0 2.6 1.5l.3 2.2h4.4l.3-2.2a7.7 7.7 0 0 0 2.6-1.5l2.3 1 1.9-3.3-1.9-1.5Z"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.9"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 3.4l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.4Z"/>',
  shield:
    '<path d="M12 3.6 19 6v5.4c0 4.6-3 7.7-7 9-4-1.3-7-4.4-7-9V6l7-2.4Z"/><path d="m8.9 12 2.1 2.1 4.1-4.4"/>',
  heart:
    '<path d="M12 20.2S4.4 15.6 4.4 10.1A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.6 2.5c0 5.5-7.6 10.1-7.6 10.1Z"/>',
  bell: '<path d="M6.6 16.6h10.8l-1.2-2.3V10a4.2 4.2 0 1 0-8.4 0v4.3l-1.2 2.3Z"/><path d="M10.4 19.2a1.8 1.8 0 0 0 3.2 0"/>',
  'arrow-right': '<path d="M4.8 12h14.4M13.6 6.2l5.6 5.8-5.6 5.8"/>',
  'chevron-left': '<path d="m14.5 6.5-5.5 5.5 5.5 5.5"/>',
  'chevron-right': '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>',
  check: '<path d="m5.4 12.5 4.2 4.2 9-9.4"/>',
  location:
    '<path d="M12 21s-6.6-5.4-6.6-10.2a6.6 6.6 0 1 1 13.2 0C18.6 15.6 12 21 12 21Z"/><circle cx="12" cy="10.6" r="2.4"/>',
  users:
    '<circle cx="9.2" cy="9" r="3.1"/><path d="M3.8 19.2c.5-3 2.8-4.7 5.4-4.7s4.9 1.7 5.4 4.7"/><path d="M15.4 6.2a3.1 3.1 0 0 1 0 5.9M17.4 14.8c1.7.5 2.9 2 3.2 4.4"/>',
  sparkle: '<path d="M12 4.2 13.8 9.4 19 11.2 13.8 13 12 18.2 10.2 13 5 11.2 10.2 9.4 12 4.2Z"/>',
  plus: '<path d="M12 5.4v13.2M5.4 12h13.2"/>',
  search: '<circle cx="10.8" cy="10.8" r="5.8"/><path d="m15.2 15.2 4 4"/>',
  edit: '<path d="M4.8 19.2h4l10-10a2.3 2.3 0 0 0-3.3-3.3l-10 10v3.3Z"/><path d="m14.4 7.6 2 2"/>',
  logout:
    '<path d="M14.6 4.8H6.8a1.9 1.9 0 0 0-1.9 1.9v10.6a1.9 1.9 0 0 0 1.9 1.9h7.8"/><path d="m15.8 8.4 3.6 3.6-3.6 3.6M9.8 12h9.4"/>',
  eye: '<path d="M2.8 12S6.1 5.8 12 5.8 21.2 12 21.2 12 17.9 18.2 12 18.2 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="3.1"/>',
  'eye-off':
    '<path d="m4.2 4.2 15.6 15.6"/><path d="M9.9 6.2A9.8 9.8 0 0 1 12 6c5.9 0 9.2 6 9.2 6a16.8 16.8 0 0 1-3.1 3.6M6.4 7.9A16.7 16.7 0 0 0 2.8 12S6.1 18 12 18c1.2 0 2.3-.2 3.3-.6"/><path d="M9.9 9.9a3.1 3.1 0 0 0 4.2 4.2"/>',
  }
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    v-html="icons[name] || icons.paw"
  />
</template>