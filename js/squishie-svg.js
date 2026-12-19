/**
 * Procedural multi-layered SVG renderer for Squishie Hunt & Trade.
 * Renders 16 shapes x 8 materials x 12 palettes x 10 faces x 8 accessories
 * plus Shiny golden halo, Serial Edition corner foil tag, Mint twinkle,
 * LRU template caching, and expressive SVG NPC Trader portraits.
 */
import { createRng } from './rng.js';
import { getPaletteMeta } from './squishie-data.js';

let svgUid = 0;
const SVG_CACHE_MAX = 240;
const svgTemplateCache = new Map();

function getCacheStats() {
  return { size: svgTemplateCache.size, max: SVG_CACHE_MAX };
}
export { getCacheStats };

function getShapeSpec(shape, p, uid) {
  const rim = p.rim;
  const sw = 4;

  switch (shape) {
    case 'bear':
      return {
        clip: `<path d="M52,42 C32,20 12,42 32,62 C26,76 24,96 28,112 C34,132 58,136 80,136 C102,136 126,132 132,112 C136,96 134,76 128,62 C148,42 128,20 108,42 C98,38 62,38 52,42 Z"/>`,
        back: `
          <circle cx="42" cy="46" r="17" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
          <circle cx="118" cy="46" r="17" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
          <circle cx="42" cy="46" r="8.5" fill="${p.secondary}" opacity="0.9"/>
          <circle cx="118" cy="46" r="8.5" fill="${p.secondary}" opacity="0.9"/>
        `,
        body: `<ellipse cx="80" cy="92" rx="51" ry="44"/>`,
        inner: `
          <ellipse cx="80" cy="108" rx="19" ry="13" fill="${p.highlight}" opacity="0.82"/>
          <ellipse cx="80" cy="101" rx="6.5" ry="4.5" fill="${rim}"/>
        `,
        fx: 80, fy: 88, ax: 80, ay: 49, tagPos: [122, 108],
      };

    case 'cat':
      return {
        clip: `<path d="M36,72 L28,30 L62,50 C72,46 88,46 98,50 L132,30 L124,72 C134,88 134,114 120,126 C106,137 54,137 40,126 C26,114 26,88 36,72 Z"/>`,
        back: `
          <path d="M34,74 L26,28 L66,52 Z" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M126,74 L134,28 L94,52 Z" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M38,63 L33,38 L57,52 Z" fill="${p.cheek}" opacity="0.65"/>
          <path d="M122,63 L127,38 L103,52 Z" fill="${p.cheek}" opacity="0.65"/>
        `,
        body: `<ellipse cx="80" cy="92" rx="51" ry="43"/>`,
        inner: `
          <path d="M68,53 Q74,62 74,50 M80,49 Q80,62 84,50 M90,51 Q90,61 95,53" fill="none" stroke="${p.shade}" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>
          <path d="M22,92 L38,94 M23,103 L38,101 M138,92 L122,94 M137,103 L122,101" stroke="${rim}" stroke-width="2.8" stroke-linecap="round" opacity="0.7"/>
        `,
        fx: 80, fy: 92, ax: 80, ay: 52, tagPos: [122, 108],
      };

    case 'bunny':
      return {
        clip: `<path d="M60,58 C44,16 66,8 73,52 C78,51 82,51 87,52 C94,8 116,16 100,58 C122,66 132,88 128,108 C124,132 104,136 80,136 C56,136 36,132 32,108 C28,88 38,66 60,58 Z"/>`,
        back: `
          <ellipse cx="57" cy="36" rx="13" ry="27" transform="rotate(-10 57 36)" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
          <ellipse cx="103" cy="36" rx="13" ry="27" transform="rotate(10 103 36)" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
          <ellipse cx="57" cy="37" rx="6" ry="17" transform="rotate(-10 57 37)" fill="${p.cheek}" opacity="0.65"/>
          <ellipse cx="103" cy="37" rx="6" ry="17" transform="rotate(10 103 37)" fill="${p.cheek}" opacity="0.65"/>
        `,
        body: `<ellipse cx="80" cy="96" rx="49" ry="40"/>`,
        inner: `<ellipse cx="80" cy="117" rx="22" ry="11" fill="${p.highlight}" opacity="0.5"/>`,
        fx: 80, fy: 94, ax: 80, ay: 56, tagPos: [119, 109],
      };

    case 'dino':
      return {
        clip: `<path d="M40,126 C26,112 26,80 42,60 C54,46 86,44 106,56 C128,70 134,98 122,122 C112,135 52,136 40,126 Z"/>`,
        back: `
          <path d="M62,48 L70,31 L80,46 L92,31 L101,49 L116,42 L117,60 L132,62 L123,78" fill="${p.accent}" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M124,108 Q144,106 140,122 Q134,132 118,124 Z" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
        `,
        body: `<path d="M40,126 C24,112 25,78 44,58 C60,42 94,42 112,60 C129,78 132,108 118,124 C104,136 56,136 40,126 Z"/>`,
        inner: `
          <ellipse cx="64" cy="118" rx="18" ry="11" fill="${p.secondary}" opacity="0.78"/>
          <circle cx="98" cy="70" r="6" fill="${p.shade}" opacity="0.35"/>
          <circle cx="110" cy="84" r="4.5" fill="${p.shade}" opacity="0.35"/>
        `,
        fx: 72, fy: 88, ax: 75, ay: 49, tagPos: [115, 108],
      };

    case 'donut':
      return {
        clip: `<path d="M80,32 C116,32 140,56 140,86 C140,116 116,138 80,138 C44,138 20,116 20,86 C20,56 44,32 80,32 Z M80,68 C70,68 62,75 62,84 C62,93 70,100 80,100 C90,100 98,93 98,84 C98,75 90,68 80,68 Z"/>`,
        back: '',
        body: `<ellipse cx="80" cy="86" rx="58" ry="50"/>`,
        inner: `
          <path d="M24,84 C24,52 49,36 80,36 C111,36 136,52 136,84 C128,96 119,86 110,95 C101,103 94,89 80,92 C66,95 57,103 48,93 C39,84 31,96 24,84 Z" fill="${p.secondary}" opacity="0.88" stroke="${rim}" stroke-width="2.5"/>
          <circle cx="80" cy="84" r="15" fill="#FFF8F2" stroke="${rim}" stroke-width="3.5"/>
          <rect x="44" y="54" width="11" height="4.5" rx="2.2" transform="rotate(-24 49 56)" fill="${p.accent}"/>
          <rect x="103" y="52" width="11" height="4.5" rx="2.2" transform="rotate(28 108 54)" fill="${p.accent}"/>
          <rect x="66" y="45" width="10" height="4.5" rx="2.2" transform="rotate(12 71 47)" fill="${p.cheek}"/>
          <rect x="92" y="46" width="10" height="4.5" rx="2.2" transform="rotate(-18 97 48)" fill="${p.primary}"/>
        `,
        fx: 80, fy: 112, ax: 80, ay: 39, tagPos: [128, 102],
      };

    case 'cupcake':
      return {
        clip: `<path d="M38,88 C26,74 36,54 54,52 C56,36 70,28 82,28 C98,28 108,38 108,52 C126,54 134,74 122,88 L112,130 C106,136 54,136 48,130 Z"/>`,
        back: `
          <path d="M40,90 L50,130 C54,136 106,136 110,130 L120,90 Z" fill="${p.secondary}" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M60,92 L65,132 M80,92 L80,134 M100,92 L95,132" stroke="${p.shade}" stroke-width="3" opacity="0.55" stroke-linecap="round"/>
        `,
        body: `<path d="M36,92 C24,78 34,54 53,52 C54,34 68,26 80,26 C92,26 106,34 107,52 C126,54 136,78 124,92 C116,100 104,90 94,96 C84,102 74,90 64,96 C54,102 44,98 36,92 Z"/>`,
        inner: `
          <circle cx="80" cy="24" r="9.5" fill="#FF5D8F" stroke="${rim}" stroke-width="3"/>
          <circle cx="77" cy="21" r="2.8" fill="#FFFFFF" opacity="0.8"/>
          <path d="M48,74 Q64,62 80,74 Q96,62 112,74" fill="none" stroke="${p.highlight}" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
        `,
        fx: 80, fy: 112, ax: 105, ay: 38, tagPos: [117, 114],
      };

    case 'avocado':
      return {
        clip: `<path d="M80,26 C100,26 110,50 118,74 C126,96 126,134 80,136 C34,134 34,96 42,74 C50,50 60,26 80,26 Z"/>`,
        back: '',
        body: `<path d="M80,26 C101,26 111,50 119,74 C127,98 126,134 80,136 C34,134 33,98 41,74 C49,50 59,26 80,26 Z"/>`,
        inner: `
          <path d="M80,35 C95,35 104,55 110,75 C117,96 116,125 80,127 C44,125 43,96 50,75 C56,55 65,35 80,35 Z" fill="${p.secondary}" opacity="0.9"/>
          <circle cx="80" cy="100" r="21" fill="#8C5432" stroke="${rim}" stroke-width="3"/>
          <ellipse cx="73" cy="93" rx="6" ry="3.5" transform="rotate(-30 73 93)" fill="#C68B59" opacity="0.7"/>
        `,
        fx: 80, fy: 66, ax: 80, ay: 30, tagPos: [116, 108],
      };

    case 'ghost':
      return {
        clip: `<path d="M80,26 C114,26 130,52 130,86 L130,124 C124,134 114,120 104,128 C94,136 86,120 80,128 C74,136 66,120 56,128 C46,136 36,134 30,124 L30,86 C30,52 46,26 80,26 Z"/>`,
        back: `
          <path d="M32,88 Q16,92 22,106 Q28,112 34,104" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}" stroke-linecap="round"/>
          <path d="M128,88 Q144,92 138,106 Q132,112 126,104" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}" stroke-linecap="round"/>
        `,
        body: `<path d="M80,26 C114,26 130,52 130,86 L130,122 C123,134 113,118 104,127 C95,136 86,118 80,127 C74,136 65,118 56,127 C47,136 37,134 30,122 L30,86 C30,52 46,26 80,26 Z"/>`,
        inner: '',
        fx: 80, fy: 80, ax: 80, ay: 31, tagPos: [122, 104],
      };

    case 'axolotl':
      return {
        clip: `<path d="M80,46 C114,46 132,68 132,96 C132,122 112,136 80,136 C48,136 28,122 28,96 C28,68 46,46 80,46 Z"/>`,
        back: `
          <path d="M34,74 L14,60 Q10,68 20,76 L11,84 Q12,94 24,94 L16,104 Q20,113 33,104" fill="${p.accent}" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M126,74 L146,60 Q150,68 140,76 L149,84 Q148,94 136,94 L144,104 Q140,113 127,104" fill="${p.accent}" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
        `,
        body: `<ellipse cx="80" cy="92" rx="52" ry="44"/>`,
        inner: `<ellipse cx="80" cy="118" rx="28" ry="12" fill="${p.highlight}" opacity="0.45"/>`,
        fx: 80, fy: 91, ax: 80, ay: 50, tagPos: [120, 114],
      };

    case 'frog':
      return {
        clip: `<path d="M40,60 C38,34 68,30 72,54 C77,52 83,52 88,54 C92,30 122,34 120,60 C134,72 136,100 124,118 C112,134 48,134 36,118 C24,100 26,72 40,60 Z"/>`,
        back: `
          <circle cx="52" cy="52" r="16" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
          <circle cx="108" cy="52" r="16" fill="url(#${uid}-fill)" stroke="${rim}" stroke-width="${sw}"/>
        `,
        body: `<ellipse cx="80" cy="94" rx="54" ry="40"/>`,
        inner: `
          <ellipse cx="80" cy="112" rx="34" ry="16" fill="${p.secondary}" opacity="0.72"/>
          <circle cx="52" cy="52" r="7.5" fill="#FFFFFF" opacity="0.85"/>
          <circle cx="108" cy="52" r="7.5" fill="#FFFFFF" opacity="0.85"/>
          <circle cx="52" cy="52" r="4.2" fill="${rim}"/>
          <circle cx="108" cy="52" r="4.2" fill="${rim}"/>
        `,
        fx: 80, fy: 94, ax: 80, ay: 56, tagPos: [124, 110],
      };

    case 'strawberry':
      return {
        clip: `<path d="M80,44 C118,44 132,70 124,102 C116,128 96,138 80,138 C64,138 44,128 36,102 C28,70 42,44 80,44 Z"/>`,
        back: '',
        body: `<path d="M80,44 C118,44 132,70 124,102 C116,128 96,138 80,138 C64,138 44,128 36,102 C28,70 42,44 80,44 Z"/>`,
        inner: `
          <path d="M48,54 Q60,34 80,44 Q100,34 112,54 Q98,64 88,52 Q80,68 72,52 Q62,64 48,54 Z" fill="#52C478" stroke="${rim}" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="M80,44 Q82,30 88,26" fill="none" stroke="#3D8C56" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="48" cy="86" rx="2.5" ry="4.5" transform="rotate(-12 48 86)" fill="${p.secondary}" opacity="0.88"/>
          <ellipse cx="112" cy="86" rx="2.5" ry="4.5" transform="rotate(12 112 86)" fill="${p.secondary}" opacity="0.88"/>
          <ellipse cx="58" cy="116" rx="2.5" ry="4.5" transform="rotate(-18 58 116)" fill="${p.secondary}" opacity="0.88"/>
          <ellipse cx="102" cy="116" rx="2.5" ry="4.5" transform="rotate(18 102 116)" fill="${p.secondary}" opacity="0.88"/>
          <ellipse cx="80" cy="124" rx="2.5" ry="4.5" fill="${p.secondary}" opacity="0.88"/>
        `,
        fx: 80, fy: 88, ax: 80, ay: 40, tagPos: [118, 108],
      };

    case 'toast':
      return {
        clip: `<path d="M40,70 C24,52 38,30 80,30 C122,30 136,52 120,70 L124,122 C124,132 114,136 104,136 L56,136 C46,136 36,132 36,122 Z"/>`,
        back: '',
        body: `<path d="M40,70 C24,52 38,30 80,30 C122,30 136,52 120,70 L124,122 C124,132 114,136 104,136 L56,136 C46,136 36,132 36,122 Z"/>`,
        inner: `
          <path d="M48,73 C37,60 47,42 80,42 C113,42 123,60 112,73 L115,118 C115,124 109,127 101,127 L59,127 C51,127 45,124 45,118 Z" fill="${p.highlight}" opacity="0.72"/>
          <rect x="66" y="54" width="28" height="17" rx="5" fill="#FFE66D" stroke="${rim}" stroke-width="2.4" opacity="0.92"/>
        `,
        fx: 80, fy: 96, ax: 80, ay: 34, tagPos: [116, 114],
      };

    case 'boba':
      return {
        clip: `<path d="M42,58 L118,58 L110,126 C108,134 96,138 80,138 C64,138 52,134 50,126 Z"/>`,
        back: `
          <path d="M84,56 L96,18 L108,21 L96,56 Z" fill="${p.accent}" stroke="${rim}" stroke-width="${sw}" stroke-linejoin="round"/>
          <path d="M36,56 C36,36 56,28 80,28 C104,28 124,36 124,56 Z" fill="${p.highlight}" stroke="${rim}" stroke-width="${sw}"/>
        `,
        body: `<path d="M40,56 L120,56 L112,126 C110,134 98,138 80,138 C62,138 50,134 48,126 Z"/>`,
        inner: `
          <rect x="35" y="52" width="90" height="12" rx="6" fill="${p.secondary}" stroke="${rim}" stroke-width="3.2"/>
          <circle cx="62" cy="122" r="7.5" fill="${rim}" opacity="0.88"/>
          <circle cx="80" cy="125" r="7.5" fill="${rim}" opacity="0.88"/>
          <circle cx="98" cy="122" r="7.5" fill="${rim}" opacity="0.88"/>
          <circle cx="71" cy="113" r="6.5" fill="${rim}" opacity="0.82"/>
          <circle cx="89" cy="113" r="6.5" fill="${rim}" opacity="0.82"/>
        `,
        fx: 80, fy: 86, ax: 66, ay: 34, tagPos: [113, 108],
      };

    case 'cloud':
      return {
        clip: `<path d="M36,118 C16,116 14,88 34,80 C30,54 58,42 74,56 C86,34 120,40 122,68 C144,74 146,112 122,118 Z"/>`,
        back: '',
        body: `<path d="M36,118 C15,116 14,86 35,78 C31,50 62,38 77,54 C88,30 124,38 125,68 C146,74 146,114 122,118 Z"/>`,
        inner: `<path d="M40,108 Q80,118 120,108" fill="none" stroke="${p.highlight}" stroke-width="4.5" stroke-linecap="round" opacity="0.5"/>`,
        fx: 80, fy: 86, ax: 96, ay: 42, tagPos: [128, 104],
      };

    case 'star':
      return {
        clip: `<path d="M80,22 L97,60 L139,64 L107,92 L117,133 L80,112 L43,133 L53,92 L21,64 L63,60 Z"/>`,
        back: '',
        body: `<path d="M80,22 C86,22 93,49 99,57 C107,61 138,57 140,64 C142,72 115,85 110,93 C109,102 124,129 117,134 C110,139 89,115 80,114 C71,115 50,139 43,134 C36,129 51,102 50,93 C45,85 18,72 20,64 C22,57 53,61 61,57 C67,49 74,22 80,22 Z"/>`,
        inner: '',
        fx: 80, fy: 84, ax: 80, ay: 34, tagPos: [112, 104],
      };

    case 'mochi':
    default:
      return {
        clip: `<path d="M24,102 C22,56 50,38 80,38 C110,38 138,56 136,102 C135,126 114,136 80,136 C46,136 25,126 24,102 Z"/>`,
        back: '',
        body: `<path d="M24,102 C22,56 50,38 80,38 C110,38 138,56 136,102 C135,126 114,136 80,136 C46,136 25,126 24,102 Z"/>`,
        inner: `<ellipse cx="80" cy="120" rx="30" ry="8" fill="${p.highlight}" opacity="0.35"/>`,
        fx: 80, fy: 90, ax: 80, ay: 40, tagPos: [124, 108],
      };
  }
}

