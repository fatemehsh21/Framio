import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { mock, test } from "node:test";
import { compileFunction } from "node:vm";
import ts from "typescript";
import * as authReturn from "../src/lib/auth-return.ts";
import * as seats from "../src/lib/seats.ts";

const requireModule = createRequire(import.meta.url);
const ui = {
  Button: "Button",
  buttonVariants: () => "",
  Card: "Card",
  CardContent: "CardContent",
  CardDescription: "CardDescription",
  CardHeader: "CardHeader",
  CardTitle: "CardTitle",
  Checkbox: "Checkbox",
  Field: "Field",
  FieldError: "FieldError",
  FieldGroup: "FieldGroup",
  FieldLabel: "FieldLabel",
  Input: "Input",
  RetryButton: "RetryButton",
};

// Drive the real event handlers and check the element tree after each update.
function loadComponent(path, dependencies, replace = mock.fn()) {
  const hooks = [];
  let index = 0;
  const modules = {
    react: {
      useState(initial) {
        const slot = index++;
        if (!(slot in hooks)) hooks[slot] = initial;
        return [hooks[slot], (update) => {
          hooks[slot] = typeof update === "function" ? update(hooks[slot]) : update;
        }];
      },
      useRef(initial) {
        const slot = index++;
        return hooks[slot] ??= { current: initial };
      },
    },
    "@/lib/auth-return": authReturn,
    ...dependencies,
  };
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  compileFunction(output, ["require", "exports", "window"])((id) => {
    if (id.includes("/ui/")) return ui;
    return modules[id] ?? requireModule(id);
  }, exports, { location: { replace } });

  return (props) => {
    index = 0;
    return exports.default(props);
  };
}

function elements(tree) {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!tree?.props) return [];
  return [tree, ...elements(tree.props.children)];
}

function content(tree) {
  if (Array.isArray(tree)) return tree.map(content).join("");
  if (typeof tree === "string" || typeof tree === "number") return String(tree);
  return tree?.props ? content(tree.props.children) : "";
}

const find = (tree, predicate) => elements(tree).find(predicate);
const actionButton = (tree) => find(tree, ({ type }) => type === "Button");
const statusMessage = (tree) => content(find(tree, ({ props }) => props.role === "status"));

test("poster fallbacks preserve the 2:3 frame when a local file is missing or fails to load", () => {
  for (const variant of ["catalog", "details", "booking"]) {
    const render = loadComponent("../src/components/movie/MoviePoster.tsx", {
      "next/image": { default: "Image" },
    });
    const movie = { title: "The Last Tram Home", variant };
    const absent = render({ ...movie, path: null });
    assert.match(content(absent), /Poster unavailable/);

    const pending = render({ ...movie, path: "/images/movies/missing.webp" });
    const image = find(pending, ({ type }) => type === "Image");
    assert.equal(image.props.alt, "Poster for The Last Tram Home");
    image.props.onError();

    const failed = render({ ...movie, path: "/images/movies/missing.webp" });
    assert.match(content(failed), /Poster unavailable/);
    assert.equal(find(failed, ({ type }) => type === "Image"), undefined);
    assert.ok(pending.props.className.includes("aspect-[2/3]"));
    assert.equal(absent.props.className, pending.props.className);
    assert.equal(failed.props.className, pending.props.className);
  }
});

