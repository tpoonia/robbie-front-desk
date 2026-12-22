import { describe, it, expect } from "vitest";
import { parseChoice, callTwiml, menuTwiml, startTwiml } from "./voice";

describe("call menu choices", () => {
  it("understands keys and simple words", () => {
    expect(parseChoice("1", "")).toBe("confirm");
    expect(parseChoice("", "Yes I will")).toBe("confirm");
    expect(parseChoice("", "okay")).toBe("confirm");
    expect(parseChoice("2", "")).toBe("transfer");
    expect(parseChoice("", "front desk please")).toBe("transfer");
    expect(parseChoice("", "I have a question")).toBe("transfer");
    expect(parseChoice("", "talk to a person")).toBe("transfer");
    expect(parseChoice("9", "")).toBe("unknown");
    expect(parseChoice("", "")).toBe("unknown");
  });
});

describe("call scripts", () => {
  const script = "Hello James, this is a reminder & more <test>.";
  it("asks to press 1 or 2 and escapes text", () => {
    const x = callTwiml(script, "https://shop.example/api/voice/menu?r=r1");
    expect(x).toContain('<Gather input="dtmf speech"');
    expect(x).toContain('action="https://shop.example/api/voice/menu?r=r1"');
    expect(x).toContain("press 1");
    expect(x).toContain("press 2");
    expect(x).toContain("&amp; more &lt;test&gt;");
  });
  it("leaves a voicemail when a machine answers", () => {
    const x = startTwiml("machine_end_beep", script, "https://shop.example/api/voice/menu?r=r1");
    expect(x).not.toContain("<Gather");
    expect(x).toContain("<Say");
  });
  it("confirms, transfers to the shop, or asks again", () => {
    expect(menuTwiml("confirm", "+12129041384", "u", false)).toContain("<Hangup/>");
    const t = menuTwiml("transfer", "+12129041384", "u", false);
    expect(t).toContain("<Dial");
    expect(t).toContain("+12129041384");
    expect(menuTwiml("unknown", "+1", "https://x/menu?r=1", false)).toContain("<Gather");
    expect(menuTwiml("unknown", "+1", "https://x/menu?r=1", true)).not.toContain("<Gather");
  });
});