function buildMaterialLayers(material, p, rng, uid, clipPathRef) {
  let defs = '';
  let overlay = '';
  let bodyAttrs = `fill="url(#${uid}-fill)" stroke="${p.rim}" stroke-width="4" stroke-linejoin="round"`;
  let outerAura = '';

  switch (material) {
    case 'jelly':
      defs = `
        <radialGradient id="${uid}-fill" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="${p.highlight}" stop-opacity="0.95"/>
          <stop offset="45%" stop-color="${p.primary}" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="${p.shade}" stop-opacity="0.88"/>
        </radialGradient>
        <linearGradient id="${uid}-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.78"/>
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
        </linearGradient>
      `;
      overlay = `
        <g clip-path="${clipPathRef}">
          <ellipse cx="55" cy="58" rx="18" ry="10" transform="rotate(-28 55 58)" fill="url(#${uid}-shine)"/>
          <circle cx="44" cy="74" r="3.8" fill="#FFFFFF" opacity="0.75"/>
          <circle cx="108" cy="108" r="6" fill="#FFFFFF" opacity="0.35"/>
          <circle cx="98" cy="119" r="3.2" fill="#FFFFFF" opacity="0.45"/>
          <circle cx="52" cy="110" r="4.5" fill="#FFFFFF" opacity="0.3"/>
          <circle cx="114" cy="72" r="3" fill="#FFFFFF" opacity="0.4"/>
          <path d="M28,116 Q80,142 132,116" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.38" stroke-linecap="round"/>
        </g>
      `;
      break;

    case 'glitter': {
      defs = `
        <linearGradient id="${uid}-fill" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="${p.highlight}"/>
          <stop offset="35%" stop-color="${p.primary}"/>
          <stop offset="100%" stop-color="${p.shade}"/>
        </linearGradient>
      `;
      let specks = '';
      for (let i = 0; i < 14; i++) {
        const x = 32 + rng() * 96;
        const y = 38 + rng() * 88;
        const s = 3 + rng() * 4.5;
        const c = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? p.accent : '#FFF6A3';
        specks += `<path d="M${x},${y - s} L${x + s * 0.3},${y - s * 0.3} L${x + s},${y} L${x + s * 0.3},${y + s * 0.3} L${x},${y + s} L${x - s * 0.3},${y + s * 0.3} L${x - s},${y} L${x - s * 0.3},${y - s * 0.3} Z" fill="${c}" opacity="${(0.65 + rng() * 0.35).toFixed(2)}"/>`;
      }
      overlay = `<g clip-path="${clipPathRef}">${specks}<ellipse cx="56" cy="56" rx="14" ry="6" transform="rotate(-24 56 56)" fill="#FFFFFF" opacity="0.42"/></g>`;
      break;
    }

    case 'holo':
      defs = `
        <linearGradient id="${uid}-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.primary}"/>
          <stop offset="35%" stop-color="${p.secondary}"/>
          <stop offset="70%" stop-color="${p.accent}"/>
          <stop offset="100%" stop-color="${p.primary}"/>
        </linearGradient>
        <linearGradient id="${uid}-holo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FF9CEE" stop-opacity="0.1"/>
          <stop offset="28%" stop-color="#FFFFFF" stop-opacity="0.65"/>
          <stop offset="48%" stop-color="#85E3FF" stop-opacity="0.45"/>
          <stop offset="68%" stop-color="#FFFFD1" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="#B28DFF" stop-opacity="0.15"/>
        </linearGradient>
      `;
      overlay = `
        <g clip-path="${clipPathRef}">
          <polygon points="10,20 72,20 120,145 58,145" fill="url(#${uid}-holo)" opacity="0.72"/>
          <polygon points="88,20 108,20 156,145 136,145" fill="#FFFFFF" opacity="0.32"/>
          <path d="M46,56 L49,49 L52,56 L59,59 L52,62 L49,69 L46,62 L39,59 Z" fill="#FFFFFF" opacity="0.88"/>
          <path d="M112,72 L114,67 L116,72 L121,74 L116,76 L114,81 L112,76 L107,74 Z" fill="#FFFFFF" opacity="0.82"/>
        </g>
      `;
      break;

    case 'tiedye':
      defs = `
        <radialGradient id="${uid}-fill" cx="30%" cy="25%" r="85%">
          <stop offset="0%" stop-color="${p.secondary}"/>
          <stop offset="40%" stop-color="${p.primary}"/>
          <stop offset="72%" stop-color="${p.accent}"/>
          <stop offset="100%" stop-color="${p.shade}"/>
        </radialGradient>
        <linearGradient id="${uid}-swirl1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.65"/>
          <stop offset="100%" stop-color="${p.secondary}" stop-opacity="0.65"/>
        </linearGradient>
      `;
      overlay = `
        <g clip-path="${clipPathRef}">
          <circle cx="52" cy="68" r="28" fill="url(#${uid}-swirl1)" opacity="0.58"/>
          <circle cx="108" cy="96" r="26" fill="${p.secondary}" opacity="0.48"/>
          <circle cx="72" cy="122" r="22" fill="${p.cheek}" opacity="0.4"/>
          <path d="M26,78 Q62,50 92,82 T138,76" fill="none" stroke="${p.highlight}" stroke-width="10" opacity="0.45" stroke-linecap="round"/>
        </g>
      `;
      break;

    case 'velvet': {
      defs = `
        <radialGradient id="${uid}-fill" cx="42%" cy="32%" r="72%">
          <stop offset="0%" stop-color="${p.highlight}"/>
          <stop offset="55%" stop-color="${p.primary}"/>
          <stop offset="100%" stop-color="${p.shade}"/>
        </radialGradient>
      `;
      let dots = '';
      for (let i = 0; i < 42; i++) {
        const x = 24 + rng() * 112;
        const y = 30 + rng() * 106;
        const r = 0.8 + rng() * 1.1;
        dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${i % 2 === 0 ? '#FFFFFF' : p.rim}" opacity="0.16"/>`;
      }
      overlay = `<g clip-path="${clipPathRef}">${dots}</g>`;
      break;
    }

    case 'glow':
      defs = `
        <radialGradient id="${uid}-fill" cx="50%" cy="45%" r="62%">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="35%" stop-color="${p.highlight}"/>
          <stop offset="75%" stop-color="${p.primary}"/>
          <stop offset="100%" stop-color="${p.accent}"/>
        </radialGradient>
        <filter id="${uid}-glow" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="5.5" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      `;
      outerAura = `<ellipse cx="80" cy="90" rx="58" ry="48" fill="${p.accent}" opacity="0.32" filter="url(#${uid}-glow)"/>`;
      bodyAttrs = `fill="url(#${uid}-fill)" stroke="${p.accent}" stroke-width="4.5" stroke-linejoin="round"`;
      overlay = `<g clip-path="${clipPathRef}"><ellipse cx="80" cy="82" rx="34" ry="26" fill="#FFFFFF" opacity="0.28"/></g>`;
      break;

    case 'fake':
      defs = `
        <linearGradient id="${uid}-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${p.secondary}"/>
          <stop offset="50%" stop-color="${p.primary}"/>
          <stop offset="100%" stop-color="${p.shade}"/>
        </linearGradient>
      `;
      bodyAttrs = `fill="url(#${uid}-fill)" stroke="${p.rim}" stroke-width="4" stroke-dasharray="18 2 100 1.5" stroke-linejoin="round"`;
      overlay = `
        <g clip-path="${clipPathRef}">
          <line x1="80" y1="20" x2="80" y2="140" stroke="#FFFFFF" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.45"/>
          <path d="M40,56 Q62,40 84,48 L76,58 Q58,52 44,64 Z" fill="#FFFFFF" opacity="0.58"/>
          <ellipse cx="106" cy="58" rx="6" ry="3" transform="rotate(20 106 58)" fill="#FFFFFF" opacity="0.5"/>
          <circle cx="110" cy="112" r="2.2" fill="${p.rim}" opacity="0.28"/>
        </g>
      `;
      break;

    case 'matte':
    default:
      defs = `
        <radialGradient id="${uid}-fill" cx="38%" cy="30%" r="74%">
          <stop offset="0%" stop-color="${p.highlight}"/>
          <stop offset="48%" stop-color="${p.primary}"/>
          <stop offset="100%" stop-color="${p.shade}"/>
        </radialGradient>
      `;
      overlay = `<g clip-path="${clipPathRef}"><ellipse cx="56" cy="58" rx="14" ry="6.5" transform="rotate(-24 56 58)" fill="#FFFFFF" opacity="0.34"/></g>`;
      break;
  }

  return { defs, overlay, bodyAttrs, outerAura };
}

