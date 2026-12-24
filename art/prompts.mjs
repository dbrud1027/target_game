// 그림 주문서. 모든 그림이 같은 도트 크기와 색을 쓰도록 STYLE 을 공유한다.
const STYLE = `Style: authentic low-resolution 2D side-view pixel art for a quiet, melancholic horror game set in an office tower at night.
Lineless: absolutely no outlines or contour strokes; shapes are separated only by flat tone changes. Big chunky square pixels on one consistent grid, 3-5 flat tones per material, very sparse dithering. No anti-aliasing, no blur, no smooth gradients, no bloom.
Use the attached pictures only as a guide for mood, lineless treatment and tonal range. Do not copy their characters or scenes.
No text, no letters, no numbers, no labels, no watermark, no frame, no grid lines.`;

const FLAT = 'Background: one perfectly flat solid magenta (#FF00FF) fill everywhere, with no floor, no cast shadow and no scenery. Never use magenta or pink inside the characters.';

const STAFF = `Two standard, unremarkable young office workers, drawn as small slightly chibi pixel figures about 35 pixels tall (head about one third of the height), seen in three-quarter side view facing RIGHT:
MAN: short neat black hair, simple small black dot eyes, pale skin, charcoal-grey business suit jacket and trousers, white shirt, thin dark slate-blue tie, black shoes.
WOMAN: straight black bob hair to the shoulders, simple small black dot eyes, pale skin, charcoal-grey business suit jacket with knee-length pencil skirt, white blouse, bare pale lower legs, black low heels.
Suits must be mid charcoal grey (around #4a4f5a with a lighter edge tone), clearly lighter than black hair, so they stay readable on dark backgrounds. Plain and generic, nobody stands out.`;

