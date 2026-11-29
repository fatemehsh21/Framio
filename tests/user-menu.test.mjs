import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { mock, test } from "node:test";
import { compileFunction } from "node:vm";
import { Menu } from "@base-ui/react/menu";
import ts from "typescript";
import { getInitials } from "../src/lib/user-menu.ts";

test("derives at most two initials from the session name", () => {
  assert.equal(getInitials("John Doe"), "JD");
  assert.equal(getInitials("John"), "J");
  assert.equal(getInitials("  John   Robert   Doe  "), "JD");
  assert.equal(getInitials("👋 «علی» رضایی"), "عر");
  assert.equal(getInitials("E\u0301lodie Dupont"), "ÉD");
  assert.equal(getInitials("ßuzanne Doe"), "SD");
});

test("uses the local email part or a neutral initial for missing names", () => {
  assert.equal(getInitials(null, "jane@example.test"), "J");
  assert.equal(getInitials("   ", "_7@example.test"), "7");
  assert.equal(getInitials("👋", "alice@example.test"), "A");
  assert.equal(getInitials(undefined, "@example.test"), "U");
  assert.equal(getInitials(), "U");
});

// Exercise the real component's element tree and event handler without a browser.
const loadMenu = compileFunction(ts.transpileModule(
  readFileSync(new URL("../src/components/auth/UserMenu.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } },
).outputText, ["require", "exports", "window"]);
const requireModule = createRequire(import.meta.url);

function menuFixture(signOut = mock.fn()) {
  const navigate = mock.fn();
  const notifyError = mock.fn();
  const exports = {};
  const ref = { current: false };
  let pending = false;
  const stubs = {
    "@base-ui/react/menu": { Menu },
    react: {
      useRef: () => ref,
      useState: () => [pending, (value) => { pending = value; }],
    },
    sonner: { toast: { error: notifyError } },
    "@/lib/auth-client": { signOut },
    "@/lib/user-menu": { getInitials },
  };
  loadMenu((id) => stubs[id] ?? requireModule(id), exports, { location: { replace: navigate } });
  return { render: () => exports.default({ name: "Alice Example", email: "alice@example.test" }), navigate, notifyError };
}

function getMenuItems(tree) {
  const popup = tree.props.children[1].props.children.props.children;
  return popup.props.children.props.children.filter(({ type }) => type !== Menu.Separator);
}

test("menu places session details before My Tickets and Sign Out", () => {
  const [profile, tickets, logout] = getMenuItems(menuFixture().render());
  assert.equal(profile.type, Menu.GroupLabel);
  assert.deepEqual(profile.props.children.map(({ props }) => props.children), ["Alice Example", "alice@example.test"]);
  assert.equal(profile.props.onClick, undefined);
  assert.equal(tickets.type, Menu.LinkItem);
  assert.equal(tickets.props.render.props.href, "/my-tickets");
  assert.equal(tickets.props.closeOnClick, true);
  assert.equal(tickets.props.children[1], "My Tickets");
  assert.equal(logout.type, Menu.Item);
  assert.equal(logout.props.children[1], "Sign Out");
});

test("sign-out prevents duplicate submissions and reloads home after success only", async () => {
  const result = Promise.withResolvers();
  const signOut = mock.fn(() => result.promise);
  const { render, navigate, notifyError } = menuFixture(signOut);
  const click = getMenuItems(render())[2].props.onClick;
  const request = click();
  await click();
  assert.equal(signOut.mock.callCount(), 1);
  const pending = render();
  assert.equal(getMenuItems(pending)[2].props.disabled, true);
  const announcement = pending.props.children.find(({ props }) => props.role === "status");
  assert.equal(announcement?.props.children, "Signing out…");
  assert.equal(navigate.mock.callCount(), 0);

  result.resolve({ data: { success: true }, error: null });
  await request;
  assert.deepEqual(navigate.mock.calls.map(({ arguments: args }) => args), [["/"]]);
  assert.equal(notifyError.mock.callCount(), 0);
});

test("sign-out failure preserves the session UI, shows an error, and allows retry", async () => {
  const signOut = mock.fn(async () => ({ data: null, error: { message: "fixture error" } }));
  const { render, navigate, notifyError } = menuFixture(signOut);
  await getMenuItems(render())[2].props.onClick();
  assert.equal(getMenuItems(render())[2].props.disabled, false);
  assert.equal(navigate.mock.callCount(), 0);
  assert.equal(notifyError.mock.callCount(), 1);

  signOut.mock.mockImplementationOnce(async () => { throw new Error("offline"); });
  await getMenuItems(render())[2].props.onClick();
  assert.equal(getMenuItems(render())[2].props.disabled, false);
  assert.equal(navigate.mock.callCount(), 0);
  assert.equal(notifyError.mock.callCount(), 2);
});
