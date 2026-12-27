import {describe, expect, test} from "bun:test";
import {cleanName, courseOf, dishKey, entriesOfWeek, isPlaceholder} from "../../src/recap/menus";

describe("dish names", () => {
  test("allergen codes and stray spaces are removed", () => {
    expect(cleanName("Lahmacun mit Salat (VG,a,a1,f)  dazu Pommes (2, 9)")).toBe("Lahmacun mit Salat dazu Pommes");
    expect(cleanName("„Death by Cheese“-Lasagne")).toBe('"Death by Cheese"-Lasagne');
  });

  test("brackets that are part of the name stay", () => {
    expect(cleanName("Steamed Bun (gefüllt mit Kimchi)")).toBe("Steamed Bun (gefüllt mit Kimchi)");
  });

  test("spacing, case and punctuation do not make a new dish", () => {
    expect(dishKey("Malaiisches-Gemüse-Curry, dazu Reis")).toBe(dishKey("malaiisches Gemüse Curry dazu  Reis (VG)"));
  });
});

test.each(["Leider Ausverkauft!!!", "Aktion leider Ausverauft!!!", "ausverkaft...", "Geschlossen!", "-", " "])("%p is no dish", (title) => {
  expect(isPlaceholder(title)).toBe(true);
});

test("an extra that lasts while stocks do is still a dish", () => {
  expect(isPlaceholder("Bacon-Burger dazu ein Eis (solange der Vorrat reicht)")).toBe(false);
});

test.each([
  ["Pizza  [1]", "pizza"], ["Beilage 3", "side"], ["Salat 2", "side"], ["Salatteller", "counter"], ["Döner", "counter"],
  ["Tagesdessert 1", "dessert"], ["Extra 2.0 [4]", "main"], ["Komponente 1 [1]", "main"], ["Bowls [2]", "main"], ["Something new", "main"],
] as const)("category %p is a %p", (category, course) => {
  expect(courseOf(category)).toBe(course);
});

test("a dish counts once per canteen and day, placeholders never", () => {
  const meal = (title: string) => ({title, allergens: ["VG "], price: {values: [4.3, 6.3]}});
  const entries = entriesOfWeek({canteens: {"q-west": {name: "Q-West", days: {"2026-06-08": {categories: [
    {title: "Wokstation", meals: [meal("Tomatencurry"), meal("ausverkauft")]},
    {title: "Veggie Spezial", meals: [meal("Tomatencurry (VG)")]},
  ]}}}}});
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({name: "Tomatencurry", course: "main", studentPrice: 4.3, tags: ["VG"]});
});
