// 그림 주문서. 모든 그림이 같은 도트 크기와 색을 쓰도록 STYLE 을 공유한다.
const STYLE = `Style: authentic low-resolution 2D side-view pixel art for a quiet, melancholic horror game set in an office tower at night.
Lineless: absolutely no outlines or contour strokes; shapes are separated only by flat tone changes. Big chunky square pixels on one consistent grid, 3-5 flat tones per material, very sparse dithering. No anti-aliasing, no blur, no smooth gradients, no bloom.
Use the attached pictures only as a guide for mood, lineless treatment and tonal range. Do not copy their characters or scenes.
No text, no letters, no numbers, no labels, no watermark, no frame, no grid lines.`;

const FLAT = 'Background: one perfectly flat solid magenta (#FF00FF) fill everywhere, with no floor, no cast shadow and no scenery. Never use magenta or pink inside the characters.';

const STAFF = `Two standard young office workers, elegant and good-looking in a quiet, melancholic way, drawn as slim pixel figures exactly 72 pixels tall, seen in three-quarter view facing RIGHT.
PROPORTIONS ARE CRITICAL: 3.6 heads tall. The head including hair is only 19 pixels tall and 18 pixels wide; narrow neck, slim shoulders, long legs that take up almost half of the height. NOT chibi, no big head.
FACE: refined and attractive, clearly readable: a slender tapered jaw, two clear dark eyes (each 3 pixels wide and 3-4 pixels tall, flat matte black irises that are completely dull: NO catch-light, NO sparkle, NO white or pale pixel inside the dark part, only a thin pale grey sliver of eye-white beside the iris), thin dark eyebrows, a one-pixel nose shade, a small calm mouth in a muted rose-grey tone, a soft shadow under the fringe. The features must have strong contrast against the skin, never washed out.
SKIN: very pale, cool, almost porcelain (#efe6e4, shade #c9bcc0), slightly tired.
HAIR: pure black with one subtle blue-black highlight tone. BOTH have a full fringe (bangs) hanging down over the forehead to just above the eyes.
MAN: short neat black hair with a soft fringe, slim very dark suit, white shirt, narrow black tie, black shoes.
WOMAN: straight black hair tied back in a sleek PONYTAIL at the back of the head, hanging down to the shoulder blades, clearly visible behind the neck as its own shape; full fringe over the forehead and one short strand beside the ear, no other loose hair, slim very dark suit jacket and knee-length pencil skirt, white blouse, sheer dark stockings, black low heels.
SUITS: nearly black charcoal (#15181f main, #232834 lit planes, #343b4a thin lit edges), much darker than mid grey, with just enough tone steps to read lapels, sleeves and folds.
Plain and generic office people, nobody stands out.`;

