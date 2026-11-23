import SignUpForm from "@/components/auth/SignUpForm";
import { Film } from "lucide-react";
import React from "react";

type Props = {};

function SignUpPage({}: Props) {
  return (
    <div className="p-8">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-10 space-y-3">
          <div className="rounded-2xl bg-gradient-primary w-16 h-16 flex items-center justify-center mx-auto">
            <Film className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="font-bold text-3xl">Join Cineentry</h1>
          <p className="text-muted-foreground">
            Create your account to get started
          </p>
        </div>
        <SignUpForm />
      </div>
    </div>
  );
}

export default SignUpPage;
