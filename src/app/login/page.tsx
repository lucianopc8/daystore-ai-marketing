export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { env, features } from "@/lib/env";
import { LoginForm } from "./form";

export default function LoginPage() {
  if (!features.supabase) redirect("/");
  return <LoginForm url={env.supabaseUrl} anonKey={env.supabaseAnonKey} />;
}