for (const [action, component, pendingLabel, destination] of [
  ["signIn", "SignInForm", "Signing in…", "/my-tickets"],
  ["signUp", "SignUpForm", "Creating account…", "/screening/42/book"],
]) {
  test(`${action} guards duplicate requests, keeps a safe error inline, and redirects only on success`, async () => {
    const response = Promise.withResolvers();
    const send = mock.fn(() => response.promise);
    const replace = mock.fn();
    let errors = {};
    const render = loadComponent(`../src/components/auth/${component}.tsx`, {
      "react-hook-form": {
        useForm: () => ({
          control: {},
          handleSubmit: (submit) => submit,
          setError: (key, error) => {
            assert.equal(key, "root.server");
            errors = { root: { server: error } };
          },
          formState: { errors, isSubmitting: false },
        }),
        Controller: "Controller",
      },
      "@hookform/resolvers/yup": { yupResolver: () => undefined },
      "@/lib/validations/auth.schema": {},
      "@/lib/auth-client": { authClient: { [action]: { email: send } } },
    }, replace);
    const form = () => render({ returnTo: destination });
    const values = { name: "Test Viewer", email: "test@example.test", password: "test-password", rememberMe: true };
    const submit = () => find(form(), ({ type }) => type === "form").props.onSubmit(values);

    const pending = submit();
    await submit();
    assert.equal(send.mock.callCount(), 1);
    assert.equal(actionButton(form()).props.disabled, true);
    assert.equal(statusMessage(form()), pendingLabel);
    response.resolve({ error: { status: 500, message: "private backend details" } });
    await pending;

    assert.equal(actionButton(form()).props.disabled, false);
    const error = find(form(), ({ type }) => type === "FieldError");
    assert.match(content(error), /Please try again/);
    assert.doesNotMatch(content(error), /private backend details/);
    assert.equal(replace.mock.callCount(), 0);

    send.mock.mockImplementationOnce(async () => ({ error: null }));
    await submit();
    assert.deepEqual(replace.mock.calls.map(({ arguments: args }) => args), [[destination]]);
    if (action === "signUp") assert.equal(send.mock.calls.at(-1).arguments[0].callbackURL, destination);
    assert.equal(actionButton(form()).props.disabled, true);
  });
}

test("sign-up password toggles work independently and preserve the form field values", () => {
  let isSubmitting = false;
  const render = loadComponent("../src/components/auth/SignUpForm.tsx", {
    "react-hook-form": {
      useForm: () => ({
        control: {},
        handleSubmit: mock.fn(),
        formState: { errors: {}, isSubmitting },
      }),
      Controller: "Controller",
    },
    "@hookform/resolvers/yup": { yupResolver: () => undefined },
    "@/lib/validations/auth.schema": {},
    "@/lib/auth-client": {},
  });
  const onChange = mock.fn();
  const value = "test-password";

  function passwordField(name) {
    const controller = find(render({ returnTo: "/" }), ({ type, props }) => type === "Controller" && props.name === name);
    const tree = controller.props.render({ field: { name, onChange, value }, fieldState: { invalid: false } });
    const input = find(tree, ({ type }) => type === "Input").props;
    const toggle = find(tree, ({ type }) => type === "button").props;
    assert.equal(toggle.type, "button");
    assert.equal(toggle["aria-controls"], input.id);
    assert.equal(input.value, value);
    assert.equal(input.onChange, onChange);
    assert.equal(input.autoComplete, "new-password");
    return { input, toggle };
  }

  assert.equal(passwordField("password").input.type, "password");
  assert.equal(passwordField("confirmPassword").input.type, "password");
  passwordField("password").toggle.onClick();
  assert.equal(passwordField("password").input.type, "text");
  assert.equal(passwordField("password").toggle["aria-label"], "Hide password");
  assert.equal(passwordField("confirmPassword").input.type, "password");
  passwordField("confirmPassword").toggle.onClick();
  passwordField("password").toggle.onClick();
  assert.equal(passwordField("password").input.type, "password");
  assert.equal(passwordField("confirmPassword").input.type, "text");
  assert.equal(passwordField("confirmPassword").toggle["aria-label"], "Hide password confirmation");
  passwordField("confirmPassword").toggle.onClick();
  assert.equal(passwordField("confirmPassword").input.type, "password");
  isSubmitting = true;
  assert.equal(passwordField("password").toggle.disabled, true);
  assert.equal(passwordField("confirmPassword").toggle.disabled, true);
  assert.equal(onChange.mock.callCount(), 0);
});

function seatPicker(bookSeats, props = {}) {
  const render = loadComponent("../src/app/screening/[id]/book/seat-picker.tsx", {
    "@/lib/seats": seats,
    "@/lib/utils": { cn: (...values) => values.filter(Boolean).join(" ") },
    "./actions": { bookSeats },
  });
  return () => render({
    screeningId: 1, showtimesHref: "/movie/details", bookedSeats: [], capacity: 80,
    unitPriceCents: 1200, expired: false, signedIn: true,
    ...props,
  });
}

const seat = (tree, label) => find(tree, ({ props }) => props["aria-label"] === label);

