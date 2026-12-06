// Shared, dependency-free line icons for HTML and PDF (24 x 24 coordinates).
const paths={
 link:'M9 15L15 9 M8 16L6 18C2 22 -2 16 2 12L7 7C10 4 14 5 15 8 M16 8L18 6C22 2 26 8 22 12L17 17C14 20 10 19 9 16',
 bulb:'M9 18H15 M10 21H14 M9 15C9 12 5 12 5 7C5 -1 19 -1 19 7C19 12 15 12 15 15Z',
 blind:'M3 3H21V21H3Z M3 7H21 M3 11H21 M3 15H21 M18 3V19 M16 19H20',
 thermometer:'M9 14V5C9 1 15 1 15 5V14C21 19 14 25 10 21C7 19 7 16 9 14Z M12 7V18',
 snow:'M12 2V22 M3 7L21 17 M3 17L21 7 M9 4L12 7L15 4 M9 20L12 17L15 20',
 fan:'M12 12C5 11 4 5 8 3C12 1 15 6 12 12C15 5 21 5 22 9C23 13 17 15 12 12C19 15 20 21 16 22C12 23 10 18 12 12C9 19 3 19 2 15C1 11 7 9 12 12Z',
 music:'M9 18V5L21 2V15 M9 8L21 5 M9 18C9 22 2 23 2 19C2 15 9 14 9 18 M21 15C21 19 14 20 14 16C14 12 21 11 21 15',
 intercom:'M5 2H19V22H5Z M9 6H15 M9 9H15 M12 14C8 14 8 19 12 19C16 19 16 14 12 14Z',
 key:'M10 12C4 16 -1 9 4 5C9 1 15 6 10 12L20 22 M16 18L19 15 M19 21L22 18',
 window:'M3 3H21V21H3Z M12 3V21 M3 12H21',
 energy:'M14 2L4 14H11L10 22L20 10H13Z',
 charger:'M3 3H14V22H3Z M6 6H11V10H6Z M14 9H17L20 12V18C20 22 17 22 17 18V14 M19 3V7 M22 3V7 M18 7H23V10H18Z',
 shield:'M12 2L21 6V12C21 17 16 21 12 23C8 21 3 17 3 12V6Z M8 12L11 15L17 9',
 person:'M12 2C7 2 7 8 12 8C17 8 17 2 12 2Z M5 22V18C5 10 19 10 19 18V22',
 drop:'M12 2C10 6 4 12 4 16C4 25 20 25 20 16C20 12 14 6 12 2Z M8 15C7 18 9 20 12 20',
 smoke:'M3 16H21L18 21H6Z M7 12C3 8 11 7 7 3 M16 12C12 8 20 7 16 3',
 sun:'M12 6C4 6 4 18 12 18C20 18 20 6 12 6Z M12 0V3 M12 21V24 M0 12H3 M21 12H24 M3 3L5 5 M19 19L21 21 M3 21L5 19 M19 5L21 3',
 door:'M3 22V3H15V22 M1 22H17 M12 13H14 M17 10H23 M20 7L23 10L20 13',
 moon:'M18 3C12 4 11 12 17 15C19 16 21 16 23 15C20 24 6 25 3 15C1 8 8 1 14 2Z',
 clock:'M12 2C-1 2 -1 22 12 22C25 22 25 2 12 2Z M12 6V12L16 15',
 suitcase:'M3 7H21V22H3Z M8 7V3H16V7 M7 7V22 M17 7V22',
 wind:'M2 7H15C23 7 20 0 16 3 M2 12H19C26 12 23 20 19 17 M2 17H10C16 17 13 24 9 21',
 bell:'M4 17H20L18 13V9C18 1 6 1 6 9V13Z M9 21H15',
 power:'M12 1V12 M6 5C-3 14 6 26 16 21C23 18 25 10 18 5',
 broom:'M15 2L8 14 M6 12L14 17L11 23L1 17Z M5 16L3 19 M8 18L6 21',
 home:'M2 11L12 2L22 11 M5 9V22H19V9 M10 22V15H14V22',
 hand:'M9 12V3C9 0 13 0 13 3V10L19 11C22 12 22 15 20 19L18 23H10L3 14C1 11 4 9 6 12L9 15',
 leaf:'M3 21C-1 8 8 1 22 2C22 17 15 25 3 21Z M3 21L17 7',
 sliders:'M5 2V7 M5 13V22 M12 2V13 M12 19V22 M19 2V5 M19 11V22 M2 7H8V13H2Z M9 13H15V19H9Z M16 5H22V11H16Z'
};
const keys={integrations:'link',lighting:'bulb',shading:'blind',heating:'thermometer',cooling:'snow',ventilation:'fan',audio:'music',intercom:'intercom',access:'key',windows:'window',energy:'energy',energy_monitor:'energy',charging:'charger',load:'sliders',prices:'energy',intrusion:'shield',technical_alarm:'bell',presence:'person',temperature:'thermometer',humidity:'drop',water:'drop',smoke:'smoke',glass:'window',weather:'sun',leave:'door',night:'moon',wake:'clock',holiday:'suitcase',storm:'wind',frost:'snow',panic:'bell',room_off:'power',cleaning:'broom',arrival:'home',central:'sliders',irrigation:'leaf',touch:'hand'};
export const iconPath=key=>paths[keys[key]||'home'];
export const reportIcon=key=>`<svg viewBox="-2 -2 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPath(key)}"/></svg>`;
