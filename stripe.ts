// lib/stripe.ts
import Stripe from 'stripe'

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-12-18.acacia',
})

// ─── Plans config ─────────────────────────────────────────────────────────────

export const PLANS = {
  starter: {
    name: 'Starter',
    price: 29,
    credits: 100,
    priceId: process.env.STRIPE_STARTER_PRICE_ID!,
    features: ['100 emails/month', 'All 5 tones', 'Email preview', 'CSV export'],
  },
  pro: {
    name: 'Pro',
    price: 49,
    credits: 300,
    priceId: process.env.STRIPE_PRO_PRICE_ID!,
    features: ['300 emails/month', 'Follow-up sequences', 'Campaign management', 'Priority support'],
  },
  agency: {
    name: 'Agency',
    price: 99,
    credits: 1000,
    priceId: process.env.STRIPE_AGENCY_PRICE_ID!,
    features: ['1000 emails/month', 'Team seats (3)', 'API access', 'White-label exports', 'Dedicated support'],
  },
} as const

export type PlanKey = keyof typeof PLANS

// ─── Create checkout session ──────────────────────────────────────────────────

export async function createCheckoutSession({
  userId,
  email,
  plan,
  stripeCustomerId,
}: {
  userId: string
  email: string
  plan: PlanKey
  stripeCustomerId?: string | null
}) {
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    customer: stripeCustomerId ?? undefined,
    customer_email: stripeCustomerId ? undefined : email,
    line_items: [{ price: PLANS[plan].priceId, quantity: 1 }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?upgrade=success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings?upgrade=cancelled`,
    metadata: { userId, plan },
    subscription_data: { metadata: { userId, plan } },
    allow_promotion_codes: true,
  })

  return session
}

// ─── Create billing portal session ───────────────────────────────────────────

export async function createBillingPortalSession(stripeCustomerId: string) {
  return stripe.billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings`,
  })
}

// ─── app/api/billing/checkout/route.ts ───────────────────────────────────────

/*
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { createCheckoutSession, PlanKey } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/db/supabase'

export async function POST(req: Request) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { plan } = await req.json() as { plan: PlanKey }

  const { data: user } = await supabaseAdmin
    .from('users')
    .select('email, stripe_customer_id')
    .eq('clerk_id', userId)
    .single()

  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const session = await createCheckoutSession({
    userId,
    email: user.email,
    plan,
    stripeCustomerId: user.stripe_customer_id,
  })

  return NextResponse.json({ url: session.url })
}
*/

// ─── app/api/billing/webhook/route.ts ────────────────────────────────────────

/*
import { NextResponse } from 'next/server'
import { stripe, PLANS, PlanKey } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/db/supabase'
import Stripe from 'stripe'

export async function POST(req: Request) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  switch (event.type) {

    // New subscription created
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.CheckoutSession
      const { userId, plan } = session.metadata!
      const planKey = plan as PlanKey

      await supabaseAdmin.from('users').update({
        plan: planKey,
        credits_limit: PLANS[planKey].credits,
        credits_used: 0,
        stripe_customer_id: session.customer as string,
        stripe_subscription_id: session.subscription as string,
      }).eq('clerk_id', userId)
      break
    }

    // Monthly renewal — reset credits
    case 'invoice.paid': {
      const invoice = event.data.object as Stripe.Invoice
      const subId = invoice.subscription as string
      const sub = await stripe.subscriptions.retrieve(subId)
      const { userId, plan } = sub.metadata
      const planKey = plan as PlanKey

      await supabaseAdmin.from('users').update({
        credits_used: 0,
        credits_limit: PLANS[planKey].credits,
      }).eq('clerk_id', userId)
      break
    }

    // Subscription cancelled
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription
      const { userId } = sub.metadata

      await supabaseAdmin.from('users').update({
        plan: 'free',
        credits_limit: 5,
        stripe_subscription_id: null,
      }).eq('clerk_id', userId)
      break
    }

    // Upgrade / downgrade
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription
      const { userId, plan } = sub.metadata
      const planKey = plan as PlanKey

      await supabaseAdmin.from('users').update({
        plan: planKey,
        credits_limit: PLANS[planKey].credits,
      }).eq('clerk_id', userId)
      break
    }
  }

  return NextResponse.json({ received: true })
}
*/

// ─── Credit guard — use this before every generation ─────────────────────────

/*
// lib/credits.ts
import { supabaseAdmin } from './db/supabase'

export async function checkAndDeductCredit(clerkId: string): Promise<{ ok: boolean; remaining: number }> {
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('credits_used, credits_limit')
    .eq('clerk_id', clerkId)
    .single()

  if (!user) return { ok: false, remaining: 0 }

  const remaining = user.credits_limit - user.credits_used
  if (remaining <= 0) return { ok: false, remaining: 0 }

  await supabaseAdmin
    .from('users')
    .update({ credits_used: user.credits_used + 1 })
    .eq('clerk_id', clerkId)

  return { ok: true, remaining: remaining - 1 }
}
*/
