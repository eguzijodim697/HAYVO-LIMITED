// netlify/functions/get-products.js
// Fetches all active products (with their prices) directly from Stripe.
// Add or edit products in the Stripe Dashboard — this endpoint always
// reflects the live catalogue, no code changes or redeploys needed.

const Stripe = require('stripe');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const products = await stripe.products.list({
      active: true,
      limit: 100,
      expand: ['data.default_price']
    });

    const formatted = products.data
      .map((product) => {
        const price = product.default_price;
        if (!price) return null; // skip products with no price attached

        return {
          id: product.id,
          name: product.name,
          description: product.description || '',
          images: product.images && product.images.length ? product.images : [],
          category: (product.metadata && product.metadata.category) || 'Skincare',
          skinType: (product.metadata && product.metadata.skin_type) || '',
          volume: (product.metadata && product.metadata.volume) || '',
          priceId: price.id,
          unitAmount: price.unit_amount,
          currency: price.currency,
          formattedPrice: formatPrice(price.unit_amount, price.currency),
          metadata: product.metadata || {}
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ products: formatted })
    };
  } catch (err) {
    console.error('get-products error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Unable to load products right now.' })
    };
  }
};

function formatPrice(amount, currency) {
  if (typeof amount !== 'number') return '';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: (currency || 'gbp').toUpperCase()
  }).format(amount / 100);
}
