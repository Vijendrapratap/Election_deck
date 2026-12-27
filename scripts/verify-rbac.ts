import assert from "node:assert/strict";
import { prisma } from "../src/lib/db";
import { assertGpReadAccess, assertGpWriteAccess, getScopedGpWhere, type AuthenticatedUser } from "../src/lib/rbac";
import { getBoothSelectForRole, serializeBooth } from "../src/lib/projections";
import { issueOtpChallenge, verifyOtpChallenge } from "../src/lib/auth";
import { buildTemplateWorkbook, parseUploadedSheet } from "../src/lib/sheet-parser";

async function loadUser(email: string): Promise<AuthenticatedUser> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    include: {
      vidhanSabhaScopes: { include: { vidhanSabha: { select: { id: true, code: true, name: true } } } },
      gramPanchayatScopes: {
        include: {
          gramPanchayat: {
            select: {
              id: true,
              name: true,
              block: { select: { id: true, name: true, vidhanSabha: { select: { id: true, code: true, name: true } } } },
            },
          },
        },
      },
    },
  });

  return {
    id: user.id,
    partyId: user.partyId,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isVerified: user.isVerified,
    assignedVidhanSabhaIds: user.vidhanSabhaScopes.map((s) => s.vidhanSabhaId),
    assignedVidhanSabhas: user.vidhanSabhaScopes.map((s) => s.vidhanSabha),
    assignedGramPanchayatIds: user.gramPanchayatScopes.map((s) => s.gramPanchayatId),
    assignedGramPanchayats: user.gramPanchayatScopes.map((s) => ({
      id: s.gramPanchayat.id,
      name: s.gramPanchayat.name,
      blockId: s.gramPanchayat.block.id,
      blockName: s.gramPanchayat.block.name,
      vidhanSabhaId: s.gramPanchayat.block.vidhanSabha.id,
      vidhanSabhaName: s.gramPanchayat.block.vidhanSabha.name,
      vidhanSabhaCode: s.gramPanchayat.block.vidhanSabha.code,
    })),
    canSeeBoothHeadPii: user.role === "ADMIN" || user.role === "BLOCK_HEAD",
  };
}

async function main() {
  const admin = await loadUser("admin@electiondeck.in");
  const minister = await loadUser("minister@electiondeck.in");
  const bhNorth = await loadUser("bh.north@electiondeck.in");
  const bhSouth = await loadUser("bh.south@electiondeck.in");

  // 1. Multi-party & hierarchy scope counts
  const adminGps = await prisma.gramPanchayat.findMany({ where: getScopedGpWhere(admin), select: { code: true } });
  const ministerGps = await prisma.gramPanchayat.findMany({ where: getScopedGpWhere(minister), select: { code: true } });
  const northGps = await prisma.gramPanchayat.findMany({ where: getScopedGpWhere(bhNorth), select: { code: true } });
  const southGps = await prisma.gramPanchayat.findMany({ where: getScopedGpWhere(bhSouth), select: { code: true } });

  assert.equal(adminGps.length, 8, "Admin should see all 8 GPs across both parties");
  assert.equal(ministerGps.length, 6, "Minister AC-37 should see only 6 GPs");
  assert.ok(!ministerGps.some((g) => g.code === "GP-301"), "Minister must NOT see AC-38 GP-301");
  assert.ok(!ministerGps.some((g) => g.code === "GP-401"), "Minister Party A must NOT see Party B GP-401");
  assert.equal(northGps.length, 3, "Block Head North should see only 3 assigned GPs");
  assert.equal(southGps.length, 3, "Block Head South should see only 3 assigned GPs");

  // 2. Cross-scope & cross-party direct ID rejection
  const gpNorth = await prisma.gramPanchayat.findFirstOrThrow({ where: { code: "GP-101" } });
  const gpSouth = await prisma.gramPanchayat.findFirstOrThrow({ where: { code: "GP-201" } });
  const gpPartyB = await prisma.gramPanchayat.findFirstOrThrow({ where: { code: "GP-401" } });

  await assertGpReadAccess(bhNorth, gpNorth.id);
  await assert.rejects(() => assertGpReadAccess(bhNorth, gpSouth.id), /Access denied/);
  await assert.rejects(() => assertGpWriteAccess(bhNorth, gpSouth.id), /Access denied/);
  await assert.rejects(() => assertGpReadAccess(minister, gpPartyB.id), /Access denied/);
  await assert.rejects(() => assertGpWriteAccess(minister, gpNorth.id), /read-only/);

  // 3. Minister Booth Head PII redaction
  const ministerBooths = await prisma.booth.findMany({
    where: { gramPanchayatId: gpNorth.id },
    select: getBoothSelectForRole(minister),
  });
  const json = JSON.stringify(ministerBooths.map((b) => serializeBooth(b, minister.canSeeBoothHeadPii)));
  for (const forbidden of ["headFullName", "headPhone", "headEmail", "headNotes", "Ramesh Tiwari", "+919811100101"]) {
    assert.ok(!json.includes(forbidden), `Minister payload leaked forbidden token: ${forbidden}`);
  }

  // 4. Smart Excel template round-trip parsing
  const buf = buildTemplateWorkbook([{ code: "GP-101", name: "Kishanpur" }]);
  const parsed = parseUploadedSheet(buf);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].gpIdentifier, "Kishanpur");
  assert.equal(parsed.rows[0].sentiment, "LEANING_POSITIVE");
  assert.equal(parsed.rows[0].rapportScore, 4);
  assert.equal(parsed.rows[0].boothNumber, 101);

  // 5. OTP lifecycle
  const testId = "test-verify@electiondeck.in";
  const { code } = await issueOtpChallenge(testId, "EMAIL");
  assert.equal(await verifyOtpChallenge(testId, "000000"), false);
  assert.equal(await verifyOtpChallenge(testId, code), true);
  assert.equal(await verifyOtpChallenge(testId, code), false);
  await prisma.otpChallenge.deleteMany({ where: { identifier: testId } });

  console.log("✅ All multi-party, District hierarchy, Minister PII redaction, sheet parser, and OTP checks passed.");
}

main()
  .catch((err) => {
    console.error("❌ Verification failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