function buildFace(face, fx, fy, p, overrideFace) {
  const rim = p.rim;
  const cheek = p.cheek;
  const active = overrideFace || face;

  const cheeks = (op = 0.55, r = 6.5) => `
    <ellipse cx="${fx - 21}" cy="${fy + 6}" rx="${r + 1.5}" ry="${r - 1.5}" fill="${cheek}" opacity="${op}"/>
    <ellipse cx="${fx + 21}" cy="${fy + 6}" rx="${r + 1.5}" ry="${r - 1.5}" fill="${cheek}" opacity="${op}"/>
  `;

  if (active === 'squished') {
    return `
      ${cheeks(0.75, 8)}
      <path d="M${fx - 20},${fy - 5} L${fx - 10},${fy} L${fx - 20},${fy + 5}" fill="none" stroke="${rim}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${fx + 20},${fy - 5} L${fx + 10},${fy} L${fx + 20},${fy + 5}" fill="none" stroke="${rim}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="${fx}" cy="${fy + 9}" rx="7.5" ry="6" fill="#FF7C9C" stroke="${rim}" stroke-width="3"/>
    `;
  }

  switch (active) {
    case 'sleepy':
      return `${cheeks(0.5)}<path d="M${fx - 20},${fy} Q${fx - 14},${fy + 5} ${fx - 8},${fy}" fill="none" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><path d="M${fx + 8},${fy} Q${fx + 14},${fy + 5} ${fx + 20},${fy}" fill="none" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="${fx}" cy="${fy + 9}" rx="4" ry="3" fill="${rim}" opacity="0.8"/>`;
    case 'derpy':
      return `${cheeks(0.55)}<circle cx="${fx - 15}" cy="${fy - 2}" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.5"/><circle cx="${fx - 13}" cy="${fy - 3}" r="2.8" fill="${rim}"/><circle cx="${fx + 15}" cy="${fy + 1}" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.5"/><circle cx="${fx + 13}" cy="${fy + 2}" r="2.8" fill="${rim}"/><path d="M${fx - 7},${fy + 9} Q${fx},${fy + 13} ${fx + 7},${fy + 8}" fill="none" stroke="${rim}" stroke-width="3" stroke-linecap="round"/><path d="M${fx + 1},${fy + 10.5} Q${fx + 5},${fy + 17} ${fx + 8},${fy + 10}" fill="#FF6F91" stroke="${rim}" stroke-width="2"/>`;
    case 'sparkle':
      return `${cheeks(0.62)}<circle cx="${fx - 14}" cy="${fy - 1}" r="6" fill="${rim}"/><circle cx="${fx + 14}" cy="${fy - 1}" r="6" fill="${rim}"/><circle cx="${fx - 16}" cy="${fy - 3.5}" r="2.3" fill="#FFFFFF"/><circle cx="${fx - 11.8}" cy="${fy + 1.4}" r="1.2" fill="#FFFFFF"/><circle cx="${fx + 12}" cy="${fy - 3.5}" r="2.3" fill="#FFFFFF"/><circle cx="${fx + 16.2}" cy="${fy + 1.4}" r="1.2" fill="#FFFFFF"/><path d="M${fx - 6},${fy + 7} Q${fx},${fy + 14} ${fx + 6},${fy + 7}" fill="none" stroke="${rim}" stroke-width="3" stroke-linecap="round"/>`;
    case 'wink':
      return `${cheeks(0.6)}<circle cx="${fx - 14}" cy="${fy - 1}" r="5" fill="${rim}"/><circle cx="${fx - 15.8}" cy="${fy - 3}" r="1.9" fill="#FFFFFF"/><path d="M${fx + 8},${fy} Q${fx + 14},${fy - 6} ${fx + 20},${fy}" fill="none" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><path d="M${fx - 5},${fy + 7} Q${fx},${fy + 14} ${fx + 7},${fy + 6}" fill="none" stroke="${rim}" stroke-width="3" stroke-linecap="round"/>`;
    case 'blush':
      return `${cheeks(0.82, 8.5)}<line x1="${fx - 25}" y1="${fy + 7}" x2="${fx - 22}" y2="${fy + 4}" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/><line x1="${fx + 22}" y1="${fy + 7}" x2="${fx + 25}" y2="${fy + 4}" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/><circle cx="${fx - 14}" cy="${fy - 1}" r="4.8" fill="${rim}"/><circle cx="${fx + 14}" cy="${fy - 1}" r="4.8" fill="${rim}"/><circle cx="${fx - 15.5}" cy="${fy - 2.6}" r="1.7" fill="#FFFFFF"/><circle cx="${fx + 12.5}" cy="${fy - 2.6}" r="1.7" fill="#FFFFFF"/><path d="M${fx - 4.5},${fy + 7.5} Q${fx},${fy + 11.5} ${fx + 4.5},${fy + 7.5}" fill="none" stroke="${rim}" stroke-width="2.8" stroke-linecap="round"/>`;
    case 'surprised':
      return `${cheeks(0.45)}<circle cx="${fx - 14}" cy="${fy - 2}" r="5.8" fill="${rim}"/><circle cx="${fx + 14}" cy="${fy - 2}" r="5.8" fill="${rim}"/><circle cx="${fx - 15.5}" cy="${fy - 4}" r="2.2" fill="#FFFFFF"/><circle cx="${fx + 12.5}" cy="${fy - 4}" r="2.2" fill="#FFFFFF"/><ellipse cx="${fx}" cy="${fy + 10}" rx="5.2" ry="6.5" fill="#FF7C9C" stroke="${rim}" stroke-width="2.6"/>`;
    case 'cat_mouth':
      return `${cheeks(0.58)}<circle cx="${fx - 14}" cy="${fy - 1}" r="4.8" fill="${rim}"/><circle cx="${fx + 14}" cy="${fy - 1}" r="4.8" fill="${rim}"/><circle cx="${fx - 15.4}" cy="${fy - 2.6}" r="1.7" fill="#FFFFFF"/><circle cx="${fx + 12.6}" cy="${fy - 2.6}" r="1.7" fill="#FFFFFF"/><path d="M${fx - 8},${fy + 6.5} Q${fx - 4},${fy + 12.5} ${fx},${fy + 6.5} Q${fx + 4},${fy + 12.5} ${fx + 8},${fy + 6.5}" fill="none" stroke="${rim}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'chill':
      return `${cheeks(0.45)}<path d="M${fx - 20},${fy - 2} L${fx - 8},${fy - 2}" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><path d="M${fx + 8},${fy - 2} L${fx + 20},${fy - 2}" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><circle cx="${fx - 14}" cy="${fy + 1}" r="3.4" fill="${rim}"/><circle cx="${fx + 14}" cy="${fy + 1}" r="3.4" fill="${rim}"/><path d="M${fx - 6},${fy + 9} Q${fx + 2},${fy + 11.5} ${fx + 9},${fy + 7}" fill="none" stroke="${rim}" stroke-width="2.8" stroke-linecap="round"/>`;
    case 'grumpy':
      return `${cheeks(0.45)}<path d="M${fx - 21},${fy - 8} L${fx - 8},${fy - 3.5}" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><path d="M${fx + 21},${fy - 8} L${fx + 8},${fy - 3.5}" stroke="${rim}" stroke-width="3.2" stroke-linecap="round"/><circle cx="${fx - 14}" cy="${fy + 1}" r="4.3" fill="${rim}"/><circle cx="${fx + 14}" cy="${fy + 1}" r="4.3" fill="${rim}"/><path d="M${fx - 6},${fy + 12} Q${fx},${fy + 6} ${fx + 6},${fy + 12}" fill="none" stroke="${rim}" stroke-width="2.8" stroke-linecap="round"/>`;
    case 'happy':
    default:
      return `${cheeks(0.58)}<path d="M${fx - 20},${fy} Q${fx - 14},${fy - 7} ${fx - 8},${fy}" fill="none" stroke="${rim}" stroke-width="3.3" stroke-linecap="round"/><path d="M${fx + 8},${fy} Q${fx + 14},${fy - 7} ${fx + 20},${fy}" fill="none" stroke="${rim}" stroke-width="3.3" stroke-linecap="round"/><path d="M${fx - 7},${fy + 6} Q${fx},${fy + 15} ${fx + 7},${fy + 6}" fill="#FF7C9C" stroke="${rim}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
}

function buildAccessory(accessory, spec, p) {
  if (!accessory || accessory === 'none') return '';
  const { ax, ay, fx, fy, tagPos } = spec;
  const rim = p.rim;

  switch (accessory) {
    case 'tiny_bow':
      return `<g transform="translate(${ax + 16}, ${ay - 4}) rotate(14)"><path d="M0,0 C-14,-11 -16,9 0,3 C16,9 14,-11 0,0 Z" fill="#FF6B9E" stroke="${rim}" stroke-width="2.8" stroke-linejoin="round"/><circle cx="0" cy="1" r="4" fill="#FFD166" stroke="${rim}" stroke-width="2.5"/></g>`;
    case 'mini_hat':
      return `<g transform="translate(${ax}, ${ay - 8}) rotate(-6)"><ellipse cx="0" cy="6" rx="22" ry="6" fill="#4A3F6B" stroke="${rim}" stroke-width="2.8"/><rect x="-13" y="-15" width="26" height="20" rx="5" fill="#6D5E96" stroke="${rim}" stroke-width="2.8"/><rect x="-13" y="-3" width="26" height="6" fill="${p.accent}" stroke="${rim}" stroke-width="1.8"/></g>`;
    case 'sunglasses':
      return `<g transform="translate(${fx}, ${fy - 1})"><rect x="-25" y="-8" width="21" height="14" rx="5" fill="#2A2438" stroke="${rim}" stroke-width="2.6"/><rect x="4" y="-8" width="21" height="14" rx="5" fill="#2A2438" stroke="${rim}" stroke-width="2.6"/><line x1="-4" y1="-2" x2="4" y2="-2" stroke="${rim}" stroke-width="3.2"/><line x1="-21" y1="-4" x2="-15" y2="2" stroke="#FFFFFF" stroke-width="2" opacity="0.55" stroke-linecap="round"/><line x1="8" y1="-4" x2="14" y2="2" stroke="#FFFFFF" stroke-width="2" opacity="0.55" stroke-linecap="round"/></g>`;
    case 'heart_tag': {
      const [tx, ty] = tagPos;
      return `<g transform="translate(${tx}, ${ty}) rotate(18)"><line x1="-8" y1="-10" x2="0" y2="-2" stroke="${rim}" stroke-width="2.2"/><path d="M0,12 C-12,3 -14,-8 -5,-8 C-1,-8 0,-4 0,-4 C0,-4 1,-8 5,-8 C14,-8 12,3 0,12 Z" fill="#FF5D8F" stroke="${rim}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="-4" cy="-3" r="1.5" fill="#FFFFFF" opacity="0.8"/></g>`;
    }
    case 'sprinkle_topping':
      return `<g transform="translate(${ax}, ${ay + 4})"><rect x="-22" y="-3" width="9" height="4" rx="2" transform="rotate(-22 -18 -1)" fill="#FF5D8F"/><rect x="-8" y="-8" width="9" height="4" rx="2" transform="rotate(15 -3 -6)" fill="#52F2FF"/><rect x="6" y="-6" width="9" height="4" rx="2" transform="rotate(-14 10 -4)" fill="#FFE66D"/><rect x="18" y="-1" width="9" height="4" rx="2" transform="rotate(28 22 1)" fill="#A8E6CF"/><rect x="-1" y="2" width="8" height="3.8" rx="1.9" transform="rotate(-8 3 4)" fill="#C3A6FF"/></g>`;
    case 'flower_clip':
      return `<g transform="translate(${ax - 18}, ${ay + 2}) rotate(-12)"><circle cx="0" cy="-7" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.1"/><circle cx="6.5" cy="-2" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.1"/><circle cx="4" cy="6" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.1"/><circle cx="-4" cy="6" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.1"/><circle cx="-6.5" cy="-2" r="5.5" fill="#FFFFFF" stroke="${rim}" stroke-width="2.1"/><circle cx="0" cy="0" r="4.8" fill="#FFD166" stroke="${rim}" stroke-width="2"/></g>`;
    case 'crown':
      return `<g transform="translate(${ax}, ${ay - 8})"><path d="M-18,8 L-21,-10 L-8,-1 L0,-16 L8,-1 L21,-10 L18,8 Z" fill="#FFD43B" stroke="${rim}" stroke-width="2.8" stroke-linejoin="round"/><circle cx="-11" cy="2" r="2.2" fill="#FF5D8F"/><circle cx="0" cy="1" r="2.6" fill="#52C4FF"/><circle cx="11" cy="2" r="2.2" fill="#FF5D8F"/></g>`;
    default:
      return '';
  }
}

function buildTemplate(squishie, overrideFace) {
  const token = '__SQID__';
  const p = getPaletteMeta(squishie.palette);
  const rng = createRng((squishie.seed || 1234) ^ 0x9e3779b9);
  const spec = getShapeSpec(squishie.shape, p, token);
  const mat = buildMaterialLayers(squishie.material, p, rng, token, `url(#${token}-clip)`);

  const faceMarkup = buildFace(squishie.face, spec.fx, spec.fy, p, overrideFace);
  const accessoryMarkup = buildAccessory(squishie.accessory, spec, p);

  const shinyLayer = squishie.isShiny
    ? `<g class="sq-shiny-halo">
        <circle cx="80" cy="86" r="64" fill="none" stroke="#FFD43B" stroke-width="3.5" stroke-dasharray="10 8" opacity="0.72"/>
        <path d="M22,42 L26,32 L30,42 L40,46 L30,50 L26,60 L22,50 L12,46 Z" fill="#FFD43B" stroke="#8C5800" stroke-width="1.6"/>
        <path d="M134,116 L137,108 L140,116 L148,119 L140,122 L137,130 L134,122 L126,119 Z" fill="#FFF3A3" stroke="#8C5800" stroke-width="1.4"/>
      </g>`
    : '';

  const serialBadge = squishie.editionSerial
    ? `<g transform="translate(8, 12)">
        <rect x="0" y="0" width="44" height="17" rx="6" fill="#FFD43B" stroke="#5C3A00" stroke-width="1.8"/>
        <text x="22" y="12" text-anchor="middle" font-size="8.5" font-weight="900" fill="#4A2E00" font-family="ui-rounded, system-ui">${escapeAttr(squishie.editionSerial)}</text>
      </g>`
    : '';

  const mintTwinkle = !squishie.isFake && !squishie.isShiny && (squishie.tripsOwned || 0) === 0
    ? `<path d="M136,30 L138.5,24 L141,30 L147,32.5 L141,35 L138.5,41 L136,35 L130,32.5 Z" fill="#FFFFFF" stroke="${p.rim}" stroke-width="1.2" opacity="0.9"/>`
    : '';

  const innerBody = `
  <defs>
    <clipPath id="${token}-clip">${spec.clip}</clipPath>
    ${mat.defs}
  </defs>
  ${shinyLayer}
  ${mat.outerAura}
  ${spec.back}
  <g class="sq-body-group">
    ${spec.body.replace('/>', ` ${mat.bodyAttrs}/>`)}
    ${spec.inner}
    ${mat.overlay}
  </g>
  ${faceMarkup}
  ${accessoryMarkup}
  ${mintTwinkle}
  ${serialBadge}`;

  return innerBody;
}

/**
 * Main entry point: returns an inline SVG string for the given squishie.
 * Uses LRU template cache with unique ID re-scoping so zero IDs collide.
 */
export function renderSquishieSVG(squishie, options = {}) {
  const uid = `sq${++svgUid}`;
  const size = options.size || 140;
  const overrideFace = options.overrideFace || null;
  const hideShadow = Boolean(options.hideShadow);
  const className = options.className ? ` ${options.className}` : '';

  const cacheKey = `${squishie.seed || 0}|${squishie.shape}|${squishie.material}|${squishie.palette}|${squishie.face}|${squishie.accessory}|${squishie.isShiny ? 1 : 0}|${squishie.editionSerial || ''}|${(squishie.tripsOwned || 0) === 0 ? 'm' : 'u'}|${overrideFace || ''}`;

  let template = svgTemplateCache.get(cacheKey);
  if (template) {
    // Refresh LRU order
    svgTemplateCache.delete(cacheKey);
    svgTemplateCache.set(cacheKey, template);
  } else {
    template = buildTemplate(squishie, overrideFace);
    svgTemplateCache.set(cacheKey, template);
    if (svgTemplateCache.size > SVG_CACHE_MAX) {
      const oldest = svgTemplateCache.keys().next().value;
      svgTemplateCache.delete(oldest);
    }
  }

  const scoped = template.replaceAll('__SQID__', uid);
  const label = options.ariaLabel || `${squishie.name} (${squishie.rarity})`;
  const shadowMarkup = hideShadow
    ? ''
    : `<ellipse cx="80" cy="144" rx="44" ry="8.5" fill="#4B3046" opacity="0.16"/>`;

  return `<svg class="squishie-svg${className}" width="${size}" height="${size}" viewBox="0 0 160 160" role="img" aria-label="${escapeAttr(label)}" xmlns="http://www.w3.org/2000/svg">${shadowMarkup}${scoped}</svg>`;
}

/**
 * Procedural SVG portrait for NPC Traders reacting to trade mood.
 */
export function renderTraderSVG(personaId, mood = 'neutral', size = 58) {
  const styles = {
    momo: { bg: '#FFB8D2', hair: '#6A3F5B', skin: '#FFE6D6', acc: 'bow' },
    kev: { bg: '#99D2FF', hair: '#3B4863', skin: '#F4CFB6', acc: 'cap' },
    pip: { bg: '#D2BCFF', hair: '#9E71D8', skin: '#FFF0E6', acc: 'flower' },
    zoe: { bg: '#FFE680', hair: '#E07A5F', skin: '#F6D3B8', acc: 'stars' },
    carl: { bg: '#8AEBC0', hair: '#4A4E5A', skin: '#E9BE9F', acc: 'tie' },
    lady_mochi: { bg: '#FFD8EE', hair: '#F29CC8', skin: '#FFF3EC', acc: 'crown' },
  };
  const st = styles[personaId] || styles.momo;
  const mouth = mood === 'happy'
    ? `<path d="M23,37 Q30,44 37,37" fill="#FF7C9C" stroke="#3A2636" stroke-width="2.4" stroke-linecap="round"/>`
    : mood === 'impatient'
      ? `<path d="M24,41 Q30,36 36,41" fill="none" stroke="#3A2636" stroke-width="2.4" stroke-linecap="round"/>`
      : `<path d="M25,38 Q30,41 35,38" fill="none" stroke="#3A2636" stroke-width="2.3" stroke-linecap="round"/>`;

  const acc = st.acc === 'bow'
    ? `<path d="M37,14 C30,8 30,20 38,16 C46,20 46,8 37,14 Z" fill="#FF5D8F" stroke="#3A2636" stroke-width="2"/>`
    : st.acc === 'cap'
      ? `<path d="M13,22 C15,10 45,10 47,22 Z" fill="#3B82F6" stroke="#3A2636" stroke-width="2"/><rect x="30" y="19" width="21" height="5" rx="2.5" fill="#2563EB" stroke="#3A2636" stroke-width="1.8"/>`
      : st.acc === 'flower'
        ? `<circle cx="16" cy="18" r="5" fill="#FFFFFF" stroke="#3A2636" stroke-width="1.8"/><circle cx="16" cy="18" r="2.2" fill="#FFD166"/>`
        : st.acc === 'crown'
          ? `<path d="M20,16 L18,6 L25,11 L30,4 L35,11 L42,6 L40,16 Z" fill="#FFD43B" stroke="#3A2636" stroke-width="2" stroke-linejoin="round"/>`
          : st.acc === 'tie'
            ? `<path d="M27,48 L33,48 L31,56 L29,56 Z" fill="#16A34A" stroke="#3A2636" stroke-width="1.6"/>`
            : `<path d="M44,12 L46,16 L50,18 L46,20 L44,24 L42,20 L38,18 L42,16 Z" fill="#FFD43B" stroke="#3A2636" stroke-width="1.4"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="2" width="56" height="56" rx="18" fill="${st.bg}" stroke="#3A2636" stroke-width="3"/>
    <circle cx="30" cy="30" r="18" fill="${st.hair}" stroke="#3A2636" stroke-width="2.6"/>
    <circle cx="30" cy="32" r="14.5" fill="${st.skin}" stroke="#3A2636" stroke-width="2.2"/>
    <ellipse cx="21" cy="34" rx="3.2" ry="2" fill="#FF8FAB" opacity="0.7"/>
    <ellipse cx="39" cy="34" rx="3.2" ry="2" fill="#FF8FAB" opacity="0.7"/>
    <circle cx="24" cy="29" r="2.6" fill="#3A2636"/>
    <circle cx="36" cy="29" r="2.6" fill="#3A2636"/>
    <circle cx="23.2" cy="28" r="0.9" fill="#FFFFFF"/>
    <circle cx="35.2" cy="28" r="0.9" fill="#FFFFFF"/>
    ${mouth}
    ${acc}
  </svg>`;
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
