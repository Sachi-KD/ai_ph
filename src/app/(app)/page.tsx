import { requireUser } from "@/lib/page";

export default async function HomePage() {
  const user = await requireUser();
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Welcome, {user.name}</h1>
      <div className="card max-w-xl">
        <p>You are signed in. Screens for your role will appear in the menu as they are built.</p>
      </div>
    </>
  );
}
