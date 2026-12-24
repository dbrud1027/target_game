// 그림 주문서. 모든 그림이 같은 도트 크기와 색을 쓰도록 STYLE 을 공유한다.
const STYLE = `Style: authentic low-resolution 2D side-view pixel art for a quiet, melancholic horror game set in an office tower at night.
Lineless: absolutely no outlines or contour strokes; shapes are separated only by flat tone changes. Big chunky square pixels on one consistent grid, 3-5 flat tones per material, very sparse dithering. No anti-aliasing, no blur, no smooth gradients, no bloom.
Use the attached pictures only as a guide for mood, lineless treatment and tonal range. Do not copy their characters or scenes.
No text, no letters, no numbers, no labels, no watermark, no frame, no grid lines.`;

const FLAT = 'Background: one perfectly flat solid magenta (#FF00FF) fill everywhere, with no floor, no cast shadow and no scenery. Never use magenta or pink inside the characters.';

const STAFF = `Two ordinary slim adult office workers drawn as small, flat, almost monochrome pixel figures exactly 72 pixels tall, seen in three-quarter view facing RIGHT.
PROPORTIONS ARE CRITICAL: a well-proportioned slim adult body, SIX heads tall. The head including hair is 11 to 12 pixels tall and 9 pixels wide: a small, narrow oval, clearly taller than wide, never round, never broad, never cute. A visible slender neck, shoulders a little over two heads wide, legs that make up half of the height, small hands and feet. NOT chibi, NOT childlike, NOT anime-cute.
SILHOUETTE: because there is almost no inner detail, the outline must do the work. Elegant, natural and slim like a good fashion sketch: clear shoulders tapering to a narrow waist, slim arms that hang slightly away from the body with a little gap at the waist, long slender legs clearly separated by a thin gap of background, narrow ankles, a relaxed natural stance with one foot slightly forward. Never a stiff rectangular block, never a column.
FLAT COLOUR, MINIMAL DETAIL: the figure should read as nearly one single dark colour. The whole suit is ONE flat tone (#1c1f26). Only one slightly lighter tone (#2c313b) may be used, very sparingly, as a thin line that separates an arm from the body or one leg from the other. NO folds, NO wrinkles, NO highlights, NO shading patches, NO gradients, NO buttons, NO pockets.
HAIR: one flat black (#0c0d11), no highlight at all, with a fringe hanging over the forehead.
SKIN: one flat pale cool tone (#ecdcd6), plus one shadow tone only under the chin.
MAN: short neat black hair, plain suit, a small white collar with a narrow black tie, black shoes.
WOMAN: black hair in a slim PONYTAIL tied high at the back of the head and hanging clear of the neck down to the shoulder blades, fitted plain suit jacket with a narrow waist, pencil skirt that follows the hips and narrows at the knee, slim calves, a small white shirt collar, flat dark stockings in one tone, black low heels.`;
const FACES = {
  blank: `FACELESS: the face is completely empty, a smooth plain pale surface under the fringe. NO eyes, NO eyebrows, NO nose, NO mouth, not even a hint or a shadow of them. This quiet emptiness is intentional and unsettling.`,
  face: `FACE: extremely minimal: two small matte black eyes, each 1 pixel wide and 2 pixels tall, and a one or two pixel muted mouth. NO nose, NO eyebrows, NO catch-light, NO eye-white, nothing else.`,
};

// 타이틀 화면. 글자가 들어가는 그림이 있어 STYLE 의 '글자 금지'를 뺀 화풍을 따로 쓴다
const TITLE_STYLE = STYLE.replace(/No text.*$/s, 'No watermark, no frame, no grid lines.');
const TITLE_SCENE = `Create the TITLE SCREEN illustration of a quiet horror game called Overtime, 16:9, as one finished lineless pixel art scene.
Setting: a dark open-plan company office late at night. DOZENS of office workers (at least 24, in several rows of desks receding into the distance) sit at their desks working silently, all alike: black hair, pale faces with no eyes, nose or mouth, near-black suits, some women with ponytails. Their monitors are the main light: small cold blue rectangles that rim their heads and shoulders.
The story of the picture: ONE exhausted worker is near the big window, shoulders dropped, head hanging, arms limp. In the dark window glass, the place where this worker's reflection should be shows the black silhouette of a towering MONSTER instead: hunched, long clawed arms, thin smoke-like tendrils, one round glowing white eye with a small icy-blue pupil. It clearly mirrors the worker's tired pose and stands exactly where the reflection belongs, much bigger than the worker. Nobody else notices.
Colour: greys down to true black with strong contrast, cold blue monitor light, pale window moonlight. No red, no blood, no saturated blue areas other than the monitors. Slightly sad and beautiful rather than gory.
Absolutely no text, letters, numbers or logos anywhere, monitors show only plain light bars.`;
const TITLE_GRID = 'The whole picture must read as a grid of 960 x 540 big pixels, each exactly 4 real pixels wide.';
const LOGO = `Create a game LOGO: the single word OVERTIME in capital letters, spelled exactly O-V-E-R-T-I-M-E, on one line, perfectly readable, as lineless pixel art lettering for a quiet horror game about office workers who turn into shadow monsters at night. Flat front view, centred, filling about 90% of the width. No other words, no tagline.`;

