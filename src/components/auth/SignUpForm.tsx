"use client";

import { Field, FieldError, FieldGroup, FieldLabel } from "../ui/field";
import { Input } from "../ui/input";
import { useForm, Controller } from "react-hook-form";
import { useRef, useState } from "react";
import { SignUpFormValues, signUpSchema } from "@/lib/validations/auth.schema";
import { authClient } from "@/lib/auth-client";
import { authPageHref } from "@/lib/auth-return";
import { yupResolver } from "@hookform/resolvers/yup";
import { Eye, EyeOff, LockKeyhole, Mail, User } from "lucide-react";
import { Button } from "../ui/button";
import Link from "next/link";

const passwordFields = [
  { name: "password", label: "Password", id: "form-rhf-demo-password", errorId: "sign-up-password-error", placeholder: "Enter your password" },
  { name: "confirmPassword", label: "Confirm Password", id: "form-rhf-demo-confirm-password", errorId: "sign-up-confirm-error", placeholder: "Confirm your password" },
] as const;

const fieldIconClass = "pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400";

const SignUpForm = ({ returnTo }: { returnTo: string }) => {
  const [pending, setPending] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({ password: false, confirmPassword: false });
  const submitting = useRef(false);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: yupResolver(signUpSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });
  const busy = isSubmitting || pending;

  const onSubmit = async (values: SignUpFormValues) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    let message = "We couldn’t create your account. Please try again.";

    try {
      const { error } = await authClient.signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
        callbackURL: returnTo,
      });

      if (!error) {
        window.location.replace(returnTo);
        return;
      }

      if (error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        message = "If you already have an account, sign in. You can also try another email address.";
      } else if (error.status === 429) {
        message = "Too many sign-up attempts. Wait a moment before trying again.";
      }
    } catch {
      // Use the same safe fallback for network and unexpected failures.
    }

    setError("root.server", { message });
    submitting.current = false;
    setPending(false);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-6 text-card-foreground">
      <div className="flex flex-col gap-6">
        <div>
          <div className="font-semibold">Create Account</div>
          <div className="text-sm text-muted-foreground">
            Fill in your details to create your CineEntry account
          </div>
        </div>
        <div>
          <form
            id="form-rhf-demo"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="mb-8"
          >
            <FieldGroup>
              <Controller
                name="name"
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="form-rhf-demo-name">
                      Full Name
                    </FieldLabel>
                    <div className="relative">
                      <User aria-hidden="true" size={17} className={fieldIconClass} />
                      <Input
                        {...field}
                        id="form-rhf-demo-name"
                        className="h-11 border-muted-foreground pl-10"
                        aria-invalid={fieldState.invalid}
                        aria-describedby={fieldState.invalid ? "sign-up-name-error" : undefined}
                        disabled={busy}
                        placeholder="Enter your full name"
                        autoComplete="name"
                      />
                    </div>
                    {fieldState.invalid && (
                      <FieldError id="sign-up-name-error" errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="email"
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="form-rhf-demo-email">Email</FieldLabel>
                    <div className="relative">
                      <Mail aria-hidden="true" size={17} className={fieldIconClass} />
                      <Input
                        {...field}
                        id="form-rhf-demo-email"
                        className="h-11 border-muted-foreground pl-10"
                        aria-invalid={fieldState.invalid}
                        aria-describedby={fieldState.invalid ? "sign-up-email-error" : undefined}
                        disabled={busy}
                        placeholder="Enter your email"
                        autoComplete="email"
                        type="email"
                      />
                    </div>
                    {fieldState.invalid && (
                      <FieldError id="sign-up-email-error" errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              {passwordFields.map(({ name, label, id, errorId, placeholder }) => {
                const visible = visiblePasswords[name];
                const Icon = visible ? EyeOff : Eye;
                return (
                  <Controller
                    key={name}
                    name={name}
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={id}>{label}</FieldLabel>
                        <div className="relative">
                          <LockKeyhole aria-hidden="true" size={17} className={fieldIconClass} />
                          <Input
                            {...field}
                            id={id}
                            className="h-11 border-muted-foreground pr-11 pl-10"
                            aria-invalid={fieldState.invalid}
                            aria-describedby={fieldState.invalid ? errorId : undefined}
                            disabled={busy}
                            placeholder={placeholder}
                            type={visible ? "text" : "password"}
                            autoComplete="new-password"
                          />
                          <button
                            type="button"
                            onClick={() => setVisiblePasswords((current) => ({ ...current, [name]: !current[name] }))}
                            disabled={busy}
                            aria-label={`${visible ? "Hide" : "Show"} ${name === "password" ? "password" : "password confirmation"}`}
                            aria-controls={id}
                            className="absolute top-1/2 right-0.5 grid size-10 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                          >
                            <Icon aria-hidden="true" size={17} />
                          </button>
                        </div>
                        {fieldState.invalid && <FieldError id={errorId} errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                );
              })}
              {errors.root?.server?.message && (
                <FieldError className="rounded-lg border border-destructive/35 bg-destructive/10 p-3">
                  {errors.root.server.message}
                </FieldError>
              )}
              <span role="status" className="sr-only">{busy ? "Creating account…" : ""}</span>
              <Button size="lg" type="submit" className="min-h-11 w-full" disabled={busy}>
                {busy ? "Creating account…" : "Sign Up"}
              </Button>
            </FieldGroup>
          </form>
          <div className="text-center">
            <span className="text-muted-foreground">
              Already have an account?{" "}
            </span>
            <Link
              href={authPageHref("/sign-in", returnTo)}
              className="text-primary hover:underline font-medium"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignUpForm;
