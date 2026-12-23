import dictionary from "@/dictionary/es.json";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AdminInstallButton } from "./admin_install_button";

const copy = dictionary.admin.install;
const originalMatchMedia = window.matchMedia;
let standalone = false;

beforeEach(() => {
  standalone = false;
  window.matchMedia = jest.fn((media) => ({
    matches: standalone,
    media,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
});
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

it("explains the manual steps when the browser offers no install prompt", async () => {
  render(<AdminInstallButton copy={copy} />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: copy.button }));
    await Promise.resolve();
  });
  expect(await screen.findByText(copy.dialogTitle)).toBeInTheDocument();
  expect(screen.getByText(copy.iphoneSteps)).toBeInTheDocument();
});

it("opens the browser install prompt when one was offered", async () => {
  render(<AdminInstallButton copy={copy} />);
  const prompt = jest.fn(() => Promise.resolve());
  const event = Object.assign(new Event("beforeinstallprompt"), { prompt });
  await act(async () => {
    window.dispatchEvent(event);
    fireEvent.click(screen.getByRole("button", { name: copy.button }));
    await Promise.resolve();
  });
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(copy.dialogTitle)).not.toBeInTheDocument();
});

it("hides itself when the panel already runs as an installed app", () => {
  standalone = true;
  render(<AdminInstallButton copy={copy} />);
  expect(
    screen.queryByRole("button", { name: copy.button }),
  ).not.toBeInTheDocument();
});
