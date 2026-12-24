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

// 엔딩 일러스트. 결과 글자와 버튼이 화면 가운데에 겹치므로 그 자리를 비워 둔다
const ENDING_SPACE = `VERY IMPORTANT LAYOUT RULE: white text is printed over the middle of the picture later. The central area, from 28% to 72% of the width and from 24% to 74% of the height, must stay calm, dark and almost empty (plain night sky, plain wall or plain floor in near-black tones). Everything that matters sits in the bottom quarter and in the left and right quarters of the picture.`;
const BLOOD_COLOUR = 'The blood is ONE flat pure neon cyan (#00e5ff) without any shading, clearly the brightest and only saturated colour of the picture, in chunky splashes, drips and pools with small square droplets.';
const WIPED = `Create an ENDING illustration of a quiet pixel art horror game, 16:9, one finished scene. Story: the lonely sniper who guarded an office tower from a rooftop across the street has been taken by a black shadow monster. NOBODY is left. Only the sniper's long black precision rifle with its big telescopic scope and slim silencer lies abandoned on the flat concrete rooftop floor, in and beside a big splash of neon cyan blood. Silence after something terrible. No body, no person, no text.
The rifle is large, complete, anatomically correct and instantly readable: stock, trigger, scope, long barrel, silencer, near-black with thin cold #767d8a moonlight edges.
${BLOOD_COLOUR}
${ENDING_SPACE}
Colour: greys down to true black with strong contrast, slight cold blue moonlight.`;
const FIRED = `Create an ENDING illustration of a quiet pixel art horror game, 16:9, one finished scene. Story: a sniper hired by a company shot three innocent people by mistake and has been fired. The sniper stands with the BACK turned to us, alone and defeated: long dark coat (#1c1f26 with a few #3b4250 edges), collar up, short black hair, head hanging, shoulders dropped, the face is not visible. One arm hangs down and the black-gloved hand holds a crumpled white DISMISSAL LETTER, clearly visible against the dark, with only the two Korean syllables "해고" stamped on it in red (#ff4a3d). This is the only writing in the whole picture.
Behind the sniper, nearer to us, exactly THREE dead office workers lie motionless on the ground: ordinary slim adults, black hair, pale empty faces without eyes, nose or mouth or faces turned away, near-black suits with small white collars, one of them a woman with a ponytail. Realistic slim proportions, natural collapsed poses. Around them pools and splashes of blood. Sad and quiet rather than gory: no wounds, no open flesh.
${BLOOD_COLOUR}
${ENDING_SPACE}
Colour: greys down to true black with strong contrast, slight cold blue moonlight, the white letter and the cyan blood are the two things that catch the eye.`;
const ending = (story, refs, composition) => ({
  size: '3840x2160', refs,
  prompt: `${story}
Composition: ${composition}
${story === FIRED ? TITLE_STYLE : STYLE}
${TITLE_GRID}`,
});
const WIPED_REFS = ['raw:title', 'raw:sniper', 'raw:story', 'raw:fx_blood'];
const FIRED_REFS = ['raw:title', 'raw:sniper', 'raw:staff_base', 'raw:fx_blood'];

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
  ...Object.fromEntries(['man', 'woman'].map((who) => [`staff_${who}_sit`, {
    size: '2880x960', refs: [`raw:staff_${who}_vline`],
    prompt: `The attached picture is the approved sprite sheet of a faceless ${who}. Draw a NEW sheet of the SAME character SITTING. Same person at exactly the same scale and pixel density: identical head size, slim body, hairstyle, V-line face without any features, flat colours. If this figure stood up it would be exactly 72 big pixels tall like in the attached sheet.
${STAFF}
${FACES.blank}
SITTING POSE: side view turned slightly towards us, facing RIGHT. The seat is INVISIBLE: draw NO chair, NO stool, NO desk, NO props except where named, only the person, as if the chair had been removed. The bottom of the thighs is exactly 20 big pixels above the soles of the shoes. The thighs run forward HORIZONTALLY to the right, the knees bend at ninety degrees, the shins drop straight DOWN and both feet stand flat on the same floor line. The hips are at the far left, the torso rises upright from them, so from the side the body clearly reads as the shape of a chair: vertical torso, horizontal thighs, vertical shins. Sitting height is about 57 big pixels from the soles to the top of the head, so clearly shorter than the standing figures. It must be obvious at first glance that this person SITS and does not stand, crouch or squat.
${STYLE}
Each big pixel is about 9 real pixels wide; a seated figure is about 515 real pixels tall.
${FLAT}
Layout: exactly 1 row and 5 columns, evenly spaced, the same scale and the same floor line everywhere, wide empty gaps so nothing touches or is cropped. Poses, left to right:
1 typing on an invisible keyboard: both forearms reach forward horizontally to the right about 38 big pixels above the floor, back slightly bent towards the screen; 2 the same typing pose with one hand lifted 2 big pixels higher; 3 resting: leaning back a little, both hands lying on the thighs, head level; 4 looking down at a small flat dark phone held in both hands just above the knees, head bowed; 5 suddenly SICK while seated: bent far forward over the knees, both hands clutching the bowed head, the skin of the face and hands turned ashen grey with two or three thin black veins.`,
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
  title: {
    size: '3840x2160', refs: ['raw:room_office', 'raw:staff_base', 'raw:m_office'],
    prompt: `${TITLE_SCENE}
Composition: seen from the back of the office, straight and symmetrical. Rows of seated workers from behind fill the lower half in perspective, their monitors glowing. The far wall is one huge floor-to-ceiling window onto a sleeping city. The exhausted worker stands alone in the centre aisle right in front of the glass, small, seen from behind; the monster reflection fills the middle of the window above and around them.
Keep the upper quarter of the picture calm and dark (plain ceiling and night sky) so that a logo can be placed there.
${TITLE_STYLE}
${TITLE_GRID}`,
  },
  logo: {
    size: '3840x1280', refs: ['raw:room_office'],
    prompt: `${LOGO}
Idea: a dying fluorescent office sign. Tall, narrow, condensed letters built from straight pale-white tube lamps, evenly lit cold white with a faint pale-blue edge; the letter R is switched off and only dark grey glass; the last E hangs slightly tilted on one cable.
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
  fx_bullet: {
    size: '1536x1536', refs: ['raw:start_buttons', 'raw:room_office'],
    prompt: `Create a sprite sheet of ONE rifle bullet hitting the near-black plastic computer key of the reference (row 2), seen perfectly flat from the front, for a quiet pixel art horror game. Exactly 2 rows and 2 columns, each picture centred in its cell with clear gaps. Draw only the damage itself, never the key, never letters.
Top left: the instant of impact, a small sharp star-shaped flash, white core with pale cold-blue points.
Top right: a moment later, the flash breaking apart into thin sparks and small angular chips of dark grey plastic flying outwards around a black hole.
Bottom left: THE FINAL BULLET HOLE that stays: a clean round pure-black hole punched right through, surrounded by a jagged ring of broken plastic with pale grey and white chipped edges, and six to eight thin pale-grey hairline cracks of different lengths radiating outwards, some of them forking. It must be instantly readable as a bullet hole on a near-black surface.
Bottom right: the same bullet hole with exactly the same shape and size, with a thin wisp of pale grey smoke curling up out of it.
Greys, white and a little pale cold blue only. No red, no orange, no blood.
${STYLE}
Each hole with its cracks is about 46 big pixels wide. Each big pixel is exactly 12 real pixels wide.
${FLAT}`,
  },
  reticle: {
    size: '1536x1536', refs: ['raw:start_buttons'],
    prompt: `Create a sprite sheet of a sniper RIFLE SCOPE RETICLE used as the mouse pointer of a dark pixel art horror game. Exactly 2 rows and 2 columns, each picture perfectly centred in its cell, perfectly symmetrical, with clear gaps. It must stay clearly visible both on near-black shadows and on bright glowing screens: every line is pure white, 2 big pixels thick, with a 1 big pixel black edge on both sides.
Top left, AT REST: one crisp thin circle, about 34 big pixels across, broken by four short straight tick lines at top, bottom, left and right that cross the circle and point inwards, stopping well before the centre. The centre is EMPTY except for one tiny warm red dot, 2 x 2 big pixels.
Top right, FIRING: the same reticle kicked open by recoil: the circle is split into four separate arcs pushed outwards, the four ticks are pushed outwards too, the centre is empty except for the red dot.
Bottom left, HIT MARKER: no circle, only four short thick white diagonal strokes forming an open X around an empty centre, about 26 big pixels across.
Bottom right, CRITICAL HIT MARKER: the same open X but bigger, thicker and sharper, about 36 big pixels across, warm yellow (#ffe14d) strokes with the same black edge, with a small spark at each outer tip.
No scope tube, no background, no hands, no weapon.
${STYLE}
Each big pixel is exactly 16 real pixels wide.
${FLAT}`,
  },
  fx_hit: {
    size: '3264x2448', refs: ['raw:fx_bullet', 'raw:fx_shadow'],
    prompt: `Create a sprite sheet of exaggerated, punchy BULLET IMPACT effects for a dark pixel art horror shooting game, seen flat from the front. Exactly 3 rows and 4 columns, each picture perfectly centred in its cell with clear gaps, nothing touching the cell borders. White, pale grey and near-white only (they are tinted later), crisp hard-edged flat pixels, no transparency, no glow blur.
Row 1, NORMAL HIT, four moments from left to right: (1) a small solid white star flash with sharp uneven spikes, 40 big pixels across; (2) a thick bold white ring bursting open, 56 big pixels across, with short spikes shooting out through it and an empty centre; (3) a bigger thinner ring, 76 big pixels across, breaking into uneven pieces with long speed lines and square debris flying out; (4) only a few last ring fragments and scattered dots, 88 big pixels across.
Row 2, CRITICAL HIT, the same four moments but much more violent: (1) a huge jagged eight-pointed star flash, 64 big pixels across; (2) two thick concentric rings with a star of long spikes bursting through them, 80 big pixels across, empty centre; (3) a big shattered double ring with long sharp speed lines in all directions, 98 big pixels across; (4) last broken arcs, long thin streaks and dots, 100 big pixels across.
Row 3: four DIFFERENT small bullet holes left in an office wall, each only 14 big pixels across: a pure black round hole with a chipped pale grey rim and three to five very short cracks.
${STYLE}
Each big pixel is exactly 8 real pixels wide.
${FLAT}`,
  },
  ui_keys: {
    size: '2304x2304', refs: ['raw:start_buttons'],
    prompt: `Create a sprite sheet of computer KEYBOARD KEYS used as menu buttons, in exactly the same design, colours, bevel and pixel size as the START key in row 2 of the first attached picture. Exactly 4 rows and 2 columns with clear gaps. Left column: the key at rest, near-black, dim pale lettering. Right column: the same key with the same shape and size, pressed slightly down, bright lettering, with the cold blue light along its bottom edge.
Row 1: a wide key with the word OPTION in capital letters, spelled exactly O-P-T-I-O-N, large, centred and perfectly readable, about 720 x 260 real pixels.
Row 2: a wide completely EMPTY key without any lettering, its flat face perfectly plain and one single colour, about 950 x 300 real pixels.
Row 3: a square key, about 300 x 300 real pixels, with one bold simple arrow pointing LEFT.
Row 4: a square key, about 300 x 300 real pixels, with one bold simple arrow pointing RIGHT.
${TITLE_STYLE}
Each big pixel is exactly 6 real pixels wide.
${FLAT}`,
  },
  mouse: {
    size: '2048x1024', refs: ['raw:start_buttons'],
    prompt: `Create a sprite sheet of a simple COMPUTER MOUSE seen straight from above, used as a control hint in the tutorial of a dark pixel art game. Exactly 1 row and 4 columns, the same mouse with exactly the same shape, size and position in every cell, clear gaps. The mouse is an upright rounded oval, about 30 big pixels wide and 44 big pixels tall, in light grey tones so that it is clearly visible on a dark background, with two buttons separated by a dark line and a dark scroll wheel between them, no cable.
Cell 1: at rest.
Cell 2: the LEFT button is pressed and completely lit in warm yellow (#ffe14d), with three short white click lines above its upper left corner.
Cell 3: the scroll wheel is lit in warm yellow, with one bold white arrow pointing UP directly above the mouse.
Cell 4: the scroll wheel is lit in warm yellow, with one bold white arrow pointing DOWN directly below the mouse.
${STYLE}
Each big pixel is exactly 10 real pixels wide.
${FLAT}`,
  },
  ui_icons: {
    size: '1536x1536', refs: ['raw:ui_keys', 'raw:reticle'],
    prompt: `Create a sprite sheet of two tiny pixel art icons for a dark horror game, each in two states. Exactly 2 rows and 2 columns, each icon perfectly centred in its cell with wide clear gaps.
Row 1, SETTINGS GEAR: one simple bold cogwheel seen flat from the front, about 26 big pixels across, eight chunky square teeth, a round empty hole in the middle through which the background is visible. Left: dim, one flat pale grey (#9aa0aa) with a slightly darker lower edge. Right: exactly the same gear, same size, rotated by half a tooth, lit in bright near-white (#f2efe8) with a thin cold blue (#4a9cf0) lower edge.
Row 2, KILLER MARK: one small menacing skull seen from the front, about 24 big pixels across and 24 tall, warm yellow (#ffe14d) with pure black eye sockets and nose, a crack across the forehead, and a 2 big pixel pure black edge around the whole icon so that it stays readable on any background. Left: jaw closed. Right: exactly the same skull, same size, with the jaw dropped open.
Simple, bold, instantly readable at very small size.
${STYLE.replace('Lineless: absolutely no outlines or contour strokes; shapes', 'Shapes')}
Each big pixel is exactly 16 real pixels wide.
${FLAT}`,
  },
  story: {
    size: '3840x2160', refs: ['raw:title', 'raw:room_office', 'raw:city'],
    prompt: `Create the opening story illustration of a quiet pixel art horror game: a sniper's position across the street from a haunted office tower at night. 16:9, one finished scene, seen perfectly flat from the side.
LEFT 45% of the picture: the flat concrete rooftop of a lower neighbouring building, its walking surface a straight horizontal line at 78% of the picture height, a low parapet at its right end, a small open metal rifle case lying on the floor near the left edge, a stair hut far left. The rooftop is EMPTY: nobody is there, and the area above it is only calm dark night sky, because a character is added later.
RIGHT 42% of the picture: the office tower on the other side of a deep dark street gap, so tall that it continues beyond the top and the bottom edge. Its front is open like a doll's house, showing six stacked storeys of small rooms, each glowing in its own colour: blue office, violet meeting room, warm yellow pantry, green server room, pink lounge, orange archive. In most rooms stand tiny black silhouettes of office workers at desks. In ONE room in the middle a huge pitch-black hunched monster silhouette with one round white eye fills the room up to the ceiling, and the tiny workers there are running away.
Behind: a sleeping city in grey steps and a large pale moon behind thin clouds, a radio mast with a tiny red light.
Colour: greys down to true black with strong contrast, only the rooms are colourful. Lonely, tense, melancholic. No blood, no cyan.
${STYLE}
The whole picture must read as a grid of 480 x 270 big pixels, each exactly 8 real pixels wide.`,
  },
  sniper: {
    size: '2048x1280', refs: ['raw:staff_man_vline', 'raw:title'],
    prompt: `Create ONE character sprite for a quiet pixel art horror game: a professional sniper hired by a company, in pure side profile facing RIGHT, down on one knee, aiming a long black precision rifle with a big telescopic scope and a slim silencer. The rifle points exactly horizontally to the right, the front hand supports the barrel, the elbow rests on the raised knee, the head is bent to the scope.
Realistic slim adult proportions, about 88 big pixels tall while kneeling; from the back foot to the muzzle about 150 big pixels wide. Long dark coat whose hem hangs behind onto the ground, black gloves, black boots, collar turned up. Short black hair with a fringe. The face is completely EMPTY and featureless, smooth pale skin (#ecdcd6) with no eyes, no nose, no mouth, a slim pointed chin, exactly like the office workers of the reference.
Almost monochrome: coat #1c1f26 with one slightly lighter tone (#3b4250) on the upper edges where cold moonlight falls from the upper left, rifle #0c0d11 with thin #767d8a highlights so that it is clearly readable against a dark sky.
Only this one character, once, centred. No ground, no shadow.
${STYLE}
Each big pixel is exactly 10 real pixels wide.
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
  end_wiped_1: ending(WIPED, WIPED_REFS, `seen from standing height, looking straight across the rooftop. The concrete floor fills the bottom 30%. The rifle lies flat on it across the lower left half, muzzle pointing right, and the cyan blood is splashed over the floor around the stock and drips over the low parapet on the lower right. Beyond the parapet, at the far left and far right edges, dark tower silhouettes with a few dead windows frame a wide empty night sky; in one window of the right tower a single round white eye looks back at us.`),
  end_wiped_2: ending(WIPED, WIPED_REFS, `seen straight from ABOVE, a bird's-eye view of the rooftop floor made of large dark concrete slabs with thin joints and a few cracks. The rifle lies diagonally in the lower left corner area. From it a wide smeared trail of cyan blood, with two dragged handprints and streaks of clawing fingers, runs along the bottom edge and up the right side, and vanishes under the huge black shadow of a clawed monster hand that reaches in from the right edge. Some spent brass cartridge cases lie scattered at the lower left. Moonlight falls faintly from the upper left.`),
  end_wiped_3: ending(WIPED, WIPED_REFS, `seen from very low, the camera almost lying on the rooftop floor. In the foreground the rifle lies huge across the whole bottom edge, its scope at the lower left turned towards us; in the round scope lens a tiny white monster eye is reflected. A pool of cyan blood spreads under it towards the right, and cyan footprints lead away to the right edge, where the open steel door of a stair hut stands with darkness inside and one cyan handprint on it. At the left edge the open metal rifle case and a railing. Large pale moon behind thin clouds high in the upper left corner.`),
  end_fired_1: ending(FIRED, FIRED_REFS, `the empty street in front of the office tower at night, light rain. The sniper stands in the right quarter of the picture, full figure about 45% of the picture height, seen from behind, facing away towards the dark street, the letter in the left hand. The three bodies lie along the bottom quarter from the left edge to the middle, in wet pavement with puddles that mirror the cyan. At the left edge the dark tower entrance; one street lamp at the far right throws a weak pale cone over the sniper.`),
  end_fired_2: ending(FIRED, FIRED_REFS, `inside the long dark office. The sniper stands in the left quarter of the picture, full figure about 50% of the picture height, seen from behind, in front of a tall floor-to-ceiling window with the sleeping city and pale moonlight outside, the letter in the right hand. Moonlight throws the long shadow of the sniper across the floor towards us. The three bodies lie on the floor along the bottom quarter from the middle to the right edge, between overturned office chairs and scattered paper; behind them on the right a dark wall with one big cyan splash that drips.`),
  end_fired_3: ending(FIRED, FIRED_REFS, `the flat rooftop at night, large pale moon low in the upper right corner. The sniper SITS hunched on the low parapet in the right quarter, seen from behind, feet over the edge towards the sleeping city, the letter hanging from the right hand, the rifle leaning beside. The three bodies lie on the rooftop floor along the bottom quarter, from the left edge to the lower middle, on one connected pool of cyan blood that slowly runs towards the sniper. A thin railing and a radio mast at the far left.`),
  end_hand: {
    size: '3840x2160', refs: ['raw:m_office', 'raw:title'],
    prompt: `Create a sprite sheet with exactly TWO pictures side by side, with a clear gap between them, for a jump scare in a pixel art horror game: the giant hand of a pitch-black shadow monster lunging straight at the camera to cover the whole screen.
Left picture: the open hand seen from the palm side, five long bony fingers with sharp claws spread extremely wide in all directions, foreshortened, the palm in the centre. Right picture: the same hand closer and closing, the fingers bent over towards the viewer like a cage, the claws pointing at us, almost no gap left in the middle.
In both pictures the hand fills its half of the sheet completely from side to side, and the thick forearm continues down and is cut off by the bottom edge. Thin wisps of black smoke peel off the edges of the fingers.
Colour: true black and near-black (#08090d, #12151c, #1c1f26), with joints, tendons and claws picked out in #2f3541 and thin cold #767d8a rim light, so that the hand is clearly readable against black. No eyes, no blood, no cyan.
${STYLE}
Each big pixel is exactly 8 real pixels wide.
${FLAT}`,
  },
  end_bars: {
    size: '3840x2160', refs: ['raw:shutter', 'raw:title'],
    prompt: `Create a PRISON CELL GATE of iron bars for a pixel art horror game, seen perfectly flat from the front, filling the whole picture from edge to edge. Exactly 12 identical thick round vertical bars, perfectly straight, perfectly evenly spaced, running from the top edge to the bottom. Two thick flat horizontal cross rails with big rivets where they meet the bars, one at 22% and one at 70% of the height. Every bar ends at the bottom edge in a blunt spike.
Old heavy iron: near-black and dark grey with one thin cold #767d8a highlight along the left side of each bar, sparse scratches and flakes of rust in grey tones. No hands, no lock, no wall, no blood.
${STYLE}
Each big pixel is exactly 4 real pixels wide.
Between the bars: one perfectly flat solid magenta (#FF00FF) fill everywhere.`,
  },
};