export const PROMPTS = {
  staff_base: {
    size: '1536x1024', refs: ['raw:staff_base.v1'],
    prompt: `Create the master character design for a game: the man on the left and the woman on the right, each standing still, full body.
The attached picture is the approved version. Keep both characters, their faces, suits, proportions, pose and pixel density. Change only two things: remove every catch-light from the eyes of both, and give the woman a ponytail instead of loose hair (keep her fringe).
${STAFF}
${STYLE}
Each big pixel is about 12 real pixels wide, so each figure is about 860 real pixels tall. Only two figures, large, wide gap between them, nothing else.
${FLAT}`,
  },
  ...Object.fromEntries(['man', 'woman'].map((who) => [`staff_${who}`, {
    size: '2880x2160', refs: ['raw:staff_base'],
    prompt: `Create a sprite sheet of ONE character: the ${who.toUpperCase()} from the attached master design. Keep exactly the same face, dull eyes without any catch-light, fringe, hairstyle, suit, colours, slim 3.6-heads proportions and pixel density in every pose. Do not make the head bigger.
${STAFF}
${STYLE}
Each big pixel is about 9 real pixels wide; a standing figure is about 650 real pixels tall. Keep the face as detailed and beautiful as in the master design in every pose.
${FLAT}
Layout: exactly 3 rows and 5 columns, evenly spaced, the same scale everywhere, wide empty gaps so nothing touches or is cropped. Facing right. Poses, left to right, top to bottom:
In the terrified poses the eyes are wide open: a clear eye-white with a tiny black pupil, framed above and below by a dark line so they stand out from the pale skin.
Row 1: 1 standing idle, arms relaxed; 2 walking, right leg forward; 3 walking, left leg forward; 4 typing, both forearms raised in front; 5 typing, one hand lifted slightly higher.
Row 2: 6 talking, one hand raised, mouth slightly open; 7 running away in panic, leaning forward, long stride, mouth open; 8 running, opposite stride; 9 frozen in terror, knees bent, both hands clutching the head, eyes wide; 10 lifted into the air by an unseen grip, legs dangling, arms flailing.
Row 3: 11 lifted into the air, legs kicking the other way; 12 feeling sick: hunched, one hand on the forehead, ashen grey skin, dark circles under the eyes, a few black veins on neck and cheek; 13 possessed: standing with the back arched and head tilted back, black liquid shadow running down from the eyes, eyes glowing pale white; 14 transforming: jagged black shadow spikes bursting from back and shoulders and swallowing the upper body, two glowing white eyes still visible in the dark; 15 lying collapsed on the floor on the side, limp, eyes closed, drawn horizontally.`,
  }])),
  ...Object.fromEntries(Object.entries({
    office: ['괴물', `a colossal hunched giant made of living black shadow, once an overworked office employee. Towering, TALLER THAN WIDE (about 100 pixels wide and 145 tall when prowling), enormous sloped shoulders almost touching the ceiling, very long heavy arms whose knuckles reach the ground, short thick legs, a small head pushed forward between the shoulders with ONE large pale round eye with an icy-blue iris, a torn shirt collar and loose tie. Smoky wisps peel off its back.`],
    meeting: ['괴물', `a towering column of many fused shadow people, like a whole meeting that melted together. A dozen round pale eyes of different sizes with blue irises stare from all over it, several thin whispering mouths, many long thin hands sticking out of the mass; it shuffles on a skirt of hands. The largest eye sits in a lump-like head at the very top.`],
    pantry: ['괴물', `a hideous huge heap of boiling black tar slime that piles up to the ceiling, dripping and sagging, with one enormous crooked maw full of uneven pale teeth across its belly, and three bulging pale eyes with sickly green irises on a swollen head-like bulge at the top. Thick slime tentacles serve as arms; bubbles and drips along the edges.`],
    server: ['괴물', `a spider-like horror made of black shadow and torn cables: a small hanging body held high under the ceiling by eight extremely long thin jointed legs that reach the floor, a round head in front with a cluster of seven glowing acid-green eyes, loose cable ends dangling from the abdomen.`],
    lounge: ['괴물', `a FLYING shadow with enormous ragged moth-and-bat wings, no legs, a thin ribcage body ending in long torn trailing tendrils, and a pale-less black skull head with one tall vertical eye with a teal iris. It hovers above the floor. Wings are wide open in some poses and folded in others; feather-like torn wing edges.`],
    archive: ['괴물', `an extremely tall, thin shadow wraith with an unnaturally long crooked neck bending forward from near the ceiling, long straight black hair hanging like a curtain around a small head, a wide thin white smile and one pale eye with a green iris, spindly arms with too many elbows that reach the floor, and a ragged robe that dissolves into smoke instead of feet.`],
    executive: ['괴물', `a tall slender gentleman-shaped shadow lord with huge branching deer antlers touching the ceiling, a featureless narrow head with three pale eyes stacked vertically with cold blue irises, long tailcoat of smoke, elegant long fingers, and a torso that splits open into vertical jaws lined with pale teeth.`],
  }).map(([id, [ref, monster]]) => [`m_${id}`, {
    size: '3840x2160', refs: [ref],
    prompt: `Create a sprite sheet of one game monster.
MONSTER: ${monster}
Terrifying, uncanny, oppressive. It fills a room from floor to ceiling: about 145 big pixels tall. The head is the weak point players aim for, so the head and its eyes must be clearly visible and distinct in every pose.
Colour: near-black body (#07080c) with only 3 slightly lighter cold charcoal tones (#171a23, #272c39, #3b4253) to show volume and separate limbs. Pale eyes and teeth (#e8e6df) and the iris colour are the only bright things.
${STYLE}
${FLAT}
The whole picture must read as a grid of about 540 x 304 big pixels, each big pixel about 7 real pixels wide.
Layout: exactly 2 rows and 3 columns, evenly spaced, the same monster at the same scale in every cell, seen from the side facing RIGHT, clear empty gaps so nothing touches a neighbour or is cropped by the picture edge. Poses:
1 prowling (or hovering), first movement frame; 2 prowling, second movement frame with limbs swapped; 3 attacking: lunging a limb out horizontally to the right to grab a person;
4 charging a devastating blast: limbs raised to the ceiling, body opened up, eyes wide; 5 hit by a bullet: recoiling backwards, eyes squeezed half shut; 6 climbing a narrow shaft: the whole body squeezed into a narrow vertical shape at most 48 big pixels wide, limbs reaching straight up.`,
  }])),
  ...Object.fromEntries(Object.entries({
    office: ['cold BLUE (#3f9bff, hot core #d6ecff)', `open-plan OFFICE: a row of four desks with SIX glowing monitors in total (some showing plain blue bars), office chairs, paper stacks, low partition panels, blinking router lights, a printer with a small lit panel, a wall clock, a tall window strip with a black skyline and many tiny lit blue windows, a potted plant.`],
    meeting: ['VIOLET (#8a4dff, hot core #e6d6ff)', `MEETING ROOM: one very long black conference table with high-backed chairs, four open laptops with glowing violet screens, a huge projector screen on the wall glowing violet with a plain bar chart, a ceiling projector with a bright lens, thin violet light strips along the wall panels, a whiteboard with scribbled diagrams, a flip chart stand.`],
    pantry: ['sickly YELLOW (#ffd84a, hot core #fff6c8)', `office PANTRY / small kitchen: a counter with sink, tap and kettle, wall cupboards with yellow light strips underneath, a coffee machine with lit buttons, a microwave glowing yellow from inside, one big two-door fridge standing half open with bright yellow light inside and visible shelves, a glass-door drinks cabinet lit from inside, a water cooler, a pendant bulb, two small round tables with stools and forgotten cups.`],
    server: ['acid GREEN (#2dff7a, hot core #d8ffe4)', `SERVER ROOM: rows of tall pitch-black server racks densely covered with hundreds of tiny glowing green status lights in columns, a wall monitor with a green waveform, thick cable bundles hanging from overhead trays, some cables glowing green, a cooling unit with a spinning fan grille and green lamp, a service trolley with a glowing laptop, glowing green slits between the raised floor tiles.`],
    lounge: ['neon PINK-MAGENTA (#ff3fa0, hot core #ffd9ec)', `staff LOUNGE at night: two low black sofas with a coffee table, a big vending machine glowing neon pink full of cans, a retro arcade cabinet with a glowing pink screen, a large abstract neon tube sign on the wall shaped like a crescent and a wavy line (no letters), a television with static, a floor lamp with a pink shade, a big potted plant, a dartboard.`],
    archive: ['old AMBER-ORANGE (#ff9430, hot core #ffe6c0)', `ARCHIVE / records room: a row of tall black shelves packed with binders and cardboard boxes, a rolling library ladder, stacks of paper on the floor, a filing cabinet with one open drawer, three hanging bare amber bulbs on long wires, an oil lantern on a shelf, a small reading desk with a bright amber lamp and an open book, a small round window with an orange night sky.`],
    executive: ['blood RED (#ff2438, hot core #ffd0cc)', `EXECUTIVE OFFICE: a massive black desk with a tall leather chair and a small red desk lamp, a floor-to-ceiling window with a gigantic blood-red moon over a black skyline with tiny red windows, a large framed painting of a faceless man with a picture light, a trophy cabinet lit red from inside, a leather armchair, an aquarium glowing deep red with fish silhouettes, a long rug.`],
  }).map(([id, [hue, room]]) => [`room_${id}`, {
    size: '3840x1280', refs: [`raw:room_${id}.v1`, '배경'],
    prompt: `Redraw one wide interior background for a side-scrolling horror game: a single storey of an office tower cut open like a dollhouse, seen perfectly flat from the side (orthographic, no perspective).
The first attached picture shows the current version. Keep its camera, the left stairwell shaft with its dividing wall, the ceiling slab, the four ceiling lamps in exactly the same places, the floor slab and the furniture scale. Everything else gets a much stronger, more dramatic look.
ROOM (nobody is here): ${room}
It must be obvious at first glance which kind of room this is. A person in this room is a bit more than a quarter of the picture height.
CONTRAST IS CRITICAL: deep true blacks (#040507) for furniture bodies, shadows and gaps; a dark plain wall (#2a2e37); crisp light grey to white highlights (#aab0b8, #e8e8e4) along the top edges of furniture and on small objects. No washed-out, foggy middle greys.
COLOUR IDENTITY: this room belongs to one single hue: ${hue}. MANY glowing things in that saturated hue, each with an almost white-hot core. The four ceiling lamps are thin bright tubes in the pale version of the hue. Apart from this hue only neutral black, grey and white.
DO NOT paint light cones, halos, light pools, beams or glow on walls, floor or furniture. The game engine adds real light later. Only the glowing objects themselves are bright.
No people, no creatures.
${STYLE}
The whole picture must read as a grid of 540 x 180 big pixels, each about 7 real pixels wide. Fine, dense, detailed pixel art, not coarse blocks.`,
  }])),
  fx_blood: {
    size: '3072x2304',
    prompt: `Create a sprite sheet of brutal, stylised neon ink splatter for a dark mystery game, in the spirit of pop-art crime scenes where the liquid is one impossible flat neon colour yet still feels violent and shocking.
ONE SINGLE FLAT COLOUR ONLY: pure neon blue #00AEFF. No second tone, no highlight, no shading, no outline: every shape is a solid flat silhouette.
Shapes must feel heavy, wet and violent: thick torn splashes, long whipping arcs of spray, dense clusters of droplets, streaks that run far down the wall, pools that spread. Sharp, irregular, asymmetric. Not cute, not star-shaped, not like paintballs or flowers.
Authentic low-resolution pixel art on one consistent grid, each big pixel about 7 real pixels wide, hard square edges, no anti-aliasing, no blur. No text.
${FLAT}
Layout: exactly 3 rows and 4 columns with clear empty gaps, nothing crosses into a neighbouring cell.
Row 1, one burst in four animation frames: 1 small violent pop; 2 huge explosive burst with long uneven spikes; 3 widest spray with whipping arcs and flying droplets; 4 last droplets falling down.
Row 2, four different wall stains: large torn splashes with long arcs of spray to one side and many long drips running straight down at different lengths.
Row 3, four floor pieces seen from the side as very flat wide shapes: 1 small puddle; 2 wide spreading pool with satellite drops; 3 very wide pool with a dragged smear trailing to the right; 4 scattered drops and two smeared hand prints.`,
  },
  fx_shadow: {
    size: '2048x1024', refs: ['raw:m_office.v1'],
    prompt: `Create a sprite sheet of effects made of living black shadow for a horror game.
Colours only: near-black #07080c, cold charcoals #171a23 #272c39 #3b4253, and a few pale icy-blue sparks #9fd8ff.
${STYLE}
${FLAT}
Layout: exactly 2 rows and 4 columns with clear gaps, everything inside its cell.
Top row, a big shadow monster bursting apart after death, four frames: 1 a swollen black mass cracking with icy-blue light; 2 explosion of black chunks and ragged smoke; 3 torn wisps and square particles drifting outwards; 4 only a few fading particles left.
Bottom row, a shockwave of shadow erupting from the floor, four frames: 1 black liquid spreading flat on the ground; 2 short jagged spikes rising; 3 tall jagged spikes and claws of shadow reaching up; 4 spikes crumbling into particles.`,
  },
  city: {
    size: '3840x2160', refs: ['배경'],
    prompt: `Create a far background for a side-view game: a sleeping city at night seen from high up, layered flat silhouettes of office towers in 4 steps of grey to black, lighter with distance like fog, a huge pale moon half covered by thin clouds, a few tiny dim blue and green windows, a radio mast. Calm, lonely, slightly eerie. The upper half is mostly empty sky.
Colour: greys and black with a slight cold blue tint; the moon is pale grey-blue. No ground, no people.
${STYLE}
The whole picture must read as a grid of 640 x 360 big pixels, each 6 real pixels wide.`,
  },
  shutter: {
    size: '3840x1280', refs: ['raw:room_office.v1'],
    prompt: `Create one flat texture for a side-view game: a closed heavy steel security shutter that covers a whole storey, seen perfectly flat from the front. Horizontal corrugated slats, a few dents, scratches and deep claw marks pushed out from the inside, vertical guide rails at both ends, a thick bottom bar with subtle dark hazard stripes, one small blue warning lamp.
Colour: greys and black only, except the blue lamp.
${STYLE}
Fills the entire picture edge to edge. The whole picture must read as a grid of 540 x 180 big pixels, each about 7 real pixels wide.`,
  },
};
