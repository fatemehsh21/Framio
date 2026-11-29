"use client";
import React, { useRef, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "../ui/field";
import { Controller, useForm } from "react-hook-form";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Input } from "../ui/input";
import { Checkbox } from "../ui/checkbox";
import Link from "next/link";
import { Button } from "../ui/button";
import { SignInFormValues, signInSchema } from "@/lib/validations/auth.schema";
import { yupResolver } from "@hookform/resolvers/yup";
import { authClient } from "@/lib/auth-client";
import { authPageHref } from "@/lib/auth-return";

function SignInForm({ returnTo }: { returnTo: string }) {
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: yupResolver(signInSchema),

    defaultValues: {
      email: "",
      password: "",
      rememberMe: true,
    },

    mode: "onChange",
  });
  const busy = isSubmitting || pending;

  const onSubmit = async (values: SignInFormValues) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    let message = "We couldn’t sign you in. Please try again.";

    try {
      const { error } = await authClient.signIn.email({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });

      if (!error) {
        window.location.replace(returnTo);
        return;
      }

      if (error.code === "INVALID_EMAIL_OR_PASSWORD") {
        message = "The email or password is incorrect. Check your details and try again.";
      } else if (error.status === 429) {
        message = "Too many sign-in attempts. Wait a moment before trying again.";
      }
    } catch {
      // Use the same safe fallback for network and unexpected failures.
    }

    setError("root.server", { message });
    submitting.current = false;
    setPending(false);
  };

  return (
    <Card className="border-border text-card-foreground shadow-elegant py-0 gap-0">
      <CardHeader className="px-6 pt-6 pb-6">
        <CardTitle className="font-semibold">Sign In</CardTitle>

        <CardDescription className="text-sm text-muted-foreground">
          Enter your credentials to access your account
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 pb-6">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-6"
        >
          <FieldGroup className="gap-6">
            {/* Email Field */}
            <Controller
              name="email"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="email"
                    className="text-sm font-semibold text-white"
                  >
                    Email Address
                  </FieldLabel>

                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      size={17}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />

                    <Input
                      {...field}
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      autoComplete="email"
                      dir="ltr"
                      aria-invalid={fieldState.invalid}
                      aria-describedby={fieldState.invalid ? "email-error" : undefined}
                      disabled={busy}
                      className="h-11 border-muted-foreground bg-[#191D24] pl-10 text-base text-white placeholder:text-slate-400 focus-visible:border-[#FFC52F] focus-visible:ring-[#FFC52F]/50 sm:text-sm"
                    />
                  </div>

                  {fieldState.invalid && (
                    <FieldError id="email-error">{fieldState.error?.message}</FieldError>
                  )}
                </Field>
              )}
            />

            {/* Password Field */}
            <Controller
              name="password"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="password"
                    className="text-sm font-semibold text-white"
                  >
                    Password
                  </FieldLabel>

                  <div className="relative">
                    <LockKeyhole
                      aria-hidden="true"
                      size={17}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                    />

                    <Input
                      {...field}
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      dir="ltr"
                      aria-invalid={fieldState.invalid}
                      aria-describedby={fieldState.invalid ? "password-error" : undefined}
                      disabled={busy}
                      className="h-11 border-muted-foreground bg-[#191D24] pr-11 pl-10 text-base text-white placeholder:text-slate-400 focus-visible:border-[#FFC52F] focus-visible:ring-[#FFC52F]/50 sm:text-sm"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((previous) => !previous)}
                      disabled={busy}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      aria-controls="password"
                      className="absolute top-1/2 right-0.5 grid size-10 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                    >
                      {showPassword ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
                    </button>
                  </div>

                  {fieldState.invalid && (
                    <FieldError id="password-error">{fieldState.error?.message}</FieldError>
                  )}
                </Field>
              )}
            />
          </FieldGroup>

          <div>
            <Controller
              name="rememberMe"
              control={control}
              render={({ field }) => (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="rememberMe"
                    aria-labelledby="remember-me-label"
                    className="border-muted-foreground"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={busy}
                  />

                  <label
                    id="remember-me-label"
                    htmlFor="rememberMe"
                    className="inline-flex min-h-8 cursor-pointer items-center text-sm text-white"
                  >
                    Remember me
                  </label>
                </div>
              )}
            />
          </div>

          {errors.root?.server?.message && (
            <FieldError className="rounded-lg border border-destructive/35 bg-destructive/10 p-3">
              {errors.root.server.message}
            </FieldError>
          )}
          <span role="status" className="sr-only">{busy ? "Signing in…" : ""}</span>
          <Button
            type="submit"
            disabled={busy}
            className="min-h-11 w-full"
            size="lg"
          >
            {busy ? "Signing in…" : "Sign In"}
          </Button>
        </form>

        {/* Sign Up Link */}
        <p className="mt-7 text-center text-sm text-slate-400">
          Don&apos;t have an account?{" "}
          <Link
            href={authPageHref("/sign-up", returnTo)}
            className="font-semibold text-[#FFC52F] transition-colors hover:text-[#FFD966]"
          >
            Sign up
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default SignInForm;
