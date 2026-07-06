// netlify/functions/create-checkout.js
// Takes the client-side cart (array of { priceId, quantity }) and creates a
// single Stripe Hosted Checkout Session covering every item, so the customer
// pays for the entire basket in one transaction.

const Stripe = require('stripe');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const cart = Array.isArray(body.cart) ? body.cart : [];

    if (!cart.length) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Your basket is empty.' }) };
    }

    // Basic validation + shape line items for Stripe
    const line_items = cart
      .filter((item) => item && item.priceId && Number(item.quantity) > 0)
      .map((item) => ({
        price: item.priceId,
        quantity: Math.min(Math.floor(Number(item.quantity)), 999)
      }));

    if (!line_items.length) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'No valid items in basket.' }) };
    }

    const siteUrl = process.env.URL || `https://${event.headers.host}`;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items,
      shipping_address_collection: {
        allowed_countries: [
          'GB', 'IE', 'FR', 'DE', 'NL', 'BE', 'ES', 'IT', 'PT', 'PL',
          'SE', 'DK', 'FI', 'AT', 'CZ', 'LU', 'GR', 'RO', 'HU', 'SK'
        ]
      },
      billing_address_collection: 'required',
      phone_number_collection: { enabled: true },
      allow_promotion_codes: true,
      success_url: `${siteUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/cancel.html`
    });

    return { statusCode: 200, headers, body: JSON.stringify({ url: session.url }) };
  } catch (err) {
    console.error('create-checkout error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Unable to start checkout. Please try again.' })
    };
  }
};
