import { describe, expect, it, vi } from "vitest";
import { ProductsService } from "../src/products/products.service";

const csv = `name,genericName,strength,dosageForm,manufacturer,description,price,salePrice,stock,requiresPrescription,categoryPath,isActive
Napa Extra 500mg,Paracetamol,500mg,tablet,Beximco Pharmaceuticals,For fever and mild to moderate pain.,5.00,,100,false,Analgesics / Paracetamol,true
Calpol Six Plus,Paracetamol,250mg,suspension,Pharmaceutical Samples,For fever and mild pain in children.,3.50,,40,false,Paediatrics / Paracetamol,true
`;

function makeService() {
  const created: Record<string, unknown>[] = [];

  const prisma = {
    category: {
      findFirst: vi.fn(
        async ({ where }: { where: { parentId: string | null; OR: { slug?: string }[] } }) => {
          const slug = where.OR[0]?.slug;
          if (where.parentId === null) {
            return slug === "analgesics"
              ? { id: "cat-analgesics" }
              : slug === "paediatrics"
                ? { id: "cat-paediatrics" }
                : null;
          }
          return { id: "cat-paracetamol" };
        },
      ),
    },
    product: {
      findUnique: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        created.push(data);
        return { id: `product-${created.length}` };
      }),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        product: {
          create: prisma.product.create,
        },
      }),
    ),
  };

  const service = new ProductsService(prisma as never, {} as never);
  return { service, created, prisma };
}

describe("ProductsService.importProducts", () => {
  it("validates a CSV in dry-run mode without writing", async () => {
    const { service, prisma } = makeService();

    const result = await service.importProducts(csv, "seller-1", true);

    expect(result).toMatchObject({ total: 2, valid: 2, created: 0, invalid: 0 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("creates valid rows in a transaction", async () => {
    const { service, created, prisma } = makeService();

    const result = await service.importProducts(csv, "seller-1", false);

    expect(result).toMatchObject({ total: 2, valid: 2, created: 2, invalid: 0 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(created).toHaveLength(2);
    expect(created[0]).toMatchObject({ sellerId: "seller-1", stock: 100 });
    expect(created[1]).toMatchObject({ stock: 40 });
  });
});
