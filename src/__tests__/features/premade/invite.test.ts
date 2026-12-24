import { describe, expect, it } from "vitest";
import { findRoomCode, inviteText } from "@/features/premade/invite";

describe("invitation", () => {
  it("retrouve le code dans le message copie, tel quel ou entoure de texte", () => {
    expect(findRoomCode(inviteText("H3KSCK8Q"))).toBe("H3KSCK8Q");
    expect(findRoomCode("  H3KSCK8Q\n")).toBe("H3KSCK8Q");
    expect(findRoomCode("Tonight at 21:00? H3KSCK8Q")).toBe("H3KSCK8Q");
  });

  it("n'invente pas de code", () => {
    expect(findRoomCode("Join my Skin Picker room tomorrow")).toBeNull();
    expect(findRoomCode("H3KSCK8")).toBeNull();
    expect(findRoomCode("H3KSCK8QX")).toBeNull();
  });
});
