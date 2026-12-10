// What each class the model knows means, and how to form it.
// Class names match the dataset folders (A–Z, "space", "del"); the model file
// carries its own label list, and the app looks labels up by name, never by
// index.

export type SignId = string;

export interface SignInfo {
  id: SignId;
  /** What to show: the letter itself, or a word for the two dataset gestures. */
  glyph: string;
  name: string;
  kind: "letter" | "control";
  /** J and Z are traced in the air. A still-image model sees only their shape. */
  motion?: boolean;
  shape: string;
  details: string[];
  /** Letters people commonly confuse it with, from ASL teaching practice. */
  lookAlikes: SignId[];
  difficulty: 1 | 2 | 3;
}

export const SIGNS: SignInfo[] = [
  { id: "A", glyph: "A", name: "A", kind: "letter", shape: "A closed fist with the thumb resting straight up against the side of the index finger.", details: ["Knuckles face forward", "Thumb stays alongside, not across, the fingers"], lookAlikes: ["S", "T", "E"], difficulty: 1 },
  { id: "B", glyph: "B", name: "B", kind: "letter", shape: "Four fingers held straight up and together, thumb folded across the palm.", details: ["Palm faces forward", "Keep the fingers pressed together"], lookAlikes: [], difficulty: 1 },
  { id: "C", glyph: "C", name: "C", kind: "letter", shape: "Fingers and thumb curve together into a C, as if holding a cup.", details: ["Seen from the side the gap makes the letter C", "Fingers stay together"], lookAlikes: ["O", "E"], difficulty: 1 },
  { id: "D", glyph: "D", name: "D", kind: "letter", shape: "Index finger points up; the other fingertips curve down to touch the thumb tip.", details: ["The curled fingers and thumb form a loop", "Index finger stays straight"], lookAlikes: ["F", "O"], difficulty: 2 },
  { id: "E", glyph: "E", name: "E", kind: "letter", shape: "Fingertips bend down to rest on the thumb, which lies across the palm.", details: ["Fingers curl, they do not make a fist", "Thumb tucked low under the fingertips"], lookAlikes: ["A", "S", "O"], difficulty: 2 },
  { id: "F", glyph: "F", name: "F", kind: "letter", shape: "Index fingertip touches the thumb tip; the other three fingers stand up, slightly spread.", details: ["The touching fingers make a small circle", "Palm faces forward"], lookAlikes: ["D", "W"], difficulty: 2 },
  { id: "G", glyph: "G", name: "G", kind: "letter", shape: "Hand turned sideways; index finger and thumb point to the side, parallel, the other fingers closed.", details: ["Like a small gap you could slide a coin through", "Index points sideways, not up"], lookAlikes: ["H", "Q"], difficulty: 2 },
  { id: "H", glyph: "H", name: "H", kind: "letter", shape: "Index and middle fingers together, pointing sideways; the thumb holds the other fingers down.", details: ["Hand is turned sideways", "Two fingers, side by side"], lookAlikes: ["G", "U"], difficulty: 2 },
  { id: "I", glyph: "I", name: "I", kind: "letter", shape: "Little finger points straight up; the other fingers make a fist with the thumb across them.", details: ["Only the little finger is raised"], lookAlikes: ["J", "Y"], difficulty: 1 },
  { id: "J", glyph: "J", name: "J", kind: "letter", motion: true, shape: "Start from I (little finger up) and trace a J in the air, turning the wrist.", details: ["Signed with movement", "Here the model can only see the starting hand shape"], lookAlikes: ["I"], difficulty: 3 },
  { id: "K", glyph: "K", name: "K", kind: "letter", shape: "Index finger up, middle finger angled forward, thumb touching between them.", details: ["Like V, with the thumb at the middle finger's middle joint"], lookAlikes: ["V", "P"], difficulty: 3 },
  { id: "L", glyph: "L", name: "L", kind: "letter", shape: "Thumb out to the side and index finger up, making an L; the other fingers closed.", details: ["Palm faces forward"], lookAlikes: ["G"], difficulty: 1 },
  { id: "M", glyph: "M", name: "M", kind: "letter", shape: "Thumb tucked under the index, middle and ring fingers, which fold over it.", details: ["Three fingers cover the thumb"], lookAlikes: ["N", "S", "T"], difficulty: 3 },
  { id: "N", glyph: "N", name: "N", kind: "letter", shape: "Thumb tucked under the index and middle fingers, which fold over it.", details: ["Two fingers cover the thumb"], lookAlikes: ["M", "T"], difficulty: 3 },
  { id: "O", glyph: "O", name: "O", kind: "letter", shape: "All fingertips curve round to meet the thumb tip, forming an O.", details: ["Round, open centre"], lookAlikes: ["C", "E"], difficulty: 1 },
  { id: "P", glyph: "P", name: "P", kind: "letter", shape: "A K hand shape turned to point down: middle finger points down, thumb between index and middle.", details: ["Same fingers as K, rotated downward"], lookAlikes: ["K", "Q"], difficulty: 3 },
  { id: "Q", glyph: "Q", name: "Q", kind: "letter", shape: "A G hand shape turned to point down: thumb and index finger point down.", details: ["Same fingers as G, rotated downward"], lookAlikes: ["G", "P"], difficulty: 3 },
  { id: "R", glyph: "R", name: "R", kind: "letter", shape: "Index and middle fingers crossed, pointing up.", details: ["Middle finger crosses over the index"], lookAlikes: ["U", "V"], difficulty: 2 },
  { id: "S", glyph: "S", name: "S", kind: "letter", shape: "A closed fist with the thumb wrapped across the front of the fingers.", details: ["Thumb crosses the fingers, unlike A"], lookAlikes: ["A", "T", "E"], difficulty: 1 },
  { id: "T", glyph: "T", name: "T", kind: "letter", shape: "A fist with the thumb tucked up between the index and middle fingers.", details: ["Thumb tip peeks out between two fingers"], lookAlikes: ["A", "S", "N"], difficulty: 3 },
  { id: "U", glyph: "U", name: "U", kind: "letter", shape: "Index and middle fingers up and pressed together; the thumb holds the others down.", details: ["Two fingers, touching"], lookAlikes: ["V", "R", "H"], difficulty: 1 },
  { id: "V", glyph: "V", name: "V", kind: "letter", shape: "Index and middle fingers up and spread apart in a V.", details: ["Two fingers, apart"], lookAlikes: ["U", "K"], difficulty: 1 },
  { id: "W", glyph: "W", name: "W", kind: "letter", shape: "Index, middle and ring fingers up and spread; the thumb holds the little finger down.", details: ["Three raised fingers"], lookAlikes: ["F", "V"], difficulty: 1 },
  { id: "X", glyph: "X", name: "X", kind: "letter", shape: "Index finger bent into a hook; the other fingers in a fist.", details: ["Only the index finger is raised, and it is curled"], lookAlikes: ["D"], difficulty: 2 },
  { id: "Y", glyph: "Y", name: "Y", kind: "letter", shape: "Thumb and little finger stretched out; the middle three fingers folded down.", details: ["Like a phone held to the ear"], lookAlikes: ["I"], difficulty: 1 },
  { id: "Z", glyph: "Z", name: "Z", kind: "letter", motion: true, shape: "Index finger pointing out, tracing a Z in the air.", details: ["Signed with movement", "Here the model can only see the pointing hand shape"], lookAlikes: ["D", "X"], difficulty: 3 },
  { id: "space", glyph: "␣", name: "Space", kind: "control", shape: "A gesture from the training dataset, not an ASL letter. Copy the reference hand shape to add a space.", details: ["Only used in Spell mode", "Defined by the dataset's own photos"], lookAlikes: [], difficulty: 2 },
  { id: "del", glyph: "⌫", name: "Delete", kind: "control", shape: "A gesture from the training dataset, not an ASL letter. Copy the reference hand shape to delete the last character.", details: ["Only used in Spell mode", "Defined by the dataset's own photos"], lookAlikes: [], difficulty: 2 },
];

export const SIGN_BY_ID: Record<string, SignInfo> = Object.fromEntries(SIGNS.map((s) => [s.id, s]));
export const LETTER_IDS = SIGNS.filter((s) => s.kind === "letter").map((s) => s.id);
export const signInfo = (id: string): SignInfo | undefined => SIGN_BY_ID[id];

/** URL segment for a sign: letters lower-case, controls by name. */
export const signSlug = (id: string) => id.toLowerCase();
export const signFromSlug = (slug: string) => SIGNS.find((s) => s.id.toLowerCase() === slug.toLowerCase());
