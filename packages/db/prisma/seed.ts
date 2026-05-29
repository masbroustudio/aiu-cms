import { PrismaClient } from '../src/generated'
import { hash } from '@node-rs/argon2'

const prisma = new PrismaClient()

const SIGNUP_FREE_CREDITS = 50000n

async function main() {
  console.log('Seeding database...')

  // 1. Create demo workspace
  const workspace = await prisma.workspace.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Demo Workspace',
      slug: 'demo',
      status: 'active',
    },
  })
  console.log('  Created workspace:', workspace.slug)

  // 2. Create default roles
  const roleDefinitions = [
    { name: 'Owner', permissions: ['*'] },
    {
      name: 'Admin',
      permissions: [
        'post:*',
        'media:*',
        'taxonomy:*',
        'comment:*',
        'menu:*',
        'ai:use',
        'ai:manage',
        'billing:topup',
        'billing:view',
        'user:manage',
        'role:manage',
        'workspace:manage',
        'setting:manage',
        'apikey:manage',
        'audit:view',
      ],
    },
    {
      name: 'Editor',
      permissions: ['post:*', 'media:*', 'taxonomy:*', 'comment:*', 'menu:*', 'ai:use'],
    },
    {
      name: 'Author',
      permissions: ['post:create', 'post:edit_own', 'post:delete_own', 'media:upload', 'ai:use'],
    },
    { name: 'Contributor', permissions: ['post:create', 'post:edit_own'] },
    { name: 'Viewer', permissions: ['post:read', 'media:read'] },
  ]

  const roles: Record<string, string> = {}
  for (const def of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: {
        id: `seed-role-${def.name.toLowerCase()}-${workspace.id}`,
      },
      update: { permissions: def.permissions },
      create: {
        id: `seed-role-${def.name.toLowerCase()}-${workspace.id}`,
        workspaceId: workspace.id,
        name: def.name,
        permissions: def.permissions,
      },
    })
    roles[def.name] = role.id
  }
  console.log('  Created roles:', Object.keys(roles).join(', '))

  // 3. Create demo user
  const passwordHash = await hash('Password123!')
  const user = await prisma.user.upsert({
    where: { email: 'owner@demo.test' },
    update: {},
    create: {
      email: 'owner@demo.test',
      passwordHash,
      name: 'Demo Owner',
      status: 'active',
    },
  })
  console.log('  Created user:', user.email)

  // 4. Link user to workspace with Owner role
  await prisma.userWorkspace.upsert({
    where: {
      userId_workspaceId: { userId: user.id, workspaceId: workspace.id },
    },
    update: { roleId: roles['Owner']! },
    create: {
      userId: user.id,
      workspaceId: workspace.id,
      roleId: roles['Owner']!,
    },
  })
  console.log('  Linked user to workspace with Owner role')

  // 5. Create wallet with signup grant
  const wallet = await prisma.wallet.upsert({
    where: { workspaceId: workspace.id },
    update: {},
    create: {
      workspaceId: workspace.id,
      balance: SIGNUP_FREE_CREDITS,
    },
  })
  console.log('  Created wallet with balance:', wallet.balance.toString())

  // 6. Create ledger entry for signup grant
  await prisma.ledgerEntry.upsert({
    where: { idempotencyKey: 'seed-signup-grant-demo' },
    update: {},
    create: {
      walletId: wallet.id,
      type: 'grant',
      amount: SIGNUP_FREE_CREDITS,
      balanceAfter: SIGNUP_FREE_CREDITS,
      reason: 'signup_grant',
      idempotencyKey: 'seed-signup-grant-demo',
    },
  })
  console.log('  Created signup grant ledger entry')

  // 7. Seed token packages
  const tokenPackages = [
    { name: 'Starter', credits: 500000n, priceAmount: 50000, currency: 'IDR' },
    { name: 'Pro', credits: 3000000n, priceAmount: 250000, currency: 'IDR' },
    { name: 'Scale', credits: 15000000n, priceAmount: 1000000, currency: 'IDR' },
  ]
  for (const pkg of tokenPackages) {
    await prisma.tokenPackage.upsert({
      where: { id: `seed-pkg-${pkg.name.toLowerCase()}` },
      update: { credits: pkg.credits, priceAmount: pkg.priceAmount },
      create: { id: `seed-pkg-${pkg.name.toLowerCase()}`, ...pkg, active: true },
    })
  }
  console.log('  Seeded token packages:', tokenPackages.map((p) => p.name).join(', '))

  // 8. Seed AI providers
  const providers = [
    {
      key: 'gemini' as const,
      displayName: 'Google Gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      authRef: 'env:GEMINI_API_KEY',
    },
    {
      key: 'groq' as const,
      displayName: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      authRef: 'env:GROQ_API_KEY',
    },
    {
      key: 'cerebras' as const,
      displayName: 'Cerebras',
      baseUrl: 'https://api.cerebras.ai/v1',
      authRef: 'env:CEREBRAS_API_KEY',
    },
    {
      key: 'sumopod' as const,
      displayName: 'Sumopod',
      baseUrl: 'https://api.sumopod.ai/v1',
      authRef: 'env:SUMOPOD_API_KEY',
    },
  ]

  const providerRecords: Record<string, string> = {}
  for (const p of providers) {
    const provider = await prisma.aiProvider.upsert({
      where: { key: p.key },
      update: { displayName: p.displayName, baseUrl: p.baseUrl, authRef: p.authRef },
      create: {
        key: p.key,
        displayName: p.displayName,
        baseUrl: p.baseUrl,
        authRef: p.authRef,
        enabled: true,
      },
    })
    providerRecords[p.key] = provider.id
  }
  console.log('  Seeded AI providers:', Object.keys(providerRecords).join(', '))

  // 9. Seed sample AI models
  const models = [
    {
      providerId: providerRecords['gemini']!,
      modelName: 'gemini-2.0-flash',
      displayName: 'Gemini 2.0 Flash',
      contextWindow: 1048576,
      inRate: 0.075,
      outRate: 0.3,
      creditMultiplier: 1.0,
      capabilities: { chat: true, vision: true, json: true, tools: true },
    },
    {
      providerId: providerRecords['groq']!,
      modelName: 'llama-3.3-70b-versatile',
      displayName: 'Llama 3.3 70B',
      contextWindow: 131072,
      inRate: 0.59,
      outRate: 0.79,
      creditMultiplier: 1.2,
      capabilities: { chat: true, vision: false, json: true, tools: true },
    },
  ]

  for (const m of models) {
    await prisma.aiModel.upsert({
      where: { id: `seed-model-${m.modelName}` },
      update: {
        contextWindow: m.contextWindow,
        inRate: m.inRate,
        outRate: m.outRate,
        creditMultiplier: m.creditMultiplier,
        capabilities: m.capabilities,
      },
      create: {
        id: `seed-model-${m.modelName}`,
        providerId: m.providerId,
        modelName: m.modelName,
        displayName: m.displayName,
        contextWindow: m.contextWindow,
        inRate: m.inRate,
        outRate: m.outRate,
        creditMultiplier: m.creditMultiplier,
        capabilities: m.capabilities,
        enabled: true,
      },
    })
  }
  console.log('  Seeded AI models:', models.map((m) => m.modelName).join(', '))

  // 10. Seed skills
  const skillDefinitions = [
    {
      key: 'rewrite_seo',
      name: 'Rewrite for SEO',
      description: 'Rewrite content optimized for search engines',
      promptTemplate: 'Rewrite the following text for better SEO optimization. Naturally include the keywords if provided. Preserve the original meaning.\n\nKeywords: {{keywords}}\n\nText:\n{{text}}',
      maxOutputTokens: 2048,
    },
    {
      key: 'summarize',
      name: 'Summarize',
      description: 'Create a concise summary of content',
      promptTemplate: 'Summarize the following text concisely:\n\n{{text}}',
      maxOutputTokens: 1024,
    },
    {
      key: 'continue_writing',
      name: 'Continue Writing',
      description: 'Continue writing from where text ends',
      promptTemplate: 'Continue writing from where the following text ends. Match the style and tone:\n\n{{text}}',
      maxOutputTokens: 2048,
    },
    {
      key: 'change_tone',
      name: 'Change Tone',
      description: 'Rewrite content in a different tone',
      promptTemplate: 'Rewrite the following text in a {{tone}} tone:\n\n{{text}}',
      maxOutputTokens: 2048,
    },
    {
      key: 'title_ideas',
      name: 'Generate Title Ideas',
      description: 'Generate creative title suggestions',
      promptTemplate: 'Generate 5 creative and engaging title ideas for content about:\n\n{{text}}\n\nReturn only the titles, one per line.',
      maxOutputTokens: 512,
    },
    {
      key: 'meta_description',
      name: 'Generate Meta Description',
      description: 'Write SEO meta descriptions',
      promptTemplate: 'Write a compelling SEO meta description (max 155 characters) for the following content:\n\n{{text}}',
      maxOutputTokens: 256,
    },
    {
      key: 'translate',
      name: 'Translate',
      description: 'Translate content to another language',
      promptTemplate: 'Translate the following text to {{language}}. Preserve formatting and meaning:\n\n{{text}}',
      maxOutputTokens: 4096,
    },
    {
      key: 'tags_suggest',
      name: 'Suggest Tags',
      description: 'Suggest relevant tags for content',
      promptTemplate: 'Suggest 5-10 relevant tags/categories for the following content. Return only the tags, one per line:\n\n{{text}}',
      maxOutputTokens: 256,
    },
    {
      key: 'proofread',
      name: 'Proofread',
      description: 'Fix grammar, spelling, and punctuation',
      promptTemplate: 'Fix any grammar, spelling, and punctuation errors in the following text. Return the corrected text:\n\n{{text}}',
      maxOutputTokens: 2048,
    },
    {
      key: 'chat_assistant',
      name: 'AI Chat Assistant',
      description: 'General-purpose writing assistant',
      promptTemplate: 'You are a helpful writing assistant. Help the user with their content creation questions and tasks.\n\nContext about the current content:\n{{context}}\n\nUser message: {{text}}',
      maxOutputTokens: 4096,
    },
  ]

  for (const s of skillDefinitions) {
    await prisma.skill.upsert({
      where: { key: s.key },
      update: {
        name: s.name,
        description: s.description,
        promptTemplate: s.promptTemplate,
        maxOutputTokens: s.maxOutputTokens,
      },
      create: {
        key: s.key,
        name: s.name,
        description: s.description,
        promptTemplate: s.promptTemplate,
        maxOutputTokens: s.maxOutputTokens,
        enabled: true,
      },
    })
  }
  console.log('  Seeded skills:', skillDefinitions.map((s) => s.key).join(', '))

  console.log('Seeding complete!')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
