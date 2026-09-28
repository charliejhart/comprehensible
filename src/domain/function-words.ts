/**
 * Closed-class Spanish words the lemma list leaves out, or files only under a
 * homograph (`como` under `comer`, `para` under `parar`).
 */
// biome-ignore format: a word list reads better packed
export const FUNCTION_WORDS: readonly string[] = [
	// Prepositions
	"a", "ante", "bajo", "con", "contra", "de", "desde", "durante", "en",
	"entre", "hacia", "hasta", "mediante", "para", "por", "según", "sin",
	"sobre", "tras", "al", "del",
	// Conjunctions
	"y", "e", "ni", "o", "u", "pero", "sino", "aunque", "porque", "pues", "que",
	"si", "como", "cuando", "mientras", "donde",
	// Pronouns
	"yo", "tú", "él", "ella", "ello", "nosotros", "nosotras", "vosotros",
	"vosotras", "ellos", "ellas", "usted", "ustedes", "me", "te", "se", "nos",
	"os", "lo", "la", "los", "las", "le", "les", "mí", "ti", "sí", "conmigo",
	"contigo", "consigo",
	// Determiners
	"el", "un", "una", "unos", "unas", "este", "esta", "estos", "estas", "esto",
	"ese", "esa", "esos", "esas", "eso", "aquel", "aquella", "aquellos",
	"aquellas", "aquello", "mi", "mis", "tu", "tus", "su", "sus", "nuestro",
	"nuestra", "nuestros", "nuestras", "vuestro", "vuestra", "vuestros",
	"vuestras",
	// Interrogatives
	"qué", "quién", "quiénes", "cuál", "cuáles", "cuándo", "cuánto", "cuánta",
	"cuántos", "cuántas", "dónde", "adónde", "cómo",
	// Adverbs
	"no", "sí", "muy", "más", "menos", "ya", "aún", "todavía", "también",
	"tampoco", "así", "bien", "mal", "aquí", "allí", "ahí", "allá", "acá",
	"ahora", "luego", "entonces", "siempre", "nunca", "jamás", "hoy", "ayer",
	"mañana", "casi", "solo", "sólo", "quizá", "quizás", "tan", "tanto",
	"demasiado", "bastante", "apenas", "incluso", "además", "después", "antes",
	"pronto", "tarde", "temprano", "cerca", "lejos", "dentro", "fuera", "arriba",
	"abajo", "delante", "detrás", "encima", "debajo",
];
