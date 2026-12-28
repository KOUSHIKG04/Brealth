import Image from "next/image";
import type { LoginPageProps } from "../types/login-page";
import { LoginForm } from "../components/login-form";

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  return (
    <main className="bg-muted grid min-h-screen place-items-center px-4 py-12">
      <div className="bg-card w-full max-w-md rounded-2xl p-8 shadow-sm">
        <div className="mb-8 flex items-center gap-3">
          <Image
            src="/brealth-icon.png"
            alt=""
            width={40}
            height={40}
            className="size-10 rounded-xl"
            loading="eager"
          />
          <div>
            <p className="text-lg font-semibold">Brealth</p>
            <p className="text-muted-foreground text-sm">Company Admin</p>
          </div>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Reviewer sign in
        </h1>
        <LoginForm
          serverError={
            error === "access"
              ? "This account does not have company reviewer access."
              : error === "config"
                ? "Configure this app’s Supabase URL and publishable key first."
                : undefined
          }
        />
      </div>
    </main>
  );
}
