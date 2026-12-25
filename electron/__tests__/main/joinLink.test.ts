import { expect, it, vi } from "vitest";

const broadcast = vi.hoisted(() => vi.fn());
vi.mock("electron", () => ({ app: { isPackaged: false } }));
vi.mock("../../main/windows/broadcast", () => ({ broadcast }));

import {
  findJoinCode,
  receiveJoinLink,
  takeJoinCode,
} from "../../main/joinLink";

const EXE = "C:\\Skin Picker\\Skin Picker.exe";

it.each([
  ["skinpicker://join/H3KSCK8Q", "H3KSCK8Q"],
  ["skinpicker-beta://join/H3KSCK8Q", "H3KSCK8Q"],
  // Windows et les navigateurs peuvent changer la casse et finir par "/".
  ["SkinPicker://JOIN/h3ksck8q/", "H3KSCK8Q"],
  ["skinpicker://join/H3KSCK8", null],
  ["skinpicker://join/H3KSCK8Q/../../x", null],
  ["skinpicker://join/H3KSCK8Q?x=1", null],
  ["skinpicker://settings/H3KSCK8Q", null],
  ["https://evil.example/skinpicker://join/H3KSCK8Q", null],
  ["H3KSCK8Q", null],
])("%s -> %s", (link, code) => {
  expect(findJoinCode([EXE, "--allow-file-access", link])).toBe(code);
});

it("ne donne la room qu'une fois, et ne previent la fenetre que pour un vrai lien", () => {
  receiveJoinLink([EXE]);
  expect(broadcast).not.toHaveBeenCalled();
  expect(takeJoinCode()).toBeNull();

  receiveJoinLink([EXE, "skinpicker://join/H3KSCK8Q"]);
  expect(broadcast.mock.calls).toEqual([["open-premade"]]);
  expect(takeJoinCode()).toBe("H3KSCK8Q");
  expect(takeJoinCode()).toBeNull();
});
