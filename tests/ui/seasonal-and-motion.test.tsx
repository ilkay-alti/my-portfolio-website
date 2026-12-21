import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConsoleProvider } from "@/components/providers/ConsoleProvider";
import { WinterGarlandRail } from "@/components/seasonal/WinterGarlandRail";
import { SecretConsoleListener } from "@/components/seasonal/SecretConsoleListener";
import { TopTelemetryBar } from "@/components/layout/TopTelemetryBar";

function wrap(node: React.ReactNode) {
  return render(<ConsoleProvider initialEdition="newyear-2027">{node}</ConsoleProvider>);
}

describe("Seasonal Easter Eggs & Hardware Controls", () => {
  it("WinterGarlandRail SOS diode dispatches matrixfolio:decode-morse", () => {
    const spy = vi.fn();
    window.addEventListener("matrixfolio:decode-morse", spy);

    wrap(<WinterGarlandRail />);
    const sosBtn = screen.getByRole("button", { name: /Gizli Mors sinyali/i });
    fireEvent.click(sosBtn);

    expect(spy).toHaveBeenCalledTimes(1);
    window.removeEventListener("matrixfolio:decode-morse", spy);
  });

  it("SecretConsoleListener typing '2027' triggers overdrive fireworks + gust", async () => {
    const igniteSpy = vi.fn();
    const gustSpy = vi.fn();
    window.addEventListener("matrixfolio:ignite-2027", igniteSpy);
    window.addEventListener("matrixfolio:winter-gust", gustSpy);

    wrap(<SecretConsoleListener />);
    for (const key of ["2", "0", "2", "7"]) {
      fireEvent.keyDown(window, { key });
    }

    await waitFor(() => expect(igniteSpy).toHaveBeenCalled());
    expect(gustSpy).toHaveBeenCalledTimes(1);
    expect(window.matrixfolio?.status().edition).toBe("newyear-2027");

    window.removeEventListener("matrixfolio:ignite-2027", igniteSpy);
    window.removeEventListener("matrixfolio:winter-gust", gustSpy);
  });

  it("TopTelemetryBar triggers lamp test on 5 rapid clicks of SYS.OK LED", () => {
    const lampSpy = vi.fn();
    window.addEventListener("matrixfolio:lamp-test", lampSpy);

    wrap(<TopTelemetryBar />);
    const ledBtn = screen.getByRole("button", { name: "SYS.OK Hardware LED" });
    for (let i = 0; i < 5; i++) {
      fireEvent.click(ledBtn);
    }

    expect(lampSpy).toHaveBeenCalledTimes(1);
    window.removeEventListener("matrixfolio:lamp-test", lampSpy);
  });
});
