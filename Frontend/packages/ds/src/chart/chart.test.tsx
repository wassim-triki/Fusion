import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { useChartCamera } from ".";

function Chart() {
  const { stageRef, worldRef, startPan } = useChartCamera(0);
  return (
    <div ref={stageRef} data-testid="stage" onPointerDown={startPan}>
      <div ref={worldRef} data-testid="world" />
    </div>
  );
}

const press = { pointerId: 1, button: 0, buttons: 1 };

it.each([
  ["the button comes up", () => fireEvent.pointerUp(window, { pointerId: 1 })],
  ["the release was never reported", () => fireEvent.pointerMove(window, { pointerId: 1, buttons: 0, clientX: 300, clientY: 300 })],
  ["the browser takes the press over", () => fireEvent.pointerCancel(window, { pointerId: 1 })],
  ["a context menu opens", () => fireEvent.contextMenu(window)],
  ["the window loses focus", () => fireEvent.blur(window)],
])("stops panning when %s", (_, lose) => {
  render(<Chart />);
  const stage = screen.getByTestId("stage");
  const world = screen.getByTestId("world");
  fireEvent.pointerDown(stage, { ...press, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...press, clientX: 100, clientY: 40 });
  expect(world.style.transform).toContain("translate(100px, 40px)");
  expect(stage).toHaveAttribute("data-panning");

  lose();
  expect(stage).not.toHaveAttribute("data-panning");
  fireEvent.pointerMove(window, { ...press, clientX: 500, clientY: 500 });
  expect(world.style.transform).toContain("translate(100px, 40px)");
});
