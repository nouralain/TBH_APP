// C5: very basic content moderation for anonymous messages.
// it's intentionally simple (a word list + link detection), not a real moderation system.

// links: http(s)://..., www...., or something.tld (example.com, bit.ly/xyz)
const TLDS = ["com","net","org","io","ly","me","co","app","xyz","info","link","gg","tk","ru","eg","zip","top","dev","site","online","shop"]
// the domain part may be any case, the ending must be all lower or all upper:
// "Example.com" is a link, "see you.Me too" (a missing space) is not
const TLD = [...TLDS, ...TLDS.map((tld) => tld.toUpperCase())].join("|")
const DOMAIN_REGEX = new RegExp(`\\b[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)*\\.(${TLD})\\b`)
const SCHEME_REGEX = /(https?:\/\/|www\.)\S+/i
// a bare IP address followed by a path or port
const IP_LINK_REGEX = /\b(\d{1,3}\.){3}\d{1,3}[/:]\w/

// keep the list short and obvious, extend it as needed.
// words are matched as whole words (EN) / whole tokens (AR), case-insensitive
const BAD_WORDS = [
  // EN
  "fuck", "fucking", "shit", "bitch", "bastard", "asshole", "cunt", "dick", "whore", "slut",
  // AR
  "كلب", "حمار", "حيوان", "زبالة", "وسخ", "شرموط", "شرموطة", "عاهرة", "خول", "متناك",
]

// undo the common tricks before checking: full-width letters, invisible characters, "[.]", "(dot)"
const normalize = (text) =>
  text
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, "")

const unhideDots = (text) =>
  text
    .replace(/\s*(\[\.\]|\(\.\)|\[dot\]|\(dot\)|。)\s*/gi, ".")
    .replace(/\s+dot\s+(?=(com|net|org)\b)/gi, ".")

const LEET = { "0": "o", "1": "i", "3": "e", "7": "t", "!": "i", "$": "s", "@": "a" }

// "sh1t" -> "shit", "fuuuck" -> "fuck", "fück" -> "fuck"
const unmask = (word) =>
  word
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC")
    .replace(/[0137!$@]/g, (char) => LEET[char])
    .replace(/(\p{L})\1{2,}/gu, "$1")

// "s h i t" / "f.u.c.k" -> one word
const joinSpelledOut = (text) =>
  text.replace(/(?<![\p{L}\p{N}])(?:\p{L}[ .\-_*]){2,}\p{L}(?![\p{L}\p{N}])/gu, (match) => match.replace(/[ .\-_*]/g, ""))

// \b doesn't work with Arabic letters, so we split on anything that's not a letter/number
// each word as written, plus its unmasked form ("!" at the end of a word is just punctuation)
const tokenize = (text) =>
  joinSpelledOut(normalize(text).toLowerCase())
    .split(/[^\p{L}\p{M}\p{N}$@!]+/u)
    .map((word) => word.replace(/^!+|!+$/g, ""))
    .filter(Boolean)
    .flatMap((word) => [word, unmask(word)])

const badWordsSet = new Set(BAD_WORDS)

export const containsLink = (text = "") => {
  const clean = unhideDots(normalize(text))
  return SCHEME_REGEX.test(clean) || DOMAIN_REGEX.test(clean) || IP_LINK_REGEX.test(clean)
}

// also checks the Arabic word without the "ال" prefix (الحمار -> حمار)
export const containsBadWord = (text = "") =>
  tokenize(text).some((word) => badWordsSet.has(word) || (word.startsWith("ال") && badWordsSet.has(word.slice(2))))
