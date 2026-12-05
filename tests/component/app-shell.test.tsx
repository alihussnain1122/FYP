import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";

describe("application shell", () => {
  it("exposes the main landmark", () => {
    render(<Home />);

    expect(
      screen.getByRole("main", { name: "Rehbar e Sehat" }),
    ).toBeInTheDocument();
  });
});
