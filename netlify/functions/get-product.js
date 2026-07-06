// netlify/functions/get-product.js
// Fetches a single product + its default price from Stripe by product id.
// Usage: /.netlify/functions/get-product?id=prod_XXXXXXXX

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

  const id = event.queryStringParameters && event.queryStringParameters.id;
  if (!id) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing product id' }) };
  }

  try {
    const product = await stripe.products.retrieve(id, {
      expand: ['default_price']
    });

    if (!product.active) {
      return { statusCode: 404, headers, body: JSON.stringify({ error: 'Product not found' }) };
    }

    const price = product.default_price;

    const formatted = {
      id: product.id,
      name: product.name,
      description: product.description || '',
      images: product.images && product.images.length ? product.images : [],
      category: (product.metadata && product.metadata.category) || 'Skincare',
      skinType: (product.metadata && product.metadata.skin_type) || '',
      volume: (product.metadata && product.metadata.volume) || '',
      ingredients: (product.metadata && product.metadata.ingredients) || '',
      priceId: price ? price.id : null,
      unitAmount: price ? price.unit_amount : null,
      currency: price ? price.currency : 'gbp',
      formattedPrice: price ? formatPrice(price.unit_amount, price.currency) : '',
      metadata: product.metadata || {}
    };

    return { statusCode: 200, headers, body: JSON.stringify({ product: formatted }) };
  } catch (err) {
    console.error('get-product error:', err);
    return { statusCode: 404, headers, body: JSON.stringify({ error: 'Product not found' }) };
  }
};

function formatPrice(amount, currency) {
  if (typeof amount !== 'number') return '';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: (currency || 'gbp').toUpperCase()
  }).format(amount / 100);
}
