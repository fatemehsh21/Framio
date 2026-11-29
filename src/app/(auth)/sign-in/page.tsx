import SignInForm from '@/components/auth/SignInForm'
import { Film } from 'lucide-react'
import React from 'react'


async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const returnTo = typeof next === "string" &&
    (next === "/my-tickets" || /^\/screening\/[1-9][0-9]{0,9}\/book$/.test(next)) ? next : "/";
  return (
   <main className="p-8">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-10 space-y-3">
          <div className="rounded-2xl bg-gradient-primary w-16 h-16 flex items-center justify-center mx-auto">
            <Film aria-hidden="true" className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="font-bold text-3xl">Welcome Back</h1>
          <p className="text-muted-foreground">
            Sign in to your Cineentry account
          </p>
        </div>
        <SignInForm returnTo={returnTo} />
      </div>
    </main>
  )
}

export default SignInPage
