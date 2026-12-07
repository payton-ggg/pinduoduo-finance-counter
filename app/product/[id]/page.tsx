import { prisma } from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const revalidate = 0;
import { ProductPageClient } from "@/components/product/ProductPageClient";
import { notFound, redirect } from "next/navigation";
import { getExchangeRates } from "@/lib/rates";
import { getAuthRole } from "@/lib/auth";
import { Suspense } from "react";
import Loading from "@/app/loading";

async function ProductDataWrapper({ id, role }: { id: string, role: string }) {
  let rates;
  let product;
  try {
    [rates, product] = await Promise.all([
      getExchangeRates(),
      prisma.product.findUnique({
        where: { id },
        include: {
          variants: true,
          expenses: true,
          incomes: true,
          folder: true,
        },
      }),
    ]);
  } catch (err) {
    console.error(`[ProductPage] Failed to load product ${id}:`, err);
    throw err;
  }

  if (!product) {
    notFound();
  }

  if (role === "restricted" && !product.folder?.allowedForSecondPassword) {
    notFound();
  }

  return (
    <ProductPageClient
      id={id}
      product={JSON.parse(JSON.stringify(product))}
      rates={rates}
    />
  );
}

export default async function ProductId({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const role = await getAuthRole();
  if (!role) {
    redirect("/");
  }

  const { id } = await params;

  return (
    <Suspense fallback={<Loading />}>
      <ProductDataWrapper id={id} role={role} />
    </Suspense>
  );
}