export const PROMPTS = {
  staff_base: {
    size: '1536x1024', refs: ['raw:guide_staff'],
    prompt: `Create the master character design for a game. The attached picture is a cut-and-paste mock-up with exactly the right proportions: 6.2 heads tall. Trace it: every head, body, leg and gap keeps exactly the size and position it has in the mock-up. Do not enlarge the heads. Only clean it up: one consistent pixel grid, natural joins between head, neck and collar, and a small white shirt collar for the woman like the man's. Four full-body figures in one row, each standing still, all exactly the same height and on the same baseline.
${STAFF}
Figure 1: the man, ${FACES.blank}
Figure 2: the woman, ${FACES.blank}
Figure 3: the same man with a face. ${FACES.face}
Figure 4: the same woman with a face. ${FACES.face}
${STYLE}
Each big pixel is about 12 real pixels wide, so each figure is about 860 real pixels tall. Wide gaps, nothing else in the picture.
${FLAT}`,
  },
  ...Object.fromEntries(['man', 'woman'].map((who) => [`staff_${who}_blank`, {
    size: '2880x2160', refs: ['raw:staff_base'],
    prompt: `Create a sprite sheet of ONE character: the faceless ${who.toUpperCase()} (figure ${who === 'man' ? 1 : 2}) from the attached master design. Keep exactly the same small narrow head, slim six-heads body and elegant silhouette, hairstyle, flat colours and pixel density in every pose. Never make the head bigger.
${STAFF}
${FACES.blank}
${STYLE}
Each big pixel is about 9 real pixels wide; a standing figure is about 650 real pixels tall.
${FLAT}
Layout: exactly 3 rows and 5 columns, evenly spaced, the same scale everywhere, wide empty gaps so nothing touches or is cropped. Facing right. Emotion is told by the body only. Poses, left to right, top to bottom:
Row 1: 1 standing idle, arms relaxed; 2 walking, right leg forward; 3 walking, left leg forward; 4 typing, both forearms raised in front; 5 typing, one hand lifted slightly higher.
Row 2: 6 talking, one hand raised; 7 running away in panic, leaning forward, long stride; 8 running, opposite stride; 9 frozen in terror, knees bent, both hands clutching the head; 10 lifted into the air by an unseen grip, legs dangling, arms flailing.
Row 3: 11 lifted into the air, legs kicking the other way; 12 feeling sick: hunched, one hand on the forehead, the skin turned ashen grey with two or three thin black veins; 13 possessed: standing with the back arched and head tilted back, two glowing pure white eyes have opened in the face and black liquid runs down from them; 14 transforming: jagged black shadow spikes bursting from back and shoulders and swallowing the upper body, two glowing pure white eyes in the dark; 15 lying collapsed on the floor on the side, limp, drawn horizontally.`,
  }])),
  ...Object.fromEntries(['man', 'woman'].map((who) => [`staff_${who}_vline`, {
    size: '2880x2160', refs: [`raw:staff_${who}_blank`],
    prompt: `The attached picture is an approved sprite sheet of a faceless ${who}. Redraw the same sheet with every pose, position, size, outline, hairstyle and colour unchanged. Change ONE thing only: the shape of the pale face.
The face becomes a slim, elegant V-LINE: full width at the cheekbones just below the fringe, then both sides taper smoothly in clear steps down to a small, narrow, pointed chin only 2 big pixels wide. The jaw is slender and delicate, no square jaw, no round cheeks, no heavy lower face. Where the head is tilted or lying down, the chin points along the tilt of the head. Remove the pale pixels that fall outside the new contour, do not lengthen the face and do not make the head bigger.
The faces stay completely empty: no eyes, no nose, no mouth. Leave the ashen, possessed (white eyes) and transforming heads with the same marks as before, only with the slimmer jaw.
${STYLE}
Each big pixel is about 9 real pixels wide.
${FLAT}`,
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
  lamps: {
    size: '2880x1440',
    prompt: `Create a sprite sheet of eight different ceiling light fixtures for a dark side-view office building game, seen perfectly flat from the side, hanging from an invisible ceiling at the top of each cell.
Housings, cords and brackets are near-black to dark grey (#0c0d11, #1c1f26, #3b4250), very simple shapes. The surface that emits light is ONE flat pure white (#ffffff) area on the underside. NO glow, NO light beams, NO halo: the game engine adds the light.
${STYLE}
Each big pixel is about 8 real pixels wide.
${FLAT}
Layout: exactly 2 rows and 4 columns with wide empty gaps, nothing crosses into a neighbouring cell.
Row 1: 1 a plain fluorescent tube fixture, 80 pixels wide and 7 tall; 2 a tiny recessed downlight, 14 pixels wide and 4 tall; 3 a metal dome pendant on a thin cord, dome 34 wide and 16 tall, cord 30 tall; 4 an industrial caged lamp, 26 wide and 14 tall.
Row 2: 5 a very large shallow round pendant disc on a thin cord, 80 wide and 12 tall, cord 34 tall; 6 a small bare metal cone lamp on a long cord, cone 16 wide and 12 tall, cord 44 tall; 7 a track rail 60 wide with one small cylinder spotlight pointing straight down; 8 an emergency strip light, 40 wide and 6 tall, with one broken end.`,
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
  title_1: {
    size: '3840x2160', refs: ['raw:room_office', 'raw:staff_base', 'raw:m_office'],
    prompt: `${TITLE_SCENE}
Composition: seen from the back of the office, straight and symmetrical. Rows of seated workers from behind fill the lower half in perspective, their monitors glowing. The far wall is one huge floor-to-ceiling window onto a sleeping city. The exhausted worker stands alone in the centre aisle right in front of the glass, small, seen from behind; the monster reflection fills the middle of the window above and around them.
Keep the upper quarter of the picture calm and dark (plain ceiling and night sky) so that a logo can be placed there.
${TITLE_STYLE}
${TITLE_GRID}`,
  },
  title_2: {
    size: '3840x2160', refs: ['raw:room_office', 'raw:staff_base', 'raw:m_office'],
    prompt: `${TITLE_SCENE}
Composition: seen from the side at eye level. The long window wall takes the right half of the picture, in slight perspective. The exhausted worker sits slumped at the last desk beside the glass on the right, head in one hand, large in the foreground, in profile facing the window. Their monstrous reflection looms in the glass directly in front of them, leaning down towards them, face to face. Rows of the other workers and their monitors recede into the dark on the left.
Keep the left upper half calm and dark (plain ceiling with a few dead lamps) so that a logo can be placed there.
${TITLE_STYLE}
${TITLE_GRID}`,
  },
  title_3: {
    size: '3840x2160', refs: ['raw:room_office', 'raw:staff_base', 'raw:m_office'],
    prompt: `${TITLE_SCENE}
Composition: seen from OUTSIDE the building at night, as a distant sniper would see it, looking straight at one storey through a wide row of tall window panes; dark concrete facade above and below, light rain in front. Behind the glass the rows of workers and glowing monitors fill the office from left to right. The exhausted worker stands at the glass in the right third, forehead leaning on the pane, one palm on it. The window panes beside and above them carry the huge black monster silhouette, as if their own shadow and reflection had grown over the whole glass.
Keep the dark facade in the upper third plain so that a logo can be placed there.
${TITLE_STYLE}
${TITLE_GRID}`,
  },
  logo_1: {
    size: '3840x1280', refs: ['raw:room_office'],
    prompt: `${LOGO}
Idea: a dying fluorescent office sign. Tall, narrow, condensed letters built from straight pale-white tube lamps, evenly lit cold white with a faint pale-blue edge; the letter R is switched off and only dark grey glass; the last E hangs slightly tilted on one cable.
${TITLE_STYLE}
Each big pixel is exactly 8 real pixels wide.
${FLAT}`,
  },
  logo_2: {
    size: '3840x1280', refs: ['raw:m_office'],
    prompt: `${LOGO}
Idea: the monster hides in the word. Heavy, bold, blocky pale bone-white letters. The first O is a round office wall clock whose face is also a big staring monster eye: white, with a small icy-blue pupil and two thin clock hands near midnight. The lower part of the letters turns to near-black shadow with thin smoke-like tendrils and long claws reaching out of the V and the M.
${TITLE_STYLE}
Each big pixel is exactly 8 real pixels wide.
${FLAT}`,
  },
  logo_3: {
    size: '3840x1280', refs: ['raw:fx_blood'],
    prompt: `${LOGO}
Idea: beautiful cruelty. Wide, clean, elegant pale-white slab letters like a company nameplate, cut diagonally by three long claw marks through the middle, the cut pieces slightly shifted. One single flat splash of vivid neon blue blood (#00aeff, one flat colour, no shading) hits the letters T and I and drips down in long thin lines.
${TITLE_STYLE}
Each big pixel is exactly 8 real pixels wide.
${FLAT}`,
  },
  start_buttons: {
    size: '2304x1536', refs: ['raw:room_office', 'raw:lamps'],
    prompt: `Create a sprite sheet of START BUTTONS for the title screen of a quiet pixel art horror game set in an office at night. Exactly 3 rows and 2 columns of wide rectangular buttons with clear gaps, all the same size (about 3.4 times wider than tall), each with the word START in capital letters, spelled exactly S-T-A-R-T, large, centred and perfectly readable.
Left column: the button at rest, dim. Right column: the same button with the same shape and size when the mouse is over it, lit up brightly.
Row 1: a small ceiling light box sign, dark steel frame, matt glass; lit version glows cold white with dark letters.
Row 2: a big computer keyboard key, near-black, pale letters; lit version pressed slightly down with cold blue light around the key.
Row 3: a plain steel elevator button plate with a thin white line around it; lit version has a white filled plate with black letters and claw scratches.
${TITLE_STYLE}
Each big pixel is exactly 6 real pixels wide.
${FLAT}`,
  },
  roof: {
    size: '3264x1088', refs: ['raw:shutter', 'raw:room_office'],
    prompt: `Create the flat ROOFTOP of a tall office tower for a side-view game, seen perfectly flat from the side at night, as one wide strip.
A low concrete parapet wall runs along the entire bottom edge from the left end to the right end, its bottom edge perfectly straight and touching the bottom of the picture. Standing on it, as dark simple shapes with generous empty space between them: a stair hut with a closed steel door and one small pale lamp above it, two boxy air-conditioning units with fans, a round water tank on legs, a bundle of pipes, a thin radio mast with one small red light at its tip, a safety railing, one lonely folding chair. Nobody is there.
Near-black and dark grey only, quiet, melancholic and slightly eerie, no text.
${STYLE}
Each big pixel is exactly 4 real pixels wide. Background: one perfectly flat solid magenta (#FF00FF) fill everywhere above the roof line.`,
  },
  ground: {
    size: '3840x1280', refs: ['raw:shutter', 'raw:city'],
    prompt: `Create the STREET LEVEL strip below a tall office tower for a side-view game, seen perfectly flat from the side at night, filling the whole picture edge to edge.
The top edge is the pavement surface: a straight pale-grey kerb line running along the entire top edge. Below it a cross-section of the ground: dark paving slabs, then dark concrete foundation with a few horizontal pipes, a cable duct, a small barred drain, cracks and patches of near-black earth, fading to pure black at the bottom.
Near-black and dark grey only, very low contrast, calm, no people, no cars, no text, no bright colours.
${STYLE}
Each big pixel is exactly 4 real pixels wide.`,
  },
  shutter: {
    size: '3840x1280', refs: ['raw:room_office.v1'],
    prompt: `Create one flat texture for a side-view game: a closed heavy steel security shutter that covers a whole storey, seen perfectly flat from the front. Horizontal corrugated slats, a few dents, scratches and deep claw marks pushed out from the inside, vertical guide rails at both ends, a thick bottom bar with subtle dark hazard stripes, one small blue warning lamp.
Colour: greys and black only, except the blue lamp.
${STYLE}
Fills the entire picture edge to edge. The whole picture must read as a grid of 540 x 180 big pixels, each about 7 real pixels wide.`,
  },
};
