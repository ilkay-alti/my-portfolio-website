import { vi } from "vitest";

export const testCookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = testCookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    getAll: () =>
      Array.from(testCookieJar.entries()).map(([name, value]) => ({ name, value })),
    has: (name: string) => testCookieJar.has(name),
    set: (name: string, value: string) => {
      testCookieJar.set(name, value);
    },
    delete: (name: string) => {
      testCookieJar.delete(name);
    },
  })),
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

export async function resetTestDb() {
  const { prisma } = await import("@/lib/prisma");
  await prisma.projectTag.deleteMany();
  await prisma.project.deleteMany();
  await prisma.techTag.deleteMany();
  await prisma.servicePackage.deleteMany();
  await prisma.quoteInquiry.deleteMany();
  await prisma.siteSetting.deleteMany();
}