export const PROMPTS = {
  staff_a: {
    size: '1536x1024', refs: ['직원'],
    prompt: `Create a sprite sheet of game characters.
${STAFF}
${STYLE}
${FLAT}
Layout: exactly 2 rows and 6 columns, evenly spaced, all figures the same scale, feet on the same line within a row, wide empty gaps so nothing touches. Top row is the man, bottom row is the woman, with the same six poses in both rows:
1 standing idle; 2 walking, right leg forward; 3 walking, left leg forward; 4 working, both forearms raised in front typing; 5 talking with one hand raised and mouth slightly open; 6 running away in panic, leaning forward, mouth open, arms up.`,
  },
  staff_b: {
    size: '2176x1024', refs: ['raw:staff_a', '직원'],
    prompt: `Create a second sprite sheet for exactly the same two characters as in the first attached picture: same faces, hair, suits, colours, proportions, figure height and pixel size.
${STAFF}
${STYLE}
${FLAT}
Layout: exactly 2 rows and 8 columns, evenly spaced, all figures the same scale, wide empty gaps so nothing touches. Top row is the man, bottom row is the woman, same eight poses in both rows:
1 running in panic, opposite stride of the running pose in the first picture; 2 typing with one hand lifted higher; 3 frozen in terror, crouching slightly, both hands clutching the head;
4 lifted into the air by an unseen grip around the chest, legs dangling and kicking; 5 the same, legs kicking the other way, arms flailing;
6 feeling sick: hunched, one hand on the forehead, skin turned ashen grey, a few black veins on neck and cheek; 7 possessed: back arched in a convulsion, black shadow liquid running from eyes and mouth, both eyes glowing icy blue-white;
8 transforming: the body half swallowed by jagged black shadow spikes bursting from the back and shoulders, only the glowing eyes and part of the suit still visible.`,
  },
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
    office: `open-plan OFFICE: a row of four plain desks with monitors (two switched on), office chairs, paper stacks, low partition panels, a wall clock, a tall window strip showing a dim city night, a potted plant. Accent light: cold blue monitors.`,
    meeting: `MEETING ROOM: one very long conference table with a row of high-backed chairs, laptops and water glasses, a big projector screen on the wall showing a plain glowing pale-blue chart with bars, a ceiling projector, a whiteboard with scribbled diagrams, a flip chart stand. Accent light: blue projector light.`,
    pantry: `office PANTRY / small kitchen: a kitchen counter with sink, tap and kettle, plain flat-coloured wall cupboards above it, a coffee machine, a microwave with a small glowing green display, one big two-door fridge whose LIGHT GREY body stands out clearly from the darker wall, its door slightly ajar with a narrow strip of sickly green light spilling onto the floor, mugs on a shelf, a water cooler, a pinboard with blank notes, two small round tables with stools and forgotten cups. Clean flat surfaces without stains. Accent light: sickly green.`,
    server: `SERVER ROOM: rows of tall black server racks with many tiny green and teal status lights, thick bundles of cables hanging from overhead cable trays, a cooling unit with a grille, a small service trolley with a laptop, raised floor tiles. Accent light: acid green.`,
    lounge: `staff LOUNGE: two low sofas with a coffee table, a glowing vending machine full of cans, a wall television showing blue-grey static, a floor lamp, a tall bookshelf with few objects, a big potted plant, a dartboard. Accent light: teal.`,
    archive: `ARCHIVE / records room: a row of tall shelves packed with grey binders and cardboard boxes, a rolling library ladder, stacks of paper on the floor, a filing cabinet with one open drawer, a small reading desk with a glowing green banker's lamp. Accent light: green lamp.`,
    executive: `EXECUTIVE OFFICE: a massive desk with a tall leather chair and a small green desk lamp, a floor-to-ceiling window with a huge cold blue moon over the city, a large framed painting of a faceless man, a trophy cabinet, a leather armchair, a long rug. Accent light: cold blue moonlight.`,
  }).map(([id, room]) => [`room_${id}`, {
    size: '3840x1280', refs: ['raw:room_office.v1', '배경'],
    prompt: `Create one wide interior background for a side-scrolling game: a single storey of an office tower cut open like a dollhouse, seen perfectly flat from the side (orthographic, no perspective).
The first attached picture is the structural template of this building. Keep the same camera, the same left stairwell shaft with its dividing wall, the same ceiling slab, four ceiling lamps in the same places, the same floor slab and the same grey palette. But use pixels HALF the size of the template and therefore twice the detail.
ROOM (at night, nobody is here): ${room}
It must be obvious at first glance which kind of room this is. A person in this room is one fifth of the picture height; scale the furniture to that. Furniture stands on the floor slab; keep the middle band of the wall calm so that characters standing in front stay readable.
Colour: greys from mid grey to black only (wall around #3a3f47, furniture darker or slightly lighter than the wall). The ONLY saturated colour is the accent light. Pools of light on wall and floor as 2-3 hard-edged tone steps.
No people, no creatures.
${STYLE}
The whole picture must read as a grid of 540 x 180 big pixels, each exactly about 7 real pixels wide. Fine, dense, detailed pixel art, not coarse blocks.`,
  }])),
  fx_blood: {
    size: '2048x1024', refs: ['raw:staff_a'],
    prompt: `Create a sprite sheet of stylised splatter effects for a conceptual game: glowing neon ELECTRIC BLUE paint-like liquid, as if a balloon of it burst against a wall.
Colours only: vivid neon blue #00a8ff as the main tone, deep blue #0046ff and #0a1f8f as darker tones, #7fe9ff and #e0fcff as small hot highlights.
${STYLE}
${FLAT}
Use the same pixel size as the attached picture.
Layout: exactly 2 rows and 4 columns with clear gaps.
Top row, one burst animation in four frames: 1 small dense bright star-shaped pop; 2 big explosive burst with radiating spikes and flying droplets; 3 widest spread, droplets far out, centre thinning; 4 droplets falling and dripping.
Bottom row, four different final stains that stay behind: each is a wide radial wall splatter with long uneven spikes, scattered drops and a few drips running down, above a flat puddle on the floor line at the bottom. All four clearly different in silhouette.`,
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
