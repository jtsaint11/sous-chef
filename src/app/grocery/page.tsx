import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GroceryBoard } from "@/components/grocery-board";
import { getCurrentUser } from "@/lib/auth";
import { listGrocery } from "@/lib/grocery";

export const metadata = { title: "Grocery List" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <GroceryPage />
    </Suspense>
  );
}

async function GroceryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/grocery");
  const list = await listGrocery(user.id);
  return <GroceryBoard initial={list} />;
}
