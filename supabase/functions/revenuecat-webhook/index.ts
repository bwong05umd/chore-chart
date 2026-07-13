// revenuecat-webhook — server-side fulfillment for Choart's consumable IAPs.
//
// RevenueCat calls this function after a purchase clears StoreKit / Play
// Billing. It is the ONLY place spins / streak restores are granted, so a
// modified app can't fulfill itself. Flow:
//   1. Verify the shared Authorization secret RevenueCat sends.
//   2. Dedupe on the event id (purchase_events) — RevenueCat retries.
//   3. Resolve the buyer (event.app_user_id = the Supabase user id, because the
//      app calls Purchases.logIn(user.id)) and the target household (set as the
//      `active_household_id` subscriber attribute before purchase).
//   4. Map the product id to a grant RPC and call it with the service role.
//
// Deploy:  supabase functions deploy revenuecat-webhook --no-verify-jwt
// Secrets: supabase secrets set REVENUECAT_WEBHOOK_SECRET=<random-string>
//          (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically)
// Then in RevenueCat → Integrations → Webhooks, point the URL at this function
// and set the Authorization header to the same REVENUECAT_WEBHOOK_SECRET.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Map your RevenueCat / store product identifiers to what they grant.
const SPINS_PRODUCT_ID = 'choart_spins_5';
const RESTORE_PRODUCT_ID = 'choart_streak_restore';
const SPINS_PER_PURCHASE = 5;

// RevenueCat event types that represent a completed consumable purchase.
const FULFILLABLE_TYPES = new Set(['NON_RENEWING_PURCHASE', 'INITIAL_PURCHASE']);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  // 1. Verify the shared secret RevenueCat is configured to send.
  const expected = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  const got = req.headers.get('Authorization');
  if (!expected || got !== expected) {
    return new Response('Unauthorized', { status: 401 });
  }

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const event = payload?.event;
  if (!event?.id) {
    return new Response('No event', { status: 400 });
  }

  // Acknowledge (but don't fulfill) events we don't act on, so RevenueCat stops
  // retrying them.
  const productId: string | undefined =
    event.product_id ?? event.product_identifier;
  if (!FULFILLABLE_TYPES.has(event.type) || !productId) {
    return new Response(JSON.stringify({ ok: true, ignored: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const userId: string | undefined = event.app_user_id;
  const householdId: string | undefined =
    event.subscriber_attributes?.active_household_id?.value;

  if (!userId || !householdId) {
    // Nothing we can credit — record-and-ack so we don't loop, but flag it.
    return new Response(
      JSON.stringify({ ok: false, reason: 'missing user or household' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  );

  // 2. Idempotency: first writer wins. A duplicate event id short-circuits.
  const { error: dupeError } = await admin.from('purchase_events').insert({
    event_id: event.id,
    user_id: userId,
    household_id: householdId,
    product_id: productId,
    event_type: event.type,
  });
  if (dupeError) {
    // Unique violation => already processed. Any other error => surface it.
    if (dupeError.code === '23505') {
      return new Response(JSON.stringify({ ok: true, duplicate: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('DB error', { status: 500 });
  }

  // 4. Fulfill.
  try {
    if (productId === SPINS_PRODUCT_ID) {
      const { error } = await admin.rpc('grant_animal_spins', {
        p_user_id: userId,
        p_household_id: householdId,
        p_count: SPINS_PER_PURCHASE,
      });
      if (error) throw error;
    } else if (productId === RESTORE_PRODUCT_ID) {
      const { error } = await admin.rpc('restore_streak_for', {
        p_user_id: userId,
        p_household_id: householdId,
      });
      if (error) throw error;
    } else {
      return new Response(JSON.stringify({ ok: true, unmapped: productId }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch (err) {
    // Roll back the idempotency row so RevenueCat's retry can re-attempt.
    await admin.from('purchase_events').delete().eq('event_id', event.id);
    console.error('fulfillment failed', err);
    return new Response('Fulfillment failed', { status: 500 });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