test("seat map uses one tab stop and moves with arrows without selecting or focusing booked seats", () => {
  const render = seatPicker(mock.fn(), { bookedSeats: ["A1", "A3", "B4", "A10"] });
  const entrySeat = () => find(render(), ({ props }) => props["data-seat"] && props.tabIndex === 0);
  const focused = mock.fn();
  function press(label, key, modifiers = {}) {
    const preventDefault = mock.fn();
    seat(render(), `Seat ${label}`).props.onKeyDown({
      key, preventDefault, ...modifiers,
      currentTarget: {
        closest: () => ({
          querySelector: (selector) => ({
            focus() {
              const next = /^\[data-seat="([A-H]\d+)"\]$/.exec(selector)?.[1];
              focused(next);
              seat(render(), `Seat ${next}`).props.onFocus();
            },
          }),
        }),
      },
    });
    return preventDefault.mock.callCount();
  }

  assert.equal(entrySeat().props["data-seat"], "A2");
  assert.equal(elements(render()).filter(({ props }) => props["data-seat"] && props.tabIndex === 0).length, 1);
  assert.equal(press("A2", "ArrowRight"), 1);
  assert.equal(entrySeat().props["data-seat"], "A4");
  assert.equal(press("A4", "ArrowDown"), 1);
  assert.equal(entrySeat().props["data-seat"], "C4");
  assert.equal(press("C4", "ArrowUp"), 1);
  assert.equal(press("A4", "End"), 1);
  assert.equal(entrySeat().props["data-seat"], "A9");
  assert.equal(press("A9", "ArrowRight"), 1);
  assert.equal(press("A9", "Home"), 1);
  assert.equal(entrySeat().props["data-seat"], "A2");
  assert.equal(press("A2", "Enter"), 0);
  assert.equal(press("A2", "ArrowLeft", { altKey: true }), 0);
  assert.deepEqual(focused.mock.calls.map(({ arguments: args }) => args[0]), ["A4", "C4", "A4", "A9", "A2"]);
  assert.equal(entrySeat().props["aria-pressed"], false);
});

test("a competing reservation updates available seats and a successful retry announces the receipt", async () => {
  const response = Promise.withResolvers();
  const bookSeats = mock.fn(() => response.promise);
  const render = seatPicker(bookSeats);
  assert.equal(actionButton(render()).props.disabled, true);

  seat(render(), "Seat A1").props.onClick();
  const submit = actionButton(render()).props.onClick;
  const pending = submit();
  await submit();
  assert.equal(bookSeats.mock.callCount(), 1);
  assert.equal(statusMessage(render()), "Booking seats…");
  assert.equal(seat(render(), "Seat A2").props.disabled, true);
  response.resolve({ status: "conflict", bookedSeats: ["A1"] });
  await pending;

  assert.equal(seat(render(), "Seat A1, booked").props.disabled, true);
  assert.match(content(find(render(), ({ props }) => props.role === "alert")), /map has been updated/);
  assert.equal(actionButton(render()).props.disabled, true);
  seat(render(), "Seat A2").props.onClick();
  bookSeats.mock.mockImplementationOnce(async () => ({ status: "success", bookingId: 81, seats: ["A2"], totalCents: 1200 }));
  const retry = actionButton(render()).props.onClick;
  await retry();
  await retry();
  assert.deepEqual(bookSeats.mock.calls.map(({ arguments: args }) => args), [[1, ["A1"]], [1, ["A2"]]]);
  assert.equal(statusMessage(render()), "Booking confirmed.");
  assert.match(content(render()), /Booked seatsA2Booking reference#81Total\$12\.00/);
  assert.equal(find(render(), ({ props }) => props.href === "/my-tickets")?.props.children, "View My Tickets");
  assert.equal(actionButton(render()), undefined);
});

test("a booking transport error sends the viewer to their tickets without another booking submission", async () => {
  const bookSeats = mock.fn(async () => { throw new Error("private backend details"); });
  const render = seatPicker(bookSeats);
  seat(render(), "Seat A1").props.onClick();
  const submit = actionButton(render()).props.onClick;
  await submit();
  await submit();
  assert.equal(bookSeats.mock.callCount(), 1);
  assert.match(content(find(render(), ({ props }) => props.role === "alert")), /Check My Tickets/);
  assert.doesNotMatch(content(render()), /private backend details/);
  assert.equal(find(render(), ({ props }) => props.href === "/my-tickets")?.props.children, "Check My Tickets");
  assert.equal(actionButton(render()), undefined);
});
