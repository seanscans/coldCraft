# ColdCraft AI — Project Structure

```
coldcraft-ai/
├── app/
│   ├── (auth)/
│   │   ├── sign-in/page.tsx
│   │   └── sign-up/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx            # Sidebar + nav shell
│   │   ├── dashboard/page.tsx    # Stats overview
│   │   ├── generate/page.tsx     # Main email generator
│   │   ├── campaigns/page.tsx    # Saved campaigns list
│   │   └── settings/page.tsx     # Account + billing
│   ├── api/
│   │   ├── generate/route.ts     # POST: scrape + AI generate
│   │   ├── scrape/route.ts       # POST: scrape prospect data
│   │   ├── campaigns/route.ts    # GET/POST: CRUD campaigns
│   │   ├── billing/
│   │   │   ├── checkout/route.ts # POST: create Stripe session
│   │   │   └── webhook/route.ts  # POST: Stripe webhook handler
│   │   └── usage/route.ts        # GET: credits remaining
│   ├── layout.tsx                # Root layout (ClerkProvider etc.)
│   ├── page.tsx                  # Landing page
│   └── globals.css
│
├── components/
│   ├── ui/                       # shadcn/ui components
│   ├── dashboard/
│   │   ├── StatsCard.tsx
│   │   ├── EmailPreview.tsx
│   │   └── CampaignTable.tsx
│   ├── generate/
│   │   ├── ProspectForm.tsx      # URL input + generate button
│   │   ├── EmailResult.tsx       # Generated email display
│   │   └── ToneSelector.tsx      # Email tone options
│   └── landing/
│       ├── Hero.tsx
│       ├── Pricing.tsx
│       └── Demo.tsx
│
├── lib/
│   ├── ai/
│   │   ├── claude.ts             # Claude API client
│   │   └── prompts.ts            # All prompt templates
│   ├── scraper/
│   │   ├── linkedin.ts           # LinkedIn scraper
│   │   └── website.ts            # Generic website scraper
│   ├── email/
│   │   └── resend.ts             # Resend email client
│   ├── db/
│   │   ├── supabase.ts           # Supabase client
│   │   └── schema.sql            # Full DB schema
│   ├── stripe.ts                 # Stripe client + helpers
│   └── utils.ts                  # Shared utilities
│
├── types/
│   ├── prospect.ts               # Prospect data types
│   ├── email.ts                  # Email generation types
│   └── campaign.ts               # Campaign types
│
├── middleware.ts                  # Clerk auth middleware
├── .env.local                     # Environment variables
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

## Environment Variables (.env.local)

```bash
# Auth
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard

# AI
ANTHROPIC_API_KEY=sk-ant-...

# Database
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Email
RESEND_API_KEY=re_...

# Payments
STRIPE_SECRET_KEY=sk_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Cache
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...
```

## Installation

```bash
npx create-next-app@latest coldcraft-ai --typescript --tailwind --app
cd coldcraft-ai

# Core dependencies
npm install @clerk/nextjs @anthropic-ai/sdk @supabase/supabase-js
npm install stripe @stripe/stripe-js resend
npm install @upstash/redis puppeteer-core cheerio

# UI
npx shadcn@latest init
npx shadcn@latest add button input card badge tabs toast

# Dev
npm install -D @types/node
```

## Database Schema (Supabase)

```sql
-- Users table (synced from Clerk webhook)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'pro', 'agency')),
  credits_used INTEGER DEFAULT 0,
  credits_limit INTEGER DEFAULT 5,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Prospects table (scraped data, cached)
CREATE TABLE prospects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url TEXT UNIQUE NOT NULL,
  name TEXT,
  title TEXT,
  company TEXT,
  summary TEXT,
  raw_data JSONB,
  scraped_at TIMESTAMPTZ DEFAULT NOW()
);

-- Generated emails
CREATE TABLE emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  prospect_id UUID REFERENCES prospects(id),
  subject TEXT,
  body TEXT,
  tone TEXT DEFAULT 'professional',
  sent BOOLEAN DEFAULT FALSE,
  opened BOOLEAN DEFAULT FALSE,
  clicked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Campaigns
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  name TEXT NOT NULL,
  description TEXT,
  email_count INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  open_rate FLOAT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Campaign emails (join table)
CREATE TABLE campaign_emails (
  campaign_id UUID REFERENCES campaigns(id),
  email_id UUID REFERENCES emails(id),
  PRIMARY KEY (campaign_id, email_id)
);

-- Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own their data" ON emails
  FOR ALL USING (user_id = (SELECT id FROM users WHERE clerk_id = auth.uid()));
```
