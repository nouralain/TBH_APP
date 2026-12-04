// run with: npm test   (no database or Redis needed)
import { test } from "node:test"
import assert from "node:assert/strict"
import { containsBadWord, containsLink } from "../src/lib/utils/moderation.js"
import { generalValidationFields as fields } from "../src/lib/utils/generalValidation.js"

const valid = (schema, value) => schema.safeParse(value).success

test("links are detected, including common disguises", () => {
    for (const text of ["http://evil.test", "visit example.com", "Example.com", "evil[.]com", "evil (dot) com",
        "example dot com", "evil。com", "1.2.3.4/login", "evil.zip", "ｅｘａｍｐｌｅ.com", "ex​ample.com"]) {
        assert.equal(containsLink(text), true, text)
    }
})

test("ordinary text is not treated as a link", () => {
    for (const text of ["see you at 10.30", "version 2.0.1", "Whats up.Me and you", "Mr. Co.Me", "i like dots"]) {
        assert.equal(containsLink(text), false, text)
    }
})

test("bad words are detected, including common disguises", () => {
    for (const text of ["shit", "FUCK you", "fuck!", "sh1t", "$hit", "sh!t", "s h i t", "f.u.c.k", "shiiit", "fuuuck", "fück", "الكلب"]) {
        assert.equal(containsBadWord(text), true, text)
    }
})

test("ordinary text passes the word filter", () => {
    for (const text of ["I am glad!", "a b c d", "class assignment", "you are great 100%", "أنت رائع", "I owe you $100"]) {
        assert.equal(containsBadWord(text), false, text)
    }
})

test("email is trimmed and lowercased", () => {
    assert.equal(fields.email("EN").parse("  Nour@Example.COM "), "nour@example.com")
})

test("passwords: long passphrases allowed, common and too long rejected", () => {
    const choose = fields.newPassword("EN")
    assert.equal(valid(choose, "purple elephant drinks coffee"), true)
    for (const bad of ["short1", "12345678", "aaaaaaaa", "Password1", "x".repeat(65), "ع".repeat(40)]) {
        assert.equal(valid(choose, bad), false, bad)
    }
    // logging in must still work for accounts created before the rule
    assert.equal(valid(fields.password("EN"), "12345678"), true)
})

test("reserved usernames and HTML in names are rejected", () => {
    assert.equal(valid(fields.username("EN"), "Admin"), false)
    assert.equal(valid(fields.username("EN"), "nour_4821"), true)
    assert.equal(valid(fields.userName("EN"), "<b>hi</b> there"), false)
    assert.equal(valid(fields.userName("EN"), "Nour Ahmed"), true)
})
