import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const revalidate = 0;
import { notFound, redirect } from "next/navigation";
import { getAuthRole } from "@/lib/auth";

export default async function ProductOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const role = await getAuthRole();
  if (!role) {
    redirect("/");
  }

  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      folder: true,
    },
  });

  if (!product) {
    notFound();
  }

  if (role === "restricted" && !product.folder?.allowedForSecondPassword) {
    notFound();
  }

  redirect(`/product/${id}`);
}
