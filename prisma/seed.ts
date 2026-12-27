import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding ElectionDeck (multi-party + District hierarchy)...");

  await prisma.appSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      partyName: "ElectionDeck",
      partyShortName: "ED",
      slogan: "Constituency Report Platform",
      accentPreset: "saffron",
      accentHex: "#B45309",
    },
  });

  // Party 1: Civic Mandate Alliance (primary demo party)
  const partyA =
    (await prisma.party.findFirst({ where: { shortName: "CMA" } })) ??
    (await prisma.party.create({
      data: {
        name: "Civic Mandate Alliance",
        shortName: "CMA",
        slogan: "Ground Report & Booth Readiness",
        accentPreset: "saffron",
        accentHex: "#B45309",
      },
    }));

  // Party 2: Jan Vikas Party (proves multi-party Admin management & strict isolation!)
  const partyB =
    (await prisma.party.findFirst({ where: { shortName: "JVP" } })) ??
    (await prisma.party.create({
      data: {
        name: "Jan Vikas Party",
        shortName: "JVP",
        slogan: "Progress & People First",
        accentPreset: "emerald",
        accentHex: "#047857",
      },
    }));

  // Districts
  const distRampur = await prisma.district.upsert({
    where: { partyId_code: { partyId: partyA.id, code: "DIST-RMP" } },
    update: {},
    create: { partyId: partyA.id, code: "DIST-RMP", name: "Rampur", state: "Uttar Pradesh" },
  });

  const distBareilly = await prisma.district.upsert({
    where: { partyId_code: { partyId: partyB.id, code: "DIST-BRL" } },
    update: {},
    create: { partyId: partyB.id, code: "DIST-BRL", name: "Bareilly", state: "Uttar Pradesh" },
  });

  // Vidhan Sabhas
  const vsRampur = await prisma.vidhanSabha.upsert({
    where: { code: "AC-37" },
    update: { districtId: distRampur.id },
    create: {
      districtId: distRampur.id,
      code: "AC-37",
      name: "Rampur Sadar",
      district: "Rampur",
      state: "Uttar Pradesh",
      totalVoters: 284500,
    },
  });

  const vsBilaspur = await prisma.vidhanSabha.upsert({
    where: { code: "AC-38" },
    update: { districtId: distRampur.id },
    create: {
      districtId: distRampur.id,
      code: "AC-38",
      name: "Bilaspur Rural",
      district: "Rampur",
      state: "Uttar Pradesh",
      totalVoters: 212400,
    },
  });

  const vsBareilly = await prisma.vidhanSabha.upsert({
    where: { code: "AC-41" },
    update: { districtId: distBareilly.id },
    create: {
      districtId: distBareilly.id,
      code: "AC-41",
      name: "Bareilly Cantt",
      district: "Bareilly",
      state: "Uttar Pradesh",
      totalVoters: 248000,
    },
  });

  // Blocks
  const blockNorth = await prisma.block.upsert({
    where: { vidhanSabhaId_code: { vidhanSabhaId: vsRampur.id, code: "BLK-N" } },
    update: {},
    create: { vidhanSabhaId: vsRampur.id, code: "BLK-N", name: "Rampur North" },
  });

  const blockSouth = await prisma.block.upsert({
    where: { vidhanSabhaId_code: { vidhanSabhaId: vsRampur.id, code: "BLK-S" } },
    update: {},
    create: { vidhanSabhaId: vsRampur.id, code: "BLK-S", name: "Rampur South" },
  });

  const blockBilaspur = await prisma.block.upsert({
    where: { vidhanSabhaId_code: { vidhanSabhaId: vsBilaspur.id, code: "BLK-E" } },
    update: {},
    create: { vidhanSabhaId: vsBilaspur.id, code: "BLK-E", name: "Bilaspur East" },
  });

  const blockBareilly = await prisma.block.upsert({
    where: { vidhanSabhaId_code: { vidhanSabhaId: vsBareilly.id, code: "BLK-B1" } },
    update: {},
    create: { vidhanSabhaId: vsBareilly.id, code: "BLK-B1", name: "Cantt Rural" },
  });

  // Users
  const admin = await prisma.user.upsert({
    where: { email: "admin@electiondeck.in" },
    update: { partyId: null },
    create: {
      fullName: "Arvind Kulkarni",
      email: "admin@electiondeck.in",
      phone: "+919800000001",
      role: "ADMIN",
      isVerified: true,
      isActive: true,
    },
  });

  const minister = await prisma.user.upsert({
    where: { email: "minister@electiondeck.in" },
    update: { partyId: partyA.id },
    create: {
      partyId: partyA.id,
      fullName: "Hon. Vikramaditya Sharma",
      email: "minister@electiondeck.in",
      phone: "+919800000002",
      role: "MINISTER",
      isVerified: true,
      isActive: true,
    },
  });

  const bhNorth = await prisma.user.upsert({
    where: { email: "bh.north@electiondeck.in" },
    update: { partyId: partyA.id },
    create: {
      partyId: partyA.id,
      fullName: "Rajesh Verma",
      email: "bh.north@electiondeck.in",
      phone: "+919800000003",
      role: "BLOCK_HEAD",
      isVerified: true,
      isActive: true,
    },
  });

  const bhSouth = await prisma.user.upsert({
    where: { email: "bh.south@electiondeck.in" },
    update: { partyId: partyA.id },
    create: {
      partyId: partyA.id,
      fullName: "Sunita Devi Patel",
      email: "bh.south@electiondeck.in",
      phone: "+919800000004",
      role: "BLOCK_HEAD",
      isVerified: true,
      isActive: true,
    },
  });

  // Minister (Vidhayak) assigned ONLY to AC-37 (Rampur Sadar)
  await prisma.userVidhanSabhaAssignment.upsert({
    where: { userId_vidhanSabhaId: { userId: minister.id, vidhanSabhaId: vsRampur.id } },
    update: {},
    create: { userId: minister.id, vidhanSabhaId: vsRampur.id },
  });

  const gpSpecs = [
    {
      blockId: blockNorth.id,
      code: "GP-101",
      name: "Kishanpur",
      population: 6850,
      estimatedVoters: 4820,
      rapportScore: 4,
      rapportNotes: "Strong goodwill from recent canal cleaning work. Village head and cooperative leaders are supportive.",
      candidateProblems: "Youth feel the candidate visited only once since nomination. A small market meeting is requested.",
      publicOpinions: "Elders are happy with steady electricity. Young voters are asking about jobs and training.",
      sentiment: "LEANING_POSITIVE" as const,
      sentimentScore: 68,
      updatedBy: bhNorth.id,
      castes: [
        { communityName: "OBC (Kurmi / Yadav)", estimatedSharePct: 38, leaning: "SWING" as const, notes: "Divided on local mandi rates." },
        { communityName: "General (Thakur / Brahmin)", estimatedSharePct: 24, leaning: "FAVORABLE" as const, notes: "Steady supporters." },
        { communityName: "SC (Jatav / Pasi)", estimatedSharePct: 22, leaning: "NEUTRAL" as const, notes: "Happy with housing help." },
        { communityName: "Minority", estimatedSharePct: 16, leaning: "UNFAVORABLE" as const, notes: "Asking for better street lights." },
      ],
      issues: [
        { category: "Roads & Connectivity", title: "Market link road damaged after rain", description: "2.4 km stretch makes tractor movement slow.", severity: "HIGH" as const, status: "IN_PROGRESS" as const },
        { category: "Drinking Water", title: "Water tank pump stopped in East lane", description: "About 180 homes waiting for water repair.", severity: "CRITICAL" as const, status: "OPEN" as const },
      ],
      booths: [
        { num: 101, name: "Primary School Kishanpur (East)", voters: 1240, sens: "NORMAL" as const, head: "Ramesh Tiwari", phone: "+919811100101", status: "ASSIGNED" as const },
        { num: 102, name: "Primary School Kishanpur (West)", voters: 1180, sens: "KEY" as const, head: "Harish Kumar", phone: "+919811100102", status: "ASSIGNED" as const },
        { num: 103, name: "Panchayat Bhawan Kishanpur", voters: 1320, sens: "SENSITIVE" as const, head: "Mahesh Pal", phone: "+919811100103", status: "ASSIGNED" as const },
        { num: 104, name: "Kanya Pathshala Hamlet II", voters: 1080, sens: "NORMAL" as const, head: null, phone: null, status: "VACANT" as const },
      ],
    },
    {
      blockId: blockNorth.id,
      code: "GP-102",
      name: "Dharampur",
      population: 5400,
      estimatedVoters: 3910,
      rapportScore: 3,
      rapportNotes: "Average relation. Ward members want old-age pension files cleared faster.",
      candidateProblems: "Rival candidate has relatives nearby and held two cricket matches for youth.",
      publicOpinions: "People like direct bank transfers, but stray cattle hurting wheat crops is a big worry.",
      sentiment: "MIXED" as const,
      sentimentScore: 51,
      updatedBy: bhNorth.id,
      castes: [
        { communityName: "OBC (Lodhi / Maurya)", estimatedSharePct: 44, leaning: "SWING" as const, notes: "Deciding vote in this village." },
        { communityName: "SC", estimatedSharePct: 26, leaning: "NEUTRAL" as const, notes: "Waiting for timely work wages." },
        { communityName: "General", estimatedSharePct: 18, leaning: "FAVORABLE" as const, notes: "Loyal voters." },
        { communityName: "Minority", estimatedSharePct: 12, leaning: "UNFAVORABLE" as const, notes: "Need more outreach." },
      ],
      issues: [
        { category: "Agriculture & Irrigation", title: "Stray cattle damaging crops near canal", description: "About 60 small farmer fields affected.", severity: "CRITICAL" as const, status: "OPEN" as const },
        { category: "Healthcare", title: "No nurse at village health room", description: "Mothers travel far for vaccines.", severity: "HIGH" as const, status: "OPEN" as const },
      ],
      booths: [
        { num: 105, name: "Composite School Dharampur", voters: 1410, sens: "KEY" as const, head: "Suresh Lodhi", phone: "+919811100105", status: "ASSIGNED" as const },
        { num: 106, name: "Anganwadi Kendra Dharampur", voters: 1190, sens: "SENSITIVE" as const, head: null, phone: null, status: "VACANT" as const },
        { num: 107, name: "Junior High School North", voters: 1310, sens: "NORMAL" as const, head: "Pradeep Singh", phone: "+919811100107", status: "ASSIGNED" as const },
      ],
    },
    {
      blockId: blockNorth.id,
      code: "GP-103",
      name: "Bhatpura",
      population: 4920,
      estimatedVoters: 3450,
      rapportScore: 5,
      rapportNotes: "Very strong team work. Women's groups actively join monthly village meetings.",
      candidateProblems: "No complaint. People only requested a small community hall.",
      publicOpinions: "Very positive mood after new water pipe and solar street lights.",
      sentiment: "POSITIVE" as const,
      sentimentScore: 81,
      updatedBy: bhNorth.id,
      castes: [
        { communityName: "General", estimatedSharePct: 35, leaning: "FAVORABLE" as const, notes: "High turnout." },
        { communityName: "OBC", estimatedSharePct: 39, leaning: "FAVORABLE" as const, notes: "Strong local support." },
        { communityName: "SC", estimatedSharePct: 19, leaning: "SWING" as const, notes: "Positive on housing." },
        { communityName: "Others", estimatedSharePct: 7, leaning: "NEUTRAL" as const, notes: "Mixed." },
      ],
      issues: [
        { category: "Drainage & Sanitation", title: "Drain cleaning needed near bus stop", description: "Minor waterlogging after heavy rain.", severity: "LOW" as const, status: "RESOLVED" as const },
      ],
      booths: [
        { num: 108, name: "Primary School Bhatpura", voters: 1200, sens: "NORMAL" as const, head: "Kavita Sharma", phone: "+919811100108", status: "ASSIGNED" as const },
        { num: 109, name: "Community Hall Bhatpura", voters: 1150, sens: "NORMAL" as const, head: "Anil Mishra", phone: "+919811100109", status: "ASSIGNED" as const },
        { num: 110, name: "Panchayat Bhawan Annex", voters: 1100, sens: "NORMAL" as const, head: "Deepak Yadav", phone: "+919811100110", status: "ASSIGNED" as const },
      ],
    },
    {
      blockId: blockSouth.id,
      code: "GP-201",
      name: "Nawabganj",
      population: 8100,
      estimatedVoters: 5720,
      rapportScore: 2,
      rapportNotes: "Weak contact in market area. Old booth head moved away six months ago.",
      candidateProblems: "Shopkeepers upset because bridge widening promise is still pending.",
      publicOpinions: "Anger over low power voltage hurting local shops and cold storage.",
      sentiment: "NEGATIVE" as const,
      sentimentScore: 34,
      updatedBy: bhSouth.id,
      castes: [
        { communityName: "Minority", estimatedSharePct: 34, leaning: "UNFAVORABLE" as const, notes: "Low trust right now." },
        { communityName: "OBC", estimatedSharePct: 32, leaning: "SWING" as const, notes: "Concerned about electricity bills." },
        { communityName: "SC", estimatedSharePct: 20, leaning: "SWING" as const, notes: "Open to welfare help." },
        { communityName: "General", estimatedSharePct: 14, leaning: "FAVORABLE" as const, notes: "Loyal pocket." },
      ],
      issues: [
        { category: "Electricity", title: "Low voltage in main bazaar", description: "Damaging cold-storage and flour mill motors.", severity: "CRITICAL" as const, status: "OPEN" as const },
        { category: "Roads & Connectivity", title: "Narrow river bridge traffic jam", description: "Daily ambulance and school bus delay.", severity: "HIGH" as const, status: "OPEN" as const },
        { category: "Drainage & Sanitation", title: "Market drain blocked near clinic", description: "Water overflowing onto footpath.", severity: "MEDIUM" as const, status: "IN_PROGRESS" as const },
      ],
      booths: [
        { num: 201, name: "Inter College Nawabganj A", voters: 1480, sens: "SENSITIVE" as const, head: "Imran Qureshi", phone: "+919822200201", status: "ASSIGNED" as const },
        { num: 202, name: "Inter College Nawabganj B", voters: 1420, sens: "KEY" as const, head: null, phone: null, status: "VACANT" as const },
        { num: 203, name: "Municipal Library Room 1", voters: 1390, sens: "SENSITIVE" as const, head: null, phone: null, status: "VACANT" as const },
        { num: 204, name: "Girls School South Ward", voters: 1430, sens: "NORMAL" as const, head: "Rekha Gupta", phone: "+919822200204", status: "ASSIGNED" as const },
      ],
    },
    {
      blockId: blockSouth.id,
      code: "GP-202",
      name: "Chandpur",
      population: 6150,
      estimatedVoters: 4380,
      rapportScore: 4,
      rapportNotes: "Regular monthly meetings. Youth team is very active.",
      candidateProblems: "Villagers want a direct phone contact for urgent hospital help.",
      publicOpinions: "Women voters appreciate better school bus safety.",
      sentiment: "LEANING_POSITIVE" as const,
      sentimentScore: 66,
      updatedBy: bhSouth.id,
      castes: [
        { communityName: "OBC", estimatedSharePct: 41, leaning: "FAVORABLE" as const, notes: "Strong backing." },
        { communityName: "SC", estimatedSharePct: 24, leaning: "SWING" as const, notes: "Needs follow-up visits." },
        { communityName: "General", estimatedSharePct: 25, leaning: "FAVORABLE" as const, notes: "Consistent support." },
        { communityName: "Minority", estimatedSharePct: 10, leaning: "NEUTRAL" as const, notes: "Education focus." },
      ],
      issues: [
        { category: "Education", title: "Science lab items pending at high school", description: "Approved earlier; delivery waited.", severity: "MEDIUM" as const, status: "IN_PROGRESS" as const },
      ],
      booths: [
        { num: 205, name: "Primary School Chandpur Main", voters: 1520, sens: "KEY" as const, head: "Manoj Verma", phone: "+919822200205", status: "ASSIGNED" as const },
        { num: 206, name: "Panchayat Ghar Chandpur", voters: 1410, sens: "NORMAL" as const, head: "Seema Rani", phone: "+919822200206", status: "ASSIGNED" as const },
        { num: 207, name: "Cooperative Society Hall", voters: 1450, sens: "NORMAL" as const, head: "Vinod Tiwari", phone: "+919822200207", status: "ASSIGNED" as const },
      ],
    },
    {
      blockId: blockSouth.id,
      code: "GP-203",
      name: "Sarai Kalan",
      population: 5280,
      estimatedVoters: 3740,
      rapportScore: 3,
      rapportNotes: "Moderate relation; village elders expect a visit soon.",
      candidateProblems: "Delay in tap-water pipe repair has upset Lane 3 homes.",
      publicOpinions: "Balanced mood. Booth turnout effort will decide the result.",
      sentiment: "NEUTRAL" as const,
      sentimentScore: 54,
      updatedBy: bhSouth.id,
      castes: [
        { communityName: "OBC", estimatedSharePct: 36, leaning: "SWING" as const, notes: "Issue-based voting." },
        { communityName: "SC", estimatedSharePct: 29, leaning: "NEUTRAL" as const, notes: "Neutral right now." },
        { communityName: "General", estimatedSharePct: 22, leaning: "FAVORABLE" as const, notes: "Steady." },
        { communityName: "Minority", estimatedSharePct: 13, leaning: "UNFAVORABLE" as const, notes: "Less contact." },
      ],
      issues: [
        { category: "Drinking Water", title: "Dug-up road after pipe work", description: "Bikes and ambulance cannot pass Lane 3.", severity: "HIGH" as const, status: "OPEN" as const },
      ],
      booths: [
        { num: 208, name: "Primary School Sarai East", voters: 1280, sens: "NORMAL" as const, head: "Rakesh Kumar", phone: "+919822200208", status: "ASSIGNED" as const },
        { num: 209, name: "Primary School Sarai West", voters: 1210, sens: "SENSITIVE" as const, head: "Ashok Pal", phone: "+919822200209", status: "ASSIGNED" as const },
        { num: 210, name: "Junior School Sarai", voters: 1250, sens: "NORMAL" as const, head: null, phone: null, status: "VACANT" as const },
      ],
    },
    // Different Vidhan Sabha in same party (AC-38) — hidden from AC-37 Vidhayak!
    {
      blockId: blockBilaspur.id,
      code: "GP-301",
      name: "Bilaspur Khas",
      population: 7200,
      estimatedVoters: 5100,
      rapportScore: 4,
      rapportNotes: "Outside AC-37 scope; strictly separate.",
      candidateProblems: "Separate constituency tracking.",
      publicOpinions: "Stable local support.",
      sentiment: "POSITIVE" as const,
      sentimentScore: 74,
      updatedBy: admin.id,
      castes: [
        { communityName: "OBC", estimatedSharePct: 45, leaning: "FAVORABLE" as const, notes: "Strong presence." },
      ],
      issues: [],
      booths: [
        { num: 301, name: "Bilaspur High School", voters: 1620, sens: "KEY" as const, head: "Secret Bilaspur Head", phone: "+919833300301", status: "ASSIGNED" as const },
      ],
    },
    // Different Political Party (Party B: Jan Vikas Party — AC-41 Bareilly Cantt)
    {
      blockId: blockBareilly.id,
      code: "GP-401",
      name: "Nakatiah",
      population: 6400,
      estimatedVoters: 4600,
      rapportScore: 4,
      rapportNotes: "Separate client party (Jan Vikas Party).",
      candidateProblems: "Local waterlogging near highway crossing.",
      publicOpinions: "Positive on rural road work.",
      sentiment: "LEANING_POSITIVE" as const,
      sentimentScore: 70,
      updatedBy: admin.id,
      castes: [
        { communityName: "OBC", estimatedSharePct: 42, leaning: "FAVORABLE" as const, notes: "Strong support." },
        { communityName: "General", estimatedSharePct: 28, leaning: "SWING" as const, notes: "Open." },
      ],
      issues: [
        { category: "Roads & Connectivity", title: "Highway service lane repair", description: "Needs drainage patch.", severity: "MEDIUM" as const, status: "OPEN" as const },
      ],
      booths: [
        { num: 401, name: "Junior School Nakatiah", voters: 1450, sens: "NORMAL" as const, head: "Mohan Lal", phone: "+919844400401", status: "ASSIGNED" as const },
      ],
    },
  ];

  const createdGps: Record<string, string> = {};

  for (const spec of gpSpecs) {
    const existing = await prisma.gramPanchayat.findUnique({
      where: { blockId_code: { blockId: spec.blockId, code: spec.code } },
    });

    const gp =
      existing ??
      (await prisma.gramPanchayat.create({
        data: {
          blockId: spec.blockId,
          code: spec.code,
          name: spec.name,
          population: spec.population,
          estimatedVoters: spec.estimatedVoters,
          rapportScore: spec.rapportScore,
          rapportNotes: spec.rapportNotes,
          candidateProblems: spec.candidateProblems,
          publicOpinions: spec.publicOpinions,
          sentiment: spec.sentiment,
          sentimentScore: spec.sentimentScore,
          lastFieldVisitAt: new Date(Date.now() - 2 * 86400000),
          lastUpdatedById: spec.updatedBy,
        },
      }));

    createdGps[spec.code] = gp.id;

    if (!existing) {
      await prisma.casteEntry.createMany({
        data: spec.castes.map((c) => ({ ...c, gramPanchayatId: gp.id })),
      });
      if (spec.issues.length > 0) {
        await prisma.groundIssue.createMany({
          data: spec.issues.map((i) => ({
            ...i,
            gramPanchayatId: gp.id,
            reportedById: spec.updatedBy,
          })),
        });
      }
      for (const b of spec.booths) {
        await prisma.booth.create({
          data: {
            gramPanchayatId: gp.id,
            boothNumber: b.num,
            boothName: b.name,
            totalVoters: b.voters,
            sensitivity: b.sens,
            headFullName: b.head,
            headPhone: b.phone,
            headStatus: b.status,
            headAssignedAt: b.head ? new Date(Date.now() - 20 * 86400000) : null,
          },
        });
      }
      const now = Date.now();
      await prisma.gpSentimentSnapshot.createMany({
        data: [
          {
            gramPanchayatId: gp.id,
            sentiment: spec.sentiment,
            sentimentScore: Math.max(20, Math.min(95, spec.sentimentScore - 6)),
            rapportScore: Math.max(1, spec.rapportScore - 1),
            summaryNote: "First survey",
            recordedById: spec.updatedBy,
            recordedAt: new Date(now - 60 * 86400000),
          },
          {
            gramPanchayatId: gp.id,
            sentiment: spec.sentiment,
            sentimentScore: spec.sentimentScore,
            rapportScore: spec.rapportScore,
            summaryNote: "Latest update",
            recordedById: spec.updatedBy,
            recordedAt: new Date(now - 2 * 86400000),
          },
        ],
      });
    }
  }

  for (const code of ["GP-101", "GP-102", "GP-103"]) {
    await prisma.userGramPanchayatAssignment.upsert({
      where: { userId_gramPanchayatId: { userId: bhNorth.id, gramPanchayatId: createdGps[code] } },
      update: {},
      create: { userId: bhNorth.id, gramPanchayatId: createdGps[code] },
    });
  }

  for (const code of ["GP-201", "GP-202", "GP-203"]) {
    await prisma.userGramPanchayatAssignment.upsert({
      where: { userId_gramPanchayatId: { userId: bhSouth.id, gramPanchayatId: createdGps[code] } },
      update: {},
      create: { userId: bhSouth.id, gramPanchayatId: createdGps[code] },
    });
  }

  // Enrich seeded GPs with realistic AI story summaries, other-leader mentions & identified gaps
  const aiSeeds: Record<string, { rawFieldDoc: string; aiSummary: string; otherLeaders: unknown[]; aiGaps: unknown[] }> = {
    "GP-101": {
      rawFieldDoc: "Kishanpur market mein logon se baat hui. Bijli aur nehar safai se buzurg khush hain, lekin East lane ki pani tanki ka pump band hai. Yuva kehte hain vidhayak ji ek hi baar aaye. Opposing leader Rakesh Verma mandi ke paas baithak kar rahe hain.",
      aiSummary: "Kishanpur leans positive (68/100) — elders trust us on electricity & canal work, but East lane water pump failure and low youth contact need fast action.",
      otherLeaders: [
        { name: "Rakesh Verma", mood: "positive", note: "Holding small meetings near the mandi with young farmers." },
        { name: "Local Pradhan", mood: "positive", note: "Quietly supportive and helps mobilize senior voters." },
      ],
      aiGaps: [
        { area: "Drinking Water", gap: "East lane tank pump down for ~180 homes.", action: "Send repair team within 48 hrs and confirm date publicly.", urgency: "HIGH" },
        { area: "Youth Visibility", gap: "Young voters feel candidate visited only once.", action: "Hold a 30-min evening tea meeting near Kishanpur mandi.", urgency: "HIGH" },
        { area: "Booth Team", gap: "1 booth (#104) is still vacant.", action: "Appoint a trusted local youth volunteer this week.", urgency: "MEDIUM" },
      ],
    },
    "GP-102": {
      rawFieldDoc: "Dharampur mein kisan chhutta jaanwar se bahut pareshan hain. Rival candidate ke rishtedar cricket tournament karwa rahe hain aur yuva wahan ja rahe hain. Pension ke kaam ruke hue hain.",
      aiSummary: "Dharampur is evenly split (51/100) — stray cattle crop loss and active rival youth tournaments are eroding swing OBC support.",
      otherLeaders: [
        { name: "Rival Candidate", mood: "positive", note: "Hosted two well-attended cricket tournaments attracting village youth." },
      ],
      aiGaps: [
        { area: "Farmers / Crops", gap: "Stray cattle damaging ~60 wheat plots near canal.", action: "Coordinate fencing / temporary shelter plan with block office.", urgency: "HIGH" },
        { area: "Rival Activity", gap: "Opponent capturing youth attention via sports events.", action: "Sponsor local youth sports meet and listen to job concerns.", urgency: "HIGH" },
        { area: "Healthcare", gap: "Sub-centre nurse post vacant for 4 months.", action: "Escalate ANM posting with CMO office.", urgency: "MEDIUM" },
      ],
    },
    "GP-103": {
      rawFieldDoc: "Bhatpura mein bahut achha mahaul hai. Nayi pani line aur solar light se sab log khush hain. Mahila samuh har mahine baithak kar rahi hain.",
      aiSummary: "Bhatpura is our strongest village (81/100) — water pipeline & solar lights delivered high goodwill, all 3 booths are staffed.",
      otherLeaders: [
        { name: "Women SHG Head", mood: "positive", note: "Actively praises safety and solar street lighting work." },
      ],
      aiGaps: [
        { area: "Keep Momentum", gap: "Minor request for a small community hall.", action: "Acknowledge the request publicly during next visit.", urgency: "LOW" },
      ],
    },
    "GP-201": {
      rawFieldDoc: "Nawabganj bazaar mein log bahut naraz hain. Low voltage se dukaandaron ka nuksan ho raha hai. Pul chaudikaran ka purana vaada poora nahi hua. Ex-MLA Gupta ji yahan roz ghum rahe hain aur vyapariyon se mil rahe hain.",
      aiSummary: "Nawabganj is critical (34/100) — trader anger over low voltage & pending bridge promise, while rival Ex-MLA Gupta gains trust daily and 2 booths are empty.",
      otherLeaders: [
        { name: "Ex-MLA Gupta", mood: "positive", note: "Visiting market shops daily and promising quick voltage relief." },
        { name: "Former Booth Head", mood: "negative", note: "Relocated 6 months ago leaving no local bridge to traders." },
      ],
      aiGaps: [
        { area: "Electricity", gap: "Low voltage hurting bazaar shops & cold storage.", action: "Request immediate transformer check with electricity dept.", urgency: "HIGH" },
        { area: "Booth Coverage", gap: "2 key/sensitive booths (#202, #203) are empty.", action: "Assign respected local leaders before next review.", urgency: "HIGH" },
        { area: "Rival Surge", gap: "Ex-MLA Gupta capturing trader grievances unchallenged.", action: "Plan direct candidate market walk and listen publicly.", urgency: "HIGH" },
      ],
    },
    "GP-202": {
      rawFieldDoc: "Chandpur mein positive mahaul hai. Mahilaen school bus safety se khush hain. Hospital emergency ke liye seedha number maang rahe hain.",
      aiSummary: "Chandpur is leaning positive (66/100) with strong women & sarpanch backing and 100% booth readiness.",
      otherLeaders: [
        { name: "Local Sarpanch", mood: "positive", note: "Strongly endorses current work and organizes monthly meetings." },
      ],
      aiGaps: [
        { area: "Direct Helpline", gap: "Families want faster phone access for hospital help.", action: "Share a dedicated coordinator contact number at all booths.", urgency: "MEDIUM" },
      ],
    },
    "GP-203": {
      rawFieldDoc: "Sarai Kalan mein mixed feeling hai. Pipe kaam ke baad Lane 3 ki sadak khudi padi hai. Buzurg kehte hain neta ji ko jaldi aana chahiye.",
      aiSummary: "Sarai Kalan is neutral (54/100) — dug-up Lane 3 road and low elder outreach are holding back a clear swing.",
      otherLeaders: [],
      aiGaps: [
        { area: "Road Repair", gap: "Lane 3 impassable after water pipe digging.", action: "Push contractor to level and patch road immediately.", urgency: "HIGH" },
        { area: "Booth Team", gap: "1 booth (#210) still vacant.", action: "Assign a local booth head this week.", urgency: "MEDIUM" },
      ],
    },
  };

  for (const [code, seed] of Object.entries(aiSeeds)) {
    if (!createdGps[code]) continue;
    await prisma.gramPanchayat.update({
      where: { id: createdGps[code] },
      data: {
        rawFieldDoc: seed.rawFieldDoc,
        aiSummary: seed.aiSummary,
        otherLeadersJson: JSON.stringify(seed.otherLeaders),
        aiGapsJson: JSON.stringify(seed.aiGaps),
      },
    });
  }

  const logCount = await prisma.auditLog.count();
  if (logCount === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          actorId: admin.id,
          actorRole: "ADMIN",
          action: "PARTY_SETUP",
          entityType: "Party",
          entityId: partyA.id,
          summary: "Set up Civic Mandate Alliance (Rampur) and Jan Vikas Party (Bareilly)",
        },
        {
          actorId: bhNorth.id,
          actorRole: "BLOCK_HEAD",
          action: "GP_UPDATE",
          entityType: "GramPanchayat",
          entityId: createdGps["GP-101"],
          gramPanchayatId: createdGps["GP-101"],
          summary: "Updated report for Kishanpur",
        },
      ],
    });
  }

  console.log("Seed complete!");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
